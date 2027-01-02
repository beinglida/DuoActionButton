// CamControl-Duo with a stand-in for the button, which reports as the real one did in a log of the phone: a button for every stage the finger went through, all of them in every event, each event twice.
const assert = require("assert"), fs = require("fs"), path = require("path"), dir = path.join(__dirname, "../tweaks/CamControl-Duo");
const source = fs.readFileSync(path.join(dir, "tweak.js"), "utf8"), pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")), defaults = Object.fromEntries(pkg.prefs.filter(r => r.key).map(r => [r.key, r.default]));
let clock = 1e6; Date.now = () => clock;
function run(prefs = {}, brightness = 0.5, more = {}) {
  const p = { ...defaults, ...prefs }, hooks = {}, logs = [], state = { brightness, on: true, locked: false, feels: 0, buzz: 0, force: 0.1, updates: 0, seen: [], ...more }; let sw, tick, prefsChanged, held = [], timers = [], targets = {}; const calls = [];
  const display = { brightnessLevel: () => state.brightness, setBrightnessLevel_animated_: (b, a) => { assert(b >= 0 && b <= 1 && a === false && state.updates === 1); state.brightness = b; state.seen.push(b); }, noteValueUpdatesWillBegin: () => state.updates++, noteValueUpdatesDidEnd: () => state.updates-- };
  const classes = { NSURL: { URLWithString_: u => u }, UIApplication: { sharedApplication: () => ({ openURL_options_completionHandler_: u => calls.push("url " + u), captureHardwareButton: () => ({ valueForKey_: k => self.valueForKey_(k), requestActiveScanningModeForReason_: () => { state.feels++; return { invalidate: () => state.feels-- }; },
    _handleButtonDownAtTimestamp_isAccessibilityEvent_: (t, a) => button2.down(t, a), _handleButtonUpAtTimestamp_forDownTimestamp_isAccessibilityEvent_: (t, d, a) => button2.up(t, d, a) }), brightnessControl: () => ({ _controllerForRoute_: r => r === 1 ? display : null }) }) }, SBBacklightController: { sharedInstanceForMainDisplay: () => ({ screenIsOn: () => state.on }) }, SBLockScreenManager: { sharedInstanceForMainDisplay: () => ({ isUILocked: () => state.locked }) }, SBUIFlashlightController: { sharedInstance: () => ({ level: () => state.torch || 0, setLevel_: () => calls.push("light") }) }, SBMainWorkspace: { sharedInstance: () => ({ _activateApplicationFromAccessibility_: a => calls.push("open " + a.id) }) },
    SBApplicationController: { sharedInstance: () => ({ applicationWithBundleIdentifier_: id => id.startsWith("com.") && !(state.noWeChat && id === "com.tencent.xin") ? { id, processState: () => id === "com.apple.camera" ? { isForeground: () => !!state.camera } : id === "com.tencent.xin" ? { isForeground: () => !!state.wechat } : null } : null, allApplications: () => [{ hasHiddenTag: () => false, bundleIdentifier: () => "com.apple.mobilesafari", displayName: () => "Safari" }] }) }, UIImpactFeedbackGenerator: { alloc: () => ({ initWithStyle_: () => ({ impactOccurred: () => state.buzz++ }) }) } };
  const api = { cls: n => classes[n], pref: k => p[k] ?? null, log: (...a) => logs.push(a.join(" ")), hook: (c, s, f) => { hooks[s] = f; return true; }, every: (s, f) => { tick = f; }, views: () => [], onSwitch: f => { const g = sw; sw = x => { if (g) g(x); f(x); }; }, onPrefs: f => { const g = prefsChanged; prefsChanged = () => { if (g) g(); f(); }; }, after: (s, fn) => timers.push({ at: clock + s * 1000, fn }), post: n => calls.push(n), __jinsb: { tools: (() => { const names = ["", "com.apple.iokit.hid.displayStatus", "com.apple.springboard.lockstate"], room = { v: 0 }, known = () => [0, state.lit, state.lock]; return { mem: n => n, CLASS: n => n, nativeAt: x => x, wrap: x => x, mo: () => ({ p: { base64EncodedStringWithOptions_: () => Buffer.from([room.v & 255, room.v >> 8, 0]).toString("base64") } }),
    C: (n, a) => { if (n === "calloc") return 4096n; if (n === "notify_register_check") { room.v = names.indexOf(a); return state.lit === undefined ? 1n : 0n; } if (n === "notify_get_state") { room.v = known()[Number(a)]; return 0n; } if (n === "memcmp") return room.v ? 1n : 0n; return 0n; } }; })() } };
  new Function(...Object.keys(api), source)(...Object.values(api));
  const self = { valueForKey_: k => ({ count: () => targets[k] || 0 }) };
  const button2 = { down: (t, a = false) => hooks["_handleButtonDownAtTimestamp:isAccessibilityEvent:"](self, () => { calls.push("down " + t); }, t, a), up: (t, d, a = false) => hooks["_handleButtonUpAtTimestamp:forDownTimestamp:isAccessibilityEvent:"](self, () => { calls.push("up " + t + " " + d); }, t, d, a) };
  const pass = ms => { const end = clock + ms; for (;;) { const t = timers.filter(x => x.at <= end).sort((a, b) => a.at - b.at)[0]; if (!t) break; timers.splice(timers.indexOf(t), 1); clock = Math.max(clock, t.at); t.fn(); } clock = end; };
  const button = o => ({ _isTouching: () => o.touch, _stage: () => o.stage, _phase: () => o.phase, _position: () => [NaN, o.at], _normalizedForce: () => state.force, _physicalButton: () => 5, _physicalButtonSource: () => 0 });
  const send = () => { clock += 10; for (const k of [1, 2]) hooks["_setHIDEvent:"]({ _allDynamicButtons: () => ({ allObjects: () => held.map(button) }) }, () => {}); held = held.filter(h => h.phase < 3); };
  const at = (x, stage = 2) => {
    const last = held[held.length - 1];
    if (last && last.stage === stage) { last.at = x; last.phase = 1; }
    else if (!last || last.stage < stage) { if (last) last.phase = 2; held.push({ stage, at: x, phase: 0, touch: true }); }
    else { last.phase = 3; last.at = x; send(); while (held.length && held[held.length - 1].stage > stage) held.pop(); const h = held[held.length - 1]; if (h && h.stage === stage) { h.phase = 1; h.at = x; } else held.push({ stage, at: x, phase: 0, touch: true }); }
    send();
  };
  const up = () => { const last = held[held.length - 1]; if (last.stage > 1) at(last.at, 1); held = [held[held.length - 1]]; held[0].phase = 3; held[0].touch = false; send(); };
  const click = (ms = 80) => { const d = clock; button2.down(d); pass(ms); button2.up(clock, d); return d; };
  return { hooks, state, logs, at, up, calls, targets, click, pass, p, change: () => prefsChanged(), front() { hooks['_processZStackParticipantSettings:'](self, () => {}); pass(0); }, tick: () => tick(), sw: x => sw(x), press() { const n = calls.length; click(); return calls.length - n; } };
}
const near = (a, b) => assert(Math.abs(a - b) < 0.02, a + " is not " + b), slide = (r, from, to, stage) => { for (let i = 0; i <= 50; i++) r.at(from + (to - from) * i / 50, stage); };
// touched, pressed lightly, slid up (the position falls): it stays as bright as it got, in spite of the old position of the touch
let r = run({}, 0.3); r.at(0.208, 1); slide(r, 0.208, -0.147); near(r.state.brightness, 0.3 + (0.355 - 0.064) * 1.6); assert(r.state.seen.every((x, i, a) => !i || x > a[i - 1])); const was = r.state.brightness; r.up(); assert.strictEqual(r.state.brightness, was); assert.strictEqual(r.state.updates, 0); assert.strictEqual(r.state.buzz, 1);
r = run({}, 0.3); r.at(0.2, 1); slide(r, 0.2, 0); slide(r, 0, 0.2); near(r.state.brightness, 0.2); r.up();                       // and back
r = run({ reverse: true }); r.at(0, 1); slide(r, 0, 0.2); near(r.state.brightness, 0.72); r = run({ speed: 2 }, 0.1); r.at(0, 1); slide(r, 0.2, 0); near(r.state.brightness, 0.1 + 0.136 * 3.2);
r = run(); r.at(0, 1); slide(r, 0.2, 0.23); r.up(); assert.strictEqual(r.state.brightness, 0.5); r = run(); slide(r, 0.2, -0.4, 1); r.up(); assert.strictEqual(r.state.brightness, 0.5); assert.strictEqual(r.state.buzz, 0);       // lying there; only touched
r = run({ start: "A touch" }); slide(r, 0.2, 0, 1); near(r.state.brightness, 0.72); r.up();
r = run(); r.at(0.2, 1); r.at(0.2); slide(r, 0.2, 0, 1); near(r.state.brightness, 0.72); r.up(); slide(r, 0.2, -0.2, 1); near(r.state.brightness, 0.72);      // pressed once, then held loosely; the next touch starts anew
r = run(); r.at(0.2, 1); slide(r, 0.2, 0.1); slide(r, 0.1, 0, 3); near(r.state.brightness, 0.72); r.up();                         // stage 3 is a light press too
r = run({}, 0.9); r.at(0.3, 1); slide(r, 0.3, -0.3); assert.strictEqual(r.state.brightness, 1); slide(r, -0.3, -0.2); near(r.state.brightness, 0.84); assert.strictEqual(r.state.buzz, 2); r.up();       // at the end it turns at once
// the full press is never lost, except in the middle of a real slide
r = run(); r.at(0.19, 1); r.at(0.132); r.at(0.04); r.at(0.0); assert(r.state.brightness !== 0.5); r.at(-0.098, 4); assert.strictEqual(r.press(), 2); assert.strictEqual(r.state.brightness, 0.5); slide(r, -0.1, 0.3, 4); slide(r, 0.3, 0); assert.strictEqual(r.state.buzz, 1); r.up(); assert.strictEqual(r.state.brightness, 0.5); assert.strictEqual(r.state.updates, 0);      // a press that shakes; nothing on the way up
r = run(); r.at(0.2, 1); slide(r, 0.2, 0.1); clock += 800; r.at(0.1, 4); assert.strictEqual(r.press(), 2); assert.strictEqual(r.state.brightness, 0.5); r.up();        // a slow press with a small shift
r = run(); r.at(0.2, 1); slide(r, 0.2, -0.1); const b = r.state.brightness; clock += 400; r.at(-0.1); r.at(-0.1, 4); assert.strictEqual(r.press(), 2); assert.strictEqual(r.state.brightness, b); r.up();     // slid, held still, pressed: both count
r = run(); r.at(0.2, 1); slide(r, 0.2, -0.1); r.at(-0.12, 4); assert.strictEqual(r.press(), 0); r.at(-0.12, 2); r.at(-0.12); r.at(-0.17); near(r.state.brightness, b + 0.08); r.up(); clock += 500; assert.strictEqual(r.press(), 2); assert.strictEqual(r.state.updates, 0);
// steps
const seen = (step, from, a, z, o = {}) => { const r = run({ step, ...o }, from); r.at(a, 1); slide(r, a, z); r.up(); return [...new Set(r.state.seen.map(x => +x.toFixed(3)))]; };
assert.deepStrictEqual(seen(10, 0.33, 0.3, 0.05), [0.4, 0.5, 0.6]); assert.deepStrictEqual(seen(25, 0.5, 0.4, -0.4), [0.75, 1]); assert.deepStrictEqual(seen(10, 0.3, 0, 0.35), [0.2, 0.1, 0]);
assert(seen(1, 0.3, 0.2, 0).every((x, i, a) => !i || Math.abs(x - a[i - 1] - 0.01) < 1e-6)); assert(seen(1, 0.3, 0.2, 0).length > 15);
r = run({ step: 10 }, 0.3); r.at(0.2, 1); slide(r, 0.2, 0.084); const n0 = r.state.seen.length; for (let i = 0; i < 40; i++) r.at(0.084 + (i % 2 ? 0.004 : -0.004)); assert(r.state.seen.length - n0 <= 1); r.up();       // a still finger does not go back and forth
r = run({ slide: false }); assert.strictEqual(r.state.feels, 0); r.at(0.2, 1); slide(r, 0.2, 0); assert.strictEqual(r.state.brightness, 0.5); r.p.slide = true; r.change(); assert.strictEqual(r.state.feels, 1);
// how hard it is pressed
const own = { start: "My own force", force: 50 };       // 0.13
r = run(own); r.at(0.2, 1); slide(r, 0.2, 0); assert.strictEqual(r.state.brightness, 0.5); assert.strictEqual(r.state.buzz, 0); r.state.force = 0.14; slide(r, 0.2, 0); near(r.state.brightness, 0.72); assert.strictEqual(r.state.buzz, 1); r.state.force = 0.02; slide(r, 0, 0.1); near(r.state.brightness, 0.56); r.up();      // a light press is not enough; once begun it goes on
r = run({ ...own, force: 20 }); r.state.force = 0.06; slide(r, 0.2, 0, 1); near(r.state.brightness, 0.72); r.up();                      // lighter than the light press of iOS
r = run({ ...own, keep: true }, 0.3); r.at(0.2, 1); r.state.force = 0.14; slide(r, 0.2, 0.05); const e = r.state.brightness; r.state.force = 0.1; r.at(0.03); assert(r.state.brightness > e); const f = r.state.brightness; r.state.force = 0.05; slide(r, 0.03, 0.3); assert.strictEqual(r.state.brightness, f); r.state.force = 0.14; slide(r, 0.3, 0.2); near(r.state.brightness, f + 0.16); assert.strictEqual(r.state.buzz, 2); r.up(); assert.strictEqual(r.state.updates, 0);      // let go a little, go back, press again
r = run({ keep: true }); r.at(0.2, 1); slide(r, 0.2, 0.1); const g = r.state.brightness; slide(r, 0.1, -0.2, 1); near(r.state.brightness, g); r.up();
// ---- presses ----
r = run(); let d = r.click(); assert.deepStrictEqual(r.calls, ["down " + d, "up " + (d + 80) + " " + d]);                                     // as in iOS: at once
r = run({ single: "Flashlight" }); r.click(); r.pass(0); assert.deepStrictEqual(r.calls, ["light"]);                                         // nothing to wait for
r = run({ double: "Flashlight" }); d = r.click(); assert.deepStrictEqual(r.calls, []); r.pass(400); assert.deepStrictEqual(r.calls, ["down " + d, "up " + (d + 80) + " " + d]);      // one press still opens the camera
r = run({ double: "Flashlight" }); r.click(); r.pass(100); r.click(); r.pass(2000); assert.deepStrictEqual(r.calls, ["light"]);
r = run({ single: "Lock", hold: "App", holdTarget: "safari" }); r.click(900); r.pass(2000); assert.deepStrictEqual(r.calls, ["open com.apple.mobilesafari"]);
r = run({ double: "Camera", hold: "ClipLog" }); r.click(900); r.pass(1000); r.click(); r.pass(100); r.click(900); r.pass(2000); assert.deepStrictEqual(r.calls, ["com.34306.cliplog.toggle", "open com.apple.camera"]);
r = run({ single: "Flashlight" }); d = r.click(900); r.pass(1000); assert.deepStrictEqual(r.calls, ["down " + d, "up " + (d + 900) + " " + d]);          // the long press of iOS
r = run({ single: "Nothing", hold: "Nothing" }); r.click(); r.click(900); r.pass(1000); assert.deepStrictEqual(r.calls, []);
for (const k of ["_foregroundCaptureSceneTargets", "_buttonEventRequestingScenes"]) { r = run({ single: "Flashlight", double: "Lock" }); r.targets[k] = 1; assert.strictEqual(r.press(), 2); assert(r.calls[0].startsWith("down")); }      // in a camera app it is the shutter
r = run({ single: "Flashlight" }); r.state.on = false; r.state.locked = true; assert.strictEqual(r.press(), 2);                              // it wakes the phone
r = run({ double: "Flashlight" }); r.click(); r.sw(false); r.pass(1000); assert.deepStrictEqual(r.calls, []);
// the scanner of WeChat: by its address, and as an app too when that did not bring it to the front
const scanURL = "url weixin://scanqrcode", press1 = r => r.click(), press2 = r => { r.click(); r.pass(100); r.click(); }, pressLong = r => r.click(900);
for (const [how, act] of [["single", press1], ["double", press2], ["hold", pressLong]]) {
  r = run({ [how]: "WeChat Scan" }); r.state.wechat = true; act(r); r.pass(4000); assert.deepStrictEqual(r.calls, [scanURL]); assert(r.state.buzz > 0);
  r = run({ [how]: "WeChat Scan" }); act(r); r.pass(4000); assert.deepStrictEqual(r.calls, [scanURL, "open com.tencent.xin"]);
}
r = run({ single: "WeChat Scan" }); r.state.noWeChat = true; r.click(); r.pass(4000); assert.deepStrictEqual(r.calls, []); assert(r.logs.includes("WeChat is not installed"));
r = run({ single: "WeChat Scan" }); r.state.camera = true; r.tick(); assert.strictEqual(r.press(), 2); assert(!r.calls.includes(scanURL));       // the shutter in the camera
r = run({ hold: "Shortcut", holdTarget: "a b" }); r.click(900); r.pass(1000); assert.deepStrictEqual(r.calls, ["url shortcuts://run-shortcut?name=a%20b"]);
// a camera has the button to itself: no brightness, no feeling asked for, and back again after it
for (const k of ["_foregroundCaptureSceneTargets", "_buttonEventRequestingScenes"]) {
  r = run(); r.targets[k] = 1; r.front(); assert.strictEqual(r.state.feels, 0); r.at(0.2, 1); slide(r, 0.2, 0); r.up(); assert.strictEqual(r.state.brightness, 0.5); assert.strictEqual(r.state.buzz, 0); r.tick(); assert.strictEqual(r.state.feels, 0);
  r.targets[k] = 0; r.front(); assert.strictEqual(r.state.feels, 1); r.at(0.2, 1); slide(r, 0.2, 0); near(r.state.brightness, 0.72); r.up();
}
r = run({ single: "Flashlight" }); r.state.camera = true; r.tick(); assert.strictEqual(r.state.feels, 0); assert.strictEqual(r.press(), 2); r.state.camera = false; r.tick(); assert.strictEqual(r.state.feels, 1);
r = run(); r.at(0.2, 1); slide(r, 0.2, 0.1); r.state.camera = true; r.tick(); assert.strictEqual(r.state.updates, 0); const c0 = r.state.brightness; slide(r, 0.1, 0); assert.strictEqual(r.state.brightness, c0);      // it opens in the middle of a slide
// it feels only while it is needed
r = run(); assert.strictEqual(r.state.feels, 1); r.state.on = false; r.tick(); assert.strictEqual(r.state.feels, 1); r.state.locked = true; r.tick(); assert.strictEqual(r.state.feels, 0); r.state.on = true; r.tick(); assert.strictEqual(r.state.feels, 1); r.at(0.2, 1); slide(r, 0.2, 0); r.sw(false); assert.strictEqual(r.state.feels, 0); assert.strictEqual(r.state.updates, 0); r.sw(true); assert.strictEqual(r.state.feels, 1);
assert(r.logs.some(l => l.startsWith("finger gone"))); assert(!r.logs.some(l => /Error/.test(l)), r.logs.join("\n"));
const [zh] = JSON.parse(fs.readFileSync(path.join(dir, "languages.json"), "utf8")), texts = ["Language", "Author", pkg.description, ...pkg.prefs.filter(x => x.kind !== "link").flatMap(x => [x.title, ...(x.options || [])])]; assert.deepStrictEqual(texts.filter(t => !zh.strings[t]), []);
// open after a respring: the outer display is off and locked, the inner one is in use. And in a pocket: all is off, and a press is for iOS
r = run({ single: "Flashlight" }, 0.5, { on: false, locked: true, lit: 1, lock: 0 }); assert.strictEqual(r.state.feels, 1); r.click(); r.pass(0); assert.deepStrictEqual(r.calls, ["light"]); r.at(0.2, 1); slide(r, 0.2, 0); near(r.state.brightness, 0.72); r.up();
r.state.lit = 0; r.state.lock = 1; r.tick(); assert.strictEqual(r.state.feels, 0); assert.strictEqual(r.press(), 2); assert(r.logs.some(l => l.includes("any lit 0, phone locked 1"))); r.state.lit = 1; r.tick(); assert.strictEqual(r.state.feels, 1);
r = run({ single: "Flashlight" }, 0.5, { on: false, locked: true, lit: 0, lock: 0 }); assert.strictEqual(r.press(), 2);       // a lock that has never said "locked" proves nothing
// from ActionButton-Duo: the flashlight in the Dynamic Island, a new strength is felt at once, and the languages
const told = (r, sel, ...args) => { const got = []; r.hooks[sel]({}, (...a) => got.push(a.length ? a[0] : "as it was"), ...args); return got; };
r = run({ torch: "None" }); r.state.torch = 4; assert.deepStrictEqual(told(r, "flashlightLevelDidChange:", null), []); r.state.torch = 0; assert.deepStrictEqual(told(r, "flashlightLevelDidChange:", null), ["as it was"]);
r = run({ torch: "Without blur" }); assert.deepStrictEqual(told(r, "setBlurRadius:", 20), ["as it was"]); r.state.torch = 4; told(r, "flashlightLevelDidChange:", null); assert.deepStrictEqual(told(r, "setBlurRadius:", 20), [0]); r = run(); r.state.torch = 4; told(r, "flashlightLevelDidChange:", null); assert.deepStrictEqual(told(r, "setBlurRadius:", 20), ["as it was"]);
r = run(); r.p.strength = "Light"; r.change(); r.pass(10); assert.strictEqual(r.state.buzz, 1); r.p.step = 5; r.change(); r.pass(10); assert.strictEqual(r.state.buzz, 1);
assert.strictEqual(JSON.parse(fs.readFileSync(path.join(dir, "languages.json"), "utf8")).length, 8);
console.log("CamControl-Duo: tests passed");
