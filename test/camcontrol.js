// CamControl-Duo with a stand-in for the button, which reports as the real one did in a log of the phone: a button for every stage the finger went through, all of them in every event, each event twice.
const assert = require("assert"), fs = require("fs"), path = require("path"), dir = path.join(__dirname, "../tweaks/CamControl-Duo");
const source = fs.readFileSync(path.join(dir, "tweak.js"), "utf8"), pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")), defaults = Object.fromEntries(pkg.prefs.filter(r => r.key).map(r => [r.key, r.default]));
let clock = 1e6; Date.now = () => clock;
function run(prefs = {}, brightness = 0.5) {
  const p = { ...defaults, ...prefs }, hooks = {}, logs = [], state = { brightness, on: true, locked: false, feels: 0, buzz: 0, updates: 0, seen: [] }; let sw, tick, held = [];
  const display = { brightnessLevel: () => state.brightness, setBrightnessLevel_animated_: (b, a) => { assert(b >= 0 && b <= 1 && a === false && state.updates === 1); state.brightness = b; state.seen.push(b); }, noteValueUpdatesWillBegin: () => state.updates++, noteValueUpdatesDidEnd: () => state.updates-- };
  const classes = { UIApplication: { sharedApplication: () => ({ captureHardwareButton: () => ({ requestActiveScanningModeForReason_: () => { state.feels++; return { invalidate: () => state.feels-- }; } }), brightnessControl: () => ({ _controllerForRoute_: r => r === 1 ? display : null }) }) }, SBBacklightController: { sharedInstanceForMainDisplay: () => ({ screenIsOn: () => state.on }) }, SBLockScreenManager: { sharedInstanceForMainDisplay: () => ({ isUILocked: () => state.locked }) }, UIImpactFeedbackGenerator: { alloc: () => ({ initWithStyle_: () => ({ impactOccurred: () => state.buzz++ }) }) } };
  const api = { cls: n => classes[n], pref: k => p[k] ?? null, log: (...a) => logs.push(a.join(" ")), hook: (c, s, f) => { hooks[s] = f; return true; }, every: (s, f) => { tick = f; }, onSwitch: f => { sw = f; } };
  new Function(...Object.keys(api), source)(...Object.values(api));
  const button = o => ({ _isTouching: () => o.touch, _stage: () => o.stage, _phase: () => o.phase, _position: () => [NaN, o.at], _normalizedForce: () => 0.1, _physicalButton: () => 5, _physicalButtonSource: () => 0 });
  const send = () => { clock += 10; for (const k of [1, 2]) hooks["_setHIDEvent:"]({ _allDynamicButtons: () => ({ allObjects: () => held.map(button) }) }, () => {}); held = held.filter(h => h.phase < 3); };
  const at = (x, stage = 2) => {
    const last = held[held.length - 1];
    if (last && last.stage === stage) { last.at = x; last.phase = 1; }
    else if (!last || last.stage < stage) { if (last) last.phase = 2; held.push({ stage, at: x, phase: 0, touch: true }); }
    else { last.phase = 3; last.at = x; send(); while (held.length && held[held.length - 1].stage > stage) held.pop(); const h = held[held.length - 1]; if (h && h.stage === stage) { h.phase = 1; h.at = x; } else held.push({ stage, at: x, phase: 0, touch: true }); }
    send();
  };
  const up = () => { const last = held[held.length - 1]; if (last.stage > 1) at(last.at, 1); held = [held[held.length - 1]]; held[0].phase = 3; held[0].touch = false; send(); };
  return { state, logs, at, up, tick: () => tick(), sw: x => sw(x), press() { let n = 0; hooks["_handleButtonDownAtTimestamp:isAccessibilityEvent:"]({}, () => n++); hooks["_handleButtonUpAtTimestamp:forDownTimestamp:isAccessibilityEvent:"]({}, () => n++); return n; } };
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
// the full press stays iOS's, but not in a slide
r = run(); r.at(0.19, 1); r.at(0.132); r.at(0.04); r.at(0.0); assert(r.state.brightness !== 0.5); r.at(-0.098, 4); assert.strictEqual(r.press(), 2); assert.strictEqual(r.state.brightness, 0.5); slide(r, -0.1, 0.3, 4); r.up(); assert.strictEqual(r.state.brightness, 0.5); assert.strictEqual(r.state.updates, 0);      // a quick press that shakes
r = run(); r.at(0.2, 1); slide(r, 0.2, 0); const b = r.state.brightness; r.at(0, 4); assert.strictEqual(r.press(), 0); assert.strictEqual(r.state.brightness, b); r.at(0.1, 2); r.at(0.1); r.at(0.05); near(r.state.brightness, b + 0.08); r.up(); assert.strictEqual(r.press(), 0); clock += 500; assert.strictEqual(r.press(), 2); assert.strictEqual(r.state.updates, 0);
// it feels only while it is needed
r = run(); assert.strictEqual(r.state.feels, 1); r.state.on = false; r.tick(); assert.strictEqual(r.state.feels, 1); r.state.locked = true; r.tick(); assert.strictEqual(r.state.feels, 0); r.state.on = true; r.tick(); assert.strictEqual(r.state.feels, 1); r.at(0.2, 1); slide(r, 0.2, 0); r.sw(false); assert.strictEqual(r.state.feels, 0); assert.strictEqual(r.state.updates, 0); r.sw(true); assert.strictEqual(r.state.feels, 1);
assert(r.logs.some(l => l.startsWith("finger gone"))); assert(!r.logs.some(l => /Error/.test(l)), r.logs.join("\n"));
const [zh] = JSON.parse(fs.readFileSync(path.join(dir, "languages.json"), "utf8")), texts = ["Language", "Author", pkg.description, ...pkg.prefs.filter(x => x.kind !== "link").flatMap(x => [x.title, ...(x.options || [])])]; assert.deepStrictEqual(texts.filter(t => !zh.strings[t]), []);
console.log("CamControl-Duo: tests passed");
