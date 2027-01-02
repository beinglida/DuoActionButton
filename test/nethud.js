// Nethud-Duo with stand-ins for SpringBoard: where the readout goes, what it says, and that it rests while Control Centre moves.
// (It does not replace a try on the phone.)
const assert = require("assert"), fs = require("fs"), path = require("path"), dir = path.join(__dirname, "../tweaks/Nethud-Duo");
const source = fs.readFileSync(path.join(dir, "tweak.js"), "utf8"), pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
const defaults = Object.fromEntries(pkg.prefs.filter(r => r.key).map(r => [r.key, r.default]));
let clock = 1e6; Date.now = () => clock;
function run(prefs = {}) {
  const p = { ...defaults, ...prefs }, hooks = {}, did = [], errors = [], timers = [], all = []; let bytes = [0, 0], sw, changed, tick, own, layouts = 0;
  const color = { isEqual_: c => c === color, isKindOfClass_: () => true };
  class View {
    constructor(c, f = [0, 0, 0, 0], sup = null) { this.c = c; this.f = f; this.subs = []; this.sup = null; this.gs = []; this.cons = []; this.hid = false; this.mode = 4; this.t = 0; all.push(this); if (sup) sup.addSubview_(this); }
    class() { return this.c; } frame() { return this.f; } bounds() { return [0, 0, this.f[2], this.f[3]]; } setFrame_(f) { this.f = f; layouts++; } superview() { return this.sup; } subviews() { return this.subs.slice(); }
    addSubview_(v) { v.removeFromSuperview(); v.sup = this; this.subs.push(v); } removeFromSuperview() { if (this.sup) this.sup.subs = this.sup.subs.filter(x => x !== this); this.sup = null; }
    isHidden() { return this.hid; } setHidden_(h) { this.hid = h; } alpha() { return 1; } setNeedsLayout() { this.needs = true; } layoutIfNeeded() { for (const v of this.subs) if (v.later) { v.f = v.later; v.later = null; } } tag() { return this.t; } setTag_(t) { this.t = t; } window() { return this.win || (this.sup && this.sup.window()); }
    contentMode() { return this.mode; } setContentMode_(m) { this.mode = m; } intrinsicContentSize() { return [12, 12]; } constraints() { return this.cons; } tintColor() { return color; } textColor() { return color; }
    widthAnchor() { const v = this; return { constraintEqualToConstant_: n => { const k = { n, id: null, pr: 1000, setPriority_: x => { k.pr = x; }, setIdentifier_: x => { k.id = x; }, identifier: () => k.id, setActive_: () => { v.cons.push(k); }, setConstant_: x => { k.n = x; layouts++; } }; return k; } }; }
    text() { return this.s; } setText_(s) { this.s = s; } gestureRecognizers() { return this.gs; } addGestureRecognizer_(g) { this.gs.push(g); } removeGestureRecognizer_(g) { this.gs = this.gs.filter(x => x !== g); } isUserInteractionEnabled() { return true; }
  }
  for (const n of ["setUserInteractionEnabled_", "setTextAlignment_", "setTextColor_", "setAdjustsFontSizeToFitWidth_", "setMinimumScaleFactor_", "setNumberOfLines_", "setFont_", "setAutoresizingMask_", "setBackgroundColor_", "setWindowLevel_", "setRootViewController_", "sizeToFit"]) View.prototype[n] = () => {};
  const window = new View("Window"); window.win = window; const bar = new View("STUIStatusBar", [0, 0, 400, 130], window), space = new View("Space", [300, 0, 60, 90], bar);
  const clockView = new View("STUIStatusBarStringView", [10, 40, 40, 12], space), bell = new View("STUIStatusBarImageView", [24, 22, 12, 12], space); clockView.s = "9:41"; if (p.noBell) bell.hid = true;
  const app = { _simulateLockButtonPress: () => did.push("lock"), openURL_options_completionHandler_: u => did.push(u), takeScreenshot: () => did.push("screenshot"), connectedScenes: () => [], launchApplicationWithIdentifier_suspended_: a => did.push("old way " + a), ringerControl: () => ({ _accessibilityIsRingerMuted: () => false, setRingerMuted_withFeedback_reason_clientType_: () => did.push("mute") }) };
  const apps = [["com.apple.camera", "Camera"], ["com.apple.mobilesafari", "Safari"]].map(([i, n]) => ({ bundleIdentifier: () => i, displayName: () => n, hasHiddenTag: () => false, processState: () => null }));
  const make = c => ({ alloc: () => ({ init: () => new View(c), initWithFrame_: () => new View(c) }) }), press = () => ({ isKindOfClass_: () => true, setMinimumPressDuration_() {}, state: () => 1 });
  const classes = { UIView: { ...make("UIView"), areAnimationsEnabled: () => false }, UILabel: make("UILabel"), UIWindow: make("UIWindow"), UIViewController: { alloc: () => ({ init: () => { const v = new View("Page", [0, 0, 400, 800]); return { view: () => v }; } }) }, UIScreen: { mainScreen: () => ({ bounds: () => [0, 0, 400, 800] }) },
    UIColor: { whiteColor: () => color, clearColor: () => color }, UIFont: { systemFontOfSize_weight_: () => ({}), systemFontOfSize_: () => ({}) }, UILongPressGestureRecognizer: { alloc: () => ({ initWithTarget_action_: press }) }, UIApplication: { sharedApplication: () => app }, NSURL: { URLWithString_: u => u },
    SBUIFlashlightController: { sharedInstance: () => ({ level: () => 0, setLevel_: () => did.push("light") }) }, SBApplicationController: { sharedInstance: () => ({ applicationWithBundleIdentifier_: i => apps.find(a => a.bundleIdentifier() === i) || null, allApplications: () => apps }) }, SBMainWorkspace: { sharedInstance: () => ({ _activateApplicationFromAccessibility_: a => did.push(a.bundleIdentifier()) }) } };
  const api = { device: { duo: true }, cls: n => classes[n], pref: k => p[k] ?? null, log: m => { if (/Error|no |is not/.test(m)) errors.push(m); }, post: n => did.push(n), traffic: () => bytes.slice(), views: n => all.filter(v => v.c === n && v.window()), after: (s, f) => timers.push(f), every: (s, f) => { tick = f; }, onPrefs: f => { changed = f; }, onSwitch: f => { sw = f; },
    hook: (c, s, f) => { hooks[c + " " + s] = f; return true; }, newClass: (n, a, m) => { own = m; return { alloc: () => ({ init: () => ({}) }) }; } };
  new Function(...Object.keys(api), source)(...Object.values(api));
  const box = () => all.find(v => v.t === 0x4E4855 && v.sup), flush = () => { for (const f of timers.splice(0)) f(); };
  return { did, errors, bell, space, all, box, flush, lines: () => box().subs.map(l => l.s), sw: on => sw(on), set: (k, v) => { p[k] = v; changed(); }, held: () => own["bellLongPressed:"][1](null, null, press()), layouts: () => layouts,
    second(down, up) { clock += 1000; bytes = [bytes[0] + down, bytes[1] + up]; tick(); }, text: v => hooks["STUIStatusBarStringView setText:"](v, () => {}), centre: state => hooks["SBControlCenterController controlCenterViewController:didChangePresentationState:"]({ isVisible: () => state !== 0 }, () => {}, null, state),
    layout: b => hooks["STUIStatusBar layoutSubviews"](b, () => {}), appear: v => hooks["STUIStatusBarStringView didMoveToWindow"](v, () => {}), add(c, f, sup) { return new View(c, f, sup); }, bar };
}
let r = run(); assert.strictEqual(r.box().sup, r.bell); r.second(2048000, 512); assert.deepStrictEqual(r.lines(), ["\u2191", "512 B/s", "\u2193", "2.0 MB/s"]); assert.strictEqual(r.bell.cons.length, 1); assert.strictEqual(r.bell.cons[0].pr, 999); assert.strictEqual(r.bell.gs.length, 1);        // beside the bell
// switched off: the bell is as before
r.sw(false); assert(!r.box()); assert.strictEqual(r.bell.cons[0].pr, 1); assert.strictEqual(r.bell.mode, 4); assert.strictEqual(r.bell.gs.length, 0); r.sw(true); assert.strictEqual(r.box().sup, r.bell); assert.deepStrictEqual(r.errors, []);
r = run({ noBell: true }); assert.strictEqual(r.box().sup, r.space); assert.deepStrictEqual(r.errors, []);                                         // no symbol: over the clock
// while Control Centre comes, is there and goes, nothing is laid out; its own status bar gets no readout
r = run(); r.second(1, 1); r.centre(1); const before = r.layouts(); const cc = r.add("CCUIStatusBar", [0, 0, 400, 130], r.bar), its = r.add("Space", [300, 0, 60, 90], cc), clock2 = r.add("STUIStatusBarStringView", [10, 40, 40, 12], its); clock2.s = "9:41";
for (let i = 0; i < 9; i++) { r.text(clock2); r.second(99999, 99999); } r.centre(2); r.centre(3); r.centre(0); assert.strictEqual(r.layouts(), before); r.flush(); r.second(1024, 1024); assert.deepStrictEqual(r.lines(), ["\u2191", "1.0 KB/s", "\u2193", "1.0 KB/s"]); assert(!its.subs.some(v => v.t)); assert.deepStrictEqual(r.errors, []);
// another app comes to the front: a status bar without a layout yet, and a bell that comes after the clock
r = run(); r.second(4096, 0); { const top = r.bar.sup, b2 = r.add("STUIStatusBar", [0, 0, 400, 130], top), s2 = r.add("Space", [300, 0, 60, 90], b2), c2 = r.add("STUIStatusBarStringView", [0, 0, 0, 0], s2); c2.s = "9:41"; c2.later = [10, 40, 40, 12];
  const mine = () => r.all.find(v => v.t === 0x4E4855 && v.sup && (v.sup === s2 || v.sup.sup === s2)); r.appear(c2); assert(mine().hid); assert(b2.needs);                          // not shown before it has a place
  const i2 = r.add("STUIStatusBarImageView", [0, 0, 0, 0], s2); i2.later = [24, 22, 12, 12]; r.layout(r.bar); assert(mine().hid); r.layout(b2); assert(!mine().hid); assert.strictEqual(mine().sup, i2); assert.deepStrictEqual(mine().subs.map(l => l.s), ["\u2191", "0 B/s", "\u2193", "4.0 KB/s"]);
  const n = r.layouts(); r.layout(b2); r.text(c2); r.second(4096, 0); assert.strictEqual(r.layouts(), n); assert.strictEqual(r.box().sup, r.bell);                                   // and it stays there
  clock += 9000; r.flush(); r.layout(b2); assert.strictEqual(r.layouts(), n); }
r = run(); { const b2 = r.add("STUIStatusBar", [0, 0, 400, 130], r.bar.sup), s2 = r.add("Space", [300, 0, 60, 90], b2), c2 = r.add("STUIStatusBarStringView", [10, 40, 40, 12], s2); c2.s = "9:41"; r.appear(c2); r.layout(b2);      // the bell after the first layout
  const i2 = r.add("STUIStatusBarImageView", [24, 22, 12, 12], s2), m = () => r.all.find(v => v.t === 0x4E4855 && v.sup && (v.sup === s2 || v.sup.sup === s2)); assert.strictEqual(m().sup, s2); r.layout(b2); assert.strictEqual(m().sup, i2); }
r = run(); { const b2 = r.add("STUIStatusBar", [0, 0, 400, 130], r.bar.sup), s2 = r.add("Space", [300, 0, 60, 90], b2), c2 = r.add("STUIStatusBarStringView", [10, 40, 40, 12], s2); c2.s = "9:41"; r.appear(c2); r.flush(); assert(!r.all.find(v => v.t === 0x4E4855 && v.sup === s2).hid); }      // no layout came
assert.deepStrictEqual(r.errors, []);
// the long press on the bell
for (const [act, what, out] of [["Flashlight", "", ["light"]], ["Camera", "", ["com.apple.camera"]], ["App", "safari", ["com.apple.mobilesafari"]], ["App", "", []], ["App", "no such", []], ["Nothing", "", []], ["Shortcut", "x", ["shortcuts://run-shortcut?name=x"]], ["Silent mode", "", ["mute"]], ["Screenshot", "", ["screenshot"]], ["Lock", "", ["lock"]], ["ClipLog", "", ["com.34306.cliplog.toggle"]]]) { r = run({ bellAction: act, bellTarget: what }); r.held(); assert.deepStrictEqual(r.did, out, act); }
r = run({ bellPress: false }); r.held(); assert.deepStrictEqual(r.did, []);
r = run({ form: "One line at the top" }); r.second(2048, 0); assert(!r.box()); assert(r.all.some(v => v.s === "\u2191 0 B/s  \u2193 2.0 KB/s")); r.set("form", "Beside the bell"); assert(r.box()); assert.deepStrictEqual(r.errors, []);      // the other layout
// every text of the settings in every language
const languages = JSON.parse(fs.readFileSync(path.join(dir, "languages.json"), "utf8")), texts = new Set(["Language", "Author", pkg.description]);
for (const row of pkg.prefs) { if (row.kind === "link" || row.older) continue; texts.add(row.title); for (const o of row.options || []) if (o !== "ClipLog") texts.add(o); }
assert.strictEqual(languages.length, 8); for (const l of languages) { assert.deepStrictEqual([...texts].filter(t => !l.strings[t]), [], l.name); assert.deepStrictEqual(Object.keys(l.strings).filter(t => !texts.has(t)), [], l.name); }
console.log("Nethud-Duo: tests passed");
