// The logic of tweak.js with stand-ins for SpringBoard: which action comes after which taps. (It does not replace a try on the phone.)
const assert = require("assert"), fs = require("fs"), path = require("path"), dir = path.join(__dirname, "../tweaks/DuoActionButton");
const source = fs.readFileSync(path.join(dir, "tweak.js"), "utf8"), pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
let clock = 1e6; Date.now = () => clock;
const defaults = Object.fromEntries(pkg.prefs.filter(r => r.key).map(r => [r.key, r.default]));
function run(prefs = {}) {
  const p = { ...defaults, ...prefs }, hooks = {}, did = [], timers = [], buzzes = [], styles = []; let now = 0, sw, changed;
  const app = { launchApplicationWithIdentifier_suspended_: a => did.push("old way " + a), takeScreenshot: () => did.push("screenshot"), _simulateLockButtonPress: () => did.push("lock"),
    openURL_options_completionHandler_: u => did.push(u), ringerControl: () => ({ _accessibilityIsRingerMuted: () => false, setRingerMuted_withFeedback_reason_clientType_: m => did.push("mute " + m) }) };
  // a screen: the card of an app, the home screen, the status icons at the top right
  const all = []; let own = null;
  const view = (c, f, win) => { const v = { c, f, win, gs: [], scale: 1, sup: null, class: () => ({ toString: () => c }), window: () => win || v, superview: () => v.sup, bounds: () => [0, 0, f[2], f[3]], isHidden: () => !!v.hid, alpha: () => 1, windowScene: () => "scene",
    convertRect_toView_: () => [f[0], f[1], f[2] * v.scale, f[3] * v.scale], convertPoint_toWindow_: p => p, gestureRecognizers: () => v.gs.length ? v.gs.slice() : null, addGestureRecognizer_: g => { g.on = v; v.gs.push(g); }, removeGestureRecognizer_: g => { v.gs = v.gs.filter(x => x !== g); } }; all.push(v); return v; };
  const press = () => { const g = { name: () => g.n, setName_: n => { g.n = n; }, setMinimumPressDuration_() {}, setDelegate_() {}, view: () => g.on, locationInView_: () => g.p, state: () => 1, isKindOfClass_: () => true }; return g; };
  const win = view("Window", [0, 0, 400, 600]), card = view("SBFluidSwitcherItemContainer", [0, 0, 400, 600], win); view("SBRootFolderView", [0, 0, 400, 600], win); const icons = view("STUIStatusBarForegroundView", [310, 10, 80, 110], win), bar = view("STUIStatusBar", [0, 0, 400, 130], win), image = view("STUIStatusBarImageView", [320, 20, 12, 12], win); icons.sup = bar; image.sup = icons;
  const centre = view("STUIStatusBar", [0, 0, 400, 130], win), inCentre = view("STUIStatusBarForegroundView", [310, 10, 80, 110], win); inCentre.sup = centre; centre.sup = view("CCUIStatusBar", [0, 0, 400, 130], win);
  const apps = [["com.apple.Safari.hidden", "Safari", true], ["com.apple.mobilesafari", "Safari"], ["com.tencent.xin", "WeChat"], ["com.apple.camera", "Camera"], ["com.google.ios.youtube", "YouTube"], ["com.google.ios.youtubemusic", "YouTube Music"]].map(([i, n, h]) => ({ bundleIdentifier: () => i, displayName: () => n, hasHiddenTag: () => !!h, processState: () => ({ isForeground: () => true }) }));
  const workspace = p.noWorkspace ? null : { sharedInstance: () => ({ _activateApplicationFromAccessibility_: a => did.push(a.bundleIdentifier()) }) };
  const classes = { CABackdropLayer: "backdrop", UIImpactFeedbackGenerator: p.noEngine ? null : { alloc: () => ({ initWithStyle_: style => ({ impactOccurred: () => { buzzes.push(did.length); styles.push(style); } }) }) }, SBMainWorkspace: workspace, SBApplicationController: { sharedInstance: () => ({ applicationWithBundleIdentifier_: i => apps.find(a => a.bundleIdentifier() === i) || null, allApplications: () => apps }) }, UILongPressGestureRecognizer: { alloc: () => ({ initWithTarget_action_: press }) }, UIApplication: { sharedApplication: () => app }, SBUIFlashlightController: { sharedInstance: () => ({ level: () => p.level || 0, setLevel_: () => did.push("light") }) }, NSURL: { URLWithString_: s => s } };
  const api = { cls: n => classes[n], pref: k => p[k] ?? null, log() {}, post: n => did.push(n), after: (s, f) => timers.push([now + s, f]), onSwitch: f => { sw = f; }, onPrefs: f => { const g = changed; changed = () => { if (g) g(); f(); }; }, views: n => all.filter(v => v.c === n), newClass: (n, a, m) => { own = m; return { alloc: () => ({ init: () => ({}) }) }; }, hook: (c, s, f) => { hooks[c + " " + s] = f; return true; } };
  new Function(...Object.keys(api), source)(...Object.values(api));
  const held = (on, p) => { const g = on.gs[0]; if (!g) return false; g.p = p; if (own["gestureRecognizerShouldBegin:"][1](null, null, g) !== true) return false; own["held:"][1](null, null, g); return true; };
  return { did, buzzes, styles, set: (k, v) => { p[k] = v; changed(); }, bar, image, centre, card, win, icons, held, other: v => { const g = press(); g.on = v; return own["gestureRecognizer:shouldRequireFailureOfGestureRecognizer:"][1](null, null, null, g); }, sw: on => sw(on),
    go(t) { for (;;) { timers.sort((a, b) => a[0] - b[0]); if (!timers.length || timers[0][0] > t + 1e-9) break; const [at, f] = timers.shift(); now = at; f(); } now = t; return did; },
    tap: open => hooks["SBControlCenterCoordinator handleIndirectStatusBarAction"]({ isPresented: () => !!open }, () => "orig"),
    around: v => hooks["SBSystemApertureViewController variableBlurView"]({}, () => v),
    hook: (name, ...args) => { const got = []; hooks[name]({}, (...a) => got.push(a.length ? a[0] : "as it was"), ...args); return got; },
    double: () => hooks["SBDeviceApplicationSceneViewController _statusBarDoubleTapTop:"]({}, () => "orig") };
}
let r = run(); assert.strictEqual(r.tap(), true); assert.deepStrictEqual(r.go(0.2), []); assert.deepStrictEqual(r.go(0.4), ["light"]);             // one
r = run(); r.tap(); r.go(0.25); r.tap(); assert.deepStrictEqual(r.go(5), ["com.apple.camera"]);                                                  // two
r = run(); r.tap(); r.go(0.5); r.tap(); assert.deepStrictEqual(r.go(5), ["light", "light"]);                                                     // too slow: one, and one
r = run({ timeout: 0.8 }); r.tap(); r.go(0.5); r.tap(); assert.deepStrictEqual(r.go(5), ["com.apple.camera"]);                                   // the setting counts
r = run(); r.tap(); r.go(0.1); r.tap(); r.go(0.2); r.tap(); assert.deepStrictEqual(r.go(5), ["com.apple.camera", "light"]);                      // three: two, and one
r = run(); r.double(); assert.deepStrictEqual(r.go(5), ["com.apple.camera"]);                                                                    // iOS's own double tap
r = run({ double: "Nothing" }); r.tap(); assert.deepStrictEqual(r.go(0), ["light"]);                                                             // nothing to wait for
r = run({ single: "Nothing" }); r.tap(); assert.deepStrictEqual(r.go(5), []);
r = run(); assert.strictEqual(r.tap(true), "orig"); assert.deepStrictEqual(r.go(5), []);                                                         // Control Centre is open
r = run(); r.tap(); r.go(0.1); r.sw(false); assert.deepStrictEqual(r.go(5), []);                                                                 // switched off in between
for (const option of pkg.prefs[0].options) { r = run({ single: option, singleTarget: "com.tencent.xin" }); r.tap(); assert.strictEqual(r.go(5).length, option === "Nothing" ? 0 : 1, option); }      // every option does something
r = run({ single: "Shortcut", singleTarget: "开灯 1" }); r.tap(); assert.deepStrictEqual(r.go(5), ["shortcuts://run-shortcut?name=" + encodeURIComponent("开灯 1")]);
// an app by name or identifier, or a part of them
for (const [what, id] of [["Safari", "com.apple.mobilesafari"], ["Wechat", "com.tencent.xin"], ["tencent.xin", "com.tencent.xin"], ["youtube", "com.google.ios.youtube"], ["you", "com.google.ios.youtube"], ["youtube music", "com.google.ios.youtubemusic"], ["com.apple.camera", "com.apple.camera"]]) {
  r = run({ holdTarget: " " + what + " " }); assert(r.held(r.bar, [350, 100])); assert.deepStrictEqual(r.go(5), [id], what);
}
r = run({ holdTarget: "no such app" }); assert(r.held(r.bar, [350, 100])); assert.deepStrictEqual(r.go(5), []);
r = run({ noWorkspace: true }); r.tap(); r.go(0.1); r.tap(); assert.deepStrictEqual(r.go(5), ["old way com.apple.camera"]);                              // another version of iOS
// a long press
const W = [350, 100];
r = run({ holdTarget: "com.tencent.xin" }); assert(r.held(r.card, W)); assert.deepStrictEqual(r.go(5), ["com.tencent.xin"]);                                // in an app
r = run({ holdTarget: "com.apple.camera" }); r.card.hid = true; assert(r.held(r.win, W)); assert.deepStrictEqual(r.go(5), ["com.apple.camera"]);   // on the home screen
// on the status bar itself, where iOS has its tap: with an app or without, whatever cards are left behind; not in Control Centre
r = run({ holdTarget: "com.tencent.xin" }); r.card.scale = 0.95; assert(r.held(r.bar, W)); assert.deepStrictEqual(r.go(5), ["com.tencent.xin"]); assert.strictEqual(r.bar.gs.length, 1); assert.strictEqual(r.centre.gs.length, 0);
assert(!r.held(r.bar, W) || r.go(6).length === 1);                                                                                             // two of them for one press: once
r = run(); assert(!r.held(r.card, W)); assert(!r.held(r.bar, W));                                                                                // no app given: left to MilkyWay
r = run({ holdTarget: "com.tencent.xin" }); assert(!r.held(r.card, [100, 300])); r.card.scale = 0.95; assert(!r.held(r.card, W)); assert(!r.held(r.win, W));        // elsewhere, and in the app switcher
r = run({ hold: "Flashlight" }); assert(r.held(r.card, W)); assert.deepStrictEqual(r.go(5), ["light"]);
r = run({ hold: "Nothing" }); assert(!r.held(r.card, W));
r = run({ holdTarget: "com.tencent.xin" }); assert(r.other(r.image)); assert(!r.other(r.bar)); assert(!r.other(r.card)); r.sw(false); assert.strictEqual(r.card.gs.length + r.win.gs.length, 0); r.sw(true); assert.strictEqual(r.card.gs.length, 1); assert.strictEqual(r.win.gs.length, 1);
// vibration: once with every action, before it; not with "Nothing", without an app, or twice with silent mode
const buzzes = (prefs, what = "tap") => { const x = run(prefs); if (what === "two") { x.tap(); x.go(0.1); } if (what === "hold") x.held(x.bar, W); else x.tap(); x.go(5); return x.buzzes; };
assert.deepStrictEqual(buzzes({}), [0]); assert.deepStrictEqual(buzzes({}, "two"), [0]); assert.deepStrictEqual(buzzes({ holdTarget: "WeChat" }, "hold"), [0]); assert.deepStrictEqual(buzzes({ vibrate: false }), []);
for (const single of ["Nothing", "App", "Shortcut", "Silent mode"]) assert.deepStrictEqual(buzzes({ single }), [], single);
for (const [strength, styles] of [["Light", [0]], ["Medium", [1]], ["Strong", [2]], ["Very strong", [2, 2, 2, 2]], ["?", [2]]]) { r = run({ strength }); r.tap(); assert.deepStrictEqual(r.go(5), ["light"]); assert.deepStrictEqual(r.styles, styles, strength); }
r = run(); r.set("strength", "Light"); r.go(1); r.set("timeout", 0.5); r.go(2); assert.deepStrictEqual(r.styles, [0]); r.set("vibrate", false); r.set("strength", "Medium"); r.go(3); assert.deepStrictEqual(r.styles, [0]); assert.deepStrictEqual(r.did, []);      // a new strength is felt at once
r = run({ noEngine: true }); r.tap(); assert.deepStrictEqual(r.go(5), ["light"]);                                                                  // it does not stand in the way of the action
// the flashlight in the Dynamic Island
const LEVEL = "SBFlashlightActivityManager flashlightLevelDidChange:", BLURS = ["SBSystemApertureContainerView setBlurRadius:", "UIView setSauiBlurRadius:"], all = (r, n) => BLURS.map(b => r.hook(b, n)[0]);
r = run(); r.set("level", 4); assert.deepStrictEqual(r.hook(LEVEL, null), ["as it was"]); assert.deepStrictEqual(all(r, 20), ["as it was", "as it was"]);
r = run({ torch: "None" }); r.set("level", 4); assert.deepStrictEqual(r.hook(LEVEL, null), []); r.set("level", 0); assert.deepStrictEqual(r.hook(LEVEL, null), ["as it was"]);
r = run({ torch: "Without blur" }); assert.deepStrictEqual(all(r, 20), ["as it was", "as it was"]); r.set("level", 4); assert.deepStrictEqual(r.hook(LEVEL, null), ["as it was"]); assert.deepStrictEqual(all(r, 20), [0, 0]); assert.deepStrictEqual(all(r, 0), ["as it was", "as it was"]);
clock += 9000; assert.deepStrictEqual(all(r, 20), [0, 0]); r.set("level", 0); r.hook(LEVEL, null); assert.deepStrictEqual(all(r, 20), [0, 0]); clock += 3000; assert.deepStrictEqual(all(r, 20), ["as it was", "as it was"]);      // other activities keep their blur
// the blur around the island: its backdrop rests while the light is on, and is back afterwards
const halo = () => { const l = { on: true, isKindOfClass_: c => c === "backdrop", sublayers: () => null, setEnabled_: x => { l.on = x; } }, top = { isKindOfClass_: () => false, sublayers: () => [l] }; return { l, hash: () => 7, class: () => "Blur", layer: () => top }; };
for (const way of ["light off", "switched off", "setting"]) {
  const v = halo(); r = run({ torch: "Without blur" }); assert.strictEqual(r.around(v), v); assert(v.l.on); r.set("level", 4); r.hook(LEVEL, null); assert.strictEqual(r.around(v), v); assert(!v.l.on);
  if (way === "light off") { r.set("level", 0); r.hook(LEVEL, null); r.around(v); assert(!v.l.on); clock += 2500; r.go(99); } else if (way === "switched off") r.sw(false); else r.set("torch", "As in iOS");
  assert(v.l.on, way);
}
{ const v = halo(); r = run(); r.set("level", 4); r.hook(LEVEL, null); r.around(v); assert(v.l.on); }
// the languages: every text the settings show is there, in each of them
const languages = JSON.parse(fs.readFileSync(path.join(dir, "languages.json"), "utf8")), texts = new Set(["Language", "Author", pkg.description]);
for (const row of pkg.prefs) { if (row.kind === "link" || row.older) continue; texts.add(row.title); for (const o of row.options || []) if (o !== "ClipLog") texts.add(o); }
assert.strictEqual(languages.length, 8); for (const l of languages) { assert.deepStrictEqual([...texts].filter(t => !l.strings[t]), [], l.name); assert.deepStrictEqual(Object.keys(l.strings).filter(t => !texts.has(t)), [], l.name); }
console.log("DuoActionButton: tests passed");
