// CamControl-Duo with a stand-in for the button: what a slide does to the brightness, and what is left to iOS. (What the real button reports is only known from the phone.)
const assert = require("assert"), fs = require("fs"), path = require("path"), dir = path.join(__dirname, "../tweaks/CamControl-Duo");
const source = fs.readFileSync(path.join(dir, "tweak.js"), "utf8"), pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")), defaults = Object.fromEntries(pkg.prefs.filter(r => r.key).map(r => [r.key, r.default]));
let clock = 1e6; Date.now = () => clock;
function run(prefs = {}, brightness = 0.5) {
  const p = { ...defaults, ...prefs }, hooks = {}, logs = [], state = { brightness, on: true, locked: false, feels: 0, buzz: 0 }; let sw, tick, button = null;
  const screen = { brightness: () => state.brightness, setBrightness_: b => { assert(b >= 0 && b <= 1); state.brightness = b; } };
  const classes = { UIApplication: { sharedApplication: () => ({ captureHardwareButton: () => ({ requestActiveScanningModeForReason_: () => { state.feels++; return { invalidate: () => state.feels-- }; } }), windowSceneManager: () => ({ activeDisplayWindowScene: () => ({ screen: () => screen }) }) }) }, SBBacklightController: { sharedInstanceForMainDisplay: () => ({ screenIsOn: () => state.on }) }, SBLockScreenManager: { sharedInstanceForMainDisplay: () => ({ isUILocked: () => state.locked }) }, UIImpactFeedbackGenerator: { alloc: () => ({ initWithStyle_: () => ({ impactOccurred: () => state.buzz++ }) }) } };
  const api = { cls: n => classes[n], pref: k => p[k] ?? null, log: (...a) => logs.push(a.join(" ")), hook: (c, s, f) => { hooks[s] = f; return true; }, every: (s, f) => { tick = f; }, onSwitch: f => { sw = f; } };
  new Function(...Object.keys(api), source)(...Object.values(api));
  const send = b => { button = b; clock += 20; hooks["_setHIDEvent:"]({ _allDynamicButtons: () => ({ allObjects: () => [button] }) }, () => {}); };
  const at = (x, o = {}) => send({ _isTouching: () => !o.gone, _stage: () => o.stage ?? 2, _phase: () => o.gone ? 3 : 1, _position: () => o.y ? [0.5, x] : [x, 0.5], _normalizedForce: () => o.force ?? 0.4, _physicalButton: () => 5, _physicalButtonSource: () => 0, _nextStageNormalizedForceThreshold: () => 0.5, _pressedStageNormalizedForceThreshold: () => 0.3 });
  return { state, logs, at, tick: () => tick(), sw: x => sw(x), press() { let n = 0; hooks["_handleButtonDownAtTimestamp:isAccessibilityEvent:"]({}, () => n++); hooks["_handleButtonUpAtTimestamp:forDownTimestamp:isAccessibilityEvent:"]({}, () => n++); return n; } };
}
const near = (a, b) => assert(Math.abs(a - b) < 0.011, a + " is not " + b), slide = (r, from, to, o) => { for (let i = 0; i <= 50; i++) r.at(from + (to - from) * i / 50, o); };
let r = run(); slide(r, 0.2, 0.5); near(r.state.brightness, 0.74); r.at(0.5, { gone: true }); assert.strictEqual(r.state.buzz, 1); slide(r, 0.5, 0.2); near(r.state.brightness, 0.5);                // there and back
r = run(); slide(r, 0.2, 0.5, { y: true }); near(r.state.brightness, 0.74); r = run(); slide(r, 20, 38); near(r.state.brightness, 0.74);                                             // along the other axis; in points
r = run({ reverse: true }); slide(r, 0.2, 0.5); near(r.state.brightness, 0.26); r = run({ speed: 2 }); slide(r, 0.2, 0.4); near(r.state.brightness, 0.78);
r = run(); slide(r, 0.2, 0.23); assert.strictEqual(r.state.brightness, 0.5); r = run(); slide(r, 0.2, 0.9, { stage: 1, force: 0.05 }); assert.strictEqual(r.state.brightness, 0.5);     // lying there; only touched
r = run({ start: "A touch" }); slide(r, 0.2, 0.5, { stage: 1, force: 0.05 }); near(r.state.brightness, 0.74);
r = run(); r.at(0.2, { stage: 1, force: 0.05 }); r.at(0.2); slide(r, 0.2, 0.5, { stage: 1, force: 0.05 }); near(r.state.brightness, 0.74);                                           // pressed once, then held loosely
r = run({}, 0.9); slide(r, 0.1, 0.9); assert.strictEqual(r.state.brightness, 1); slide(r, 0.9, 0.8); near(r.state.brightness, 0.9); assert.strictEqual(r.state.buzz, 2);                  // at the end it turns at once
r = run(); slide(r, 0.2, 0.9, { stage: 1, force: 0.9 }); assert.strictEqual(r.state.brightness, 0.5); r = run(); r.at(0.3, { stage: 2, force: 0.02 }); assert.strictEqual(r.state.buzz, 1); slide(r, 0.3, 0.6, { stage: 3, force: 0.02 }); near(r.state.brightness, 0.74); assert.strictEqual(r.state.buzz, 1);   // iOS decides what a light press is, not the force
// the full press stays iOS's, but not in a slide
r = run(); assert.strictEqual(r.press(), 2); slide(r, 0.2, 0.5); assert.strictEqual(r.press(), 0); r.at(0.5, { gone: true }); assert.strictEqual(r.press(), 0); clock += 500; assert.strictEqual(r.press(), 2);
r = run(); slide(r, 0.2, 0.8, { stage: 4, force: 1 }); assert.strictEqual(r.state.brightness, 0.5);
// it feels only while it is needed
r = run(); assert.strictEqual(r.state.feels, 1); r.state.on = false; r.tick(); assert.strictEqual(r.state.feels, 1); r.state.locked = true; r.tick(); assert.strictEqual(r.state.feels, 0); r.state.on = true; r.tick(); assert.strictEqual(r.state.feels, 1); r.sw(false); assert.strictEqual(r.state.feels, 0); r.sw(true); assert.strictEqual(r.state.feels, 1);
r = run(); slide(r, 0.2, 0.5); r.at(0.5, { gone: true }); assert(r.logs.some(l => l.startsWith("first event"))); assert(r.logs.some(l => l.startsWith("finger gone"))); assert(!r.logs.some(l => /Error/.test(l)));
const [zh] = JSON.parse(fs.readFileSync(path.join(dir, "languages.json"), "utf8")), texts = ["Language", "Author", pkg.description, ...pkg.prefs.filter(x => x.kind !== "link").flatMap(x => [x.title, ...(x.options || [])])]; assert.deepStrictEqual(texts.filter(t => !zh.strings[t]), []);
console.log("CamControl-Duo: tests passed");
