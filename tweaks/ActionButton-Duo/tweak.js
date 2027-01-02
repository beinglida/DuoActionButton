// ActionButton-Duo (DuoActionButton until 1.4, and still so for jinsb: its settings are kept under that name) - the status icons of the
// iPhone Duo (Wi-Fi, clock, battery) as a second Action button. One tap, two taps and a long press do what the settings say, a slide
// sideways sets the brightness. A script for jinsb: it lives in SpringBoard.
const app = () => cls("UIApplication").sharedApplication();
const items = x => { if (!x) return []; if (Array.isArray(x)) return x; const a = []; for (let i = 0, n = Number(x.count()); i < n; i++) a.push(x.objectAtIndex_(i)); return a; };
const safe = (what, fn) => { try { return fn(); } catch (e) { log(what + ": " + e); } };
// An app is given by its bundle identifier, by its name, or by a part of either. An exact match counts more than a part, a name
// more than an identifier, and of several the one with the shortest name.
const found = {};
function bundleID(what) {
  if (found[what]) return found[what]; const all = cls("SBApplicationController").sharedInstance();
  if (all.applicationWithBundleIdentifier_(what)) return found[what] = what;
  const ask = what.toLowerCase(); let best = null, rank = Infinity;
  for (const a of items(all.allApplications())) {
    if (a.hasHiddenTag()) continue; const id = String(a.bundleIdentifier() || ""), name = String(a.displayName() || "").trim(), n = name.toLowerCase(), i = id.toLowerCase();
    const r = (n === ask ? 0 : i === ask ? 1 : n.startsWith(ask) ? 2 : n.includes(ask) ? 3 : i.includes(ask) ? 4 : Infinity) * 1000 + name.length; if (r < rank) { rank = r; best = id; }
  }
  if (!best) { log("no app " + what); return null; } log(what + " is " + best); return found[what] = best;
}
// Opens an app on the display in use. -launchApplicationWithIdentifier:suspended: names no display, and the iPhone Duo has two; the way
// accessibility opens an app asks for the scene of the display in use first (SpringBoard of 27.2.1).
function openApp(id) {
  const a = cls("SBApplicationController").sharedInstance().applicationWithBundleIdentifier_(id); if (!a) { log("no app " + id); return; } let way = "the display in use";
  try { cls("SBMainWorkspace").sharedInstance()._activateApplicationFromAccessibility_(a); }
  catch (e) { log("open: " + e); way = "the older way"; app().launchApplicationWithIdentifier_suspended_(id, false); }
  after(1.5, () => safe("open", () => { const s = a.processState(); log(id + " (" + way + "): " + (!s ? "not running" : s.isForeground() ? "in front" : "running, not in front")); }));
}
// The scanner of WeChat, by the address that WeChatScan of Netskao opens too. A link names no display and does not always bring the app to
// the front: then the app is opened on the display in use as well.
const WECHAT = "com.tencent.xin", openURL = url => app().openURL_options_completionHandler_(cls("NSURL").URLWithString_(url), {}, null);
function scan() {
  const a = cls("SBApplicationController").sharedInstance().applicationWithBundleIdentifier_(WECHAT); if (!a) { log("WeChat is not installed"); return; }
  openURL("weixin://scanqrcode");
  after(1.5, () => safe("scan", () => { const s = a.processState(), front = !!s && !!s.isForeground(); log("WeChat scan: " + (front ? "in front" : "not in front, opened as an app")); if (!front) openApp(WECHAT); }));
}
const ACTIONS = {
  "WeChat Scan": scan,
  "Flashlight": () => { const c = cls("SBUIFlashlightController").sharedInstance(); c.setLevel_(c.level() ? 0 : 4); },
  "Camera": () => openApp("com.apple.camera"),
  "Silent mode": () => { const r = app().ringerControl(); r.setRingerMuted_withFeedback_reason_clientType_(!r._accessibilityIsRingerMuted(), true, "DuoActionButton", 0); },
  "Screenshot": () => app().takeScreenshot(),
  "Lock": () => app()._simulateLockButtonPress(),
  "ClipLog": () => post("com.34306.cliplog.toggle"),                  // (the tweak ClipLog of jinsb has to be on)
  "Translate screen": () => post("com.beinglida.translate.toggle"),   // (the tweak Translate-Duo has to be on)
  "App": what => { const id = what && bundleID(what); if (id) openApp(id); },
  "Shortcut": what => { if (what) openURL("shortcuts://run-shortcut?name=" + encodeURIComponent(what)); },
};
const IOS = "As in iOS"; let centre = null, own = false;      // what opens Control Centre, and our own message to it
let taps = 0, turn = 0;                          // taps so far; every tap makes the earlier waits void

// A short tap of the Taptic Engine, as a button gives one. iOS gives its own with silent mode: not two of them.
// [style of UIImpactFeedbackGenerator, how many]: heavy is the strongest single one there is, so more than that is several in a row.
const STRENGTH = { "Light": [0, 1], "Medium": [1, 1], "Strong": [2, 1], "Very strong": [2, 4] }, engines = {};
const strength = () => { const s = String(pref("strength")); return STRENGTH[s] ? s : "Strong"; }, vibrates = () => { const on = pref("vibrate"); return on !== false && on !== 0; };
function buzz() {
  const [style, times] = STRENGTH[strength()], one = () => safe("vibration", () => { if (!engines[style]) engines[style] = cls("UIImpactFeedbackGenerator").alloc().initWithStyle_(style); engines[style].impactOccurred(); });
  one(); for (let n = 1; n < times; n++) after(n * 0.05, one);
}
let felt = strength() + vibrates();
onPrefs(() => { const now = strength() + vibrates(); if (now === felt) return; felt = now; if (vibrates()) after(0, buzz); });        // a new choice can be felt at once
const target = how => String(pref(how + "Target") || "").trim();
function fire(how) {                             // "single", "double" or "hold"
  taps = 0; turn++; const action = String(pref(how));
  log(how + ": " + action); if (how === "single" && action === IOS) { own = true; try { if (centre) centre.handleIndirectStatusBarAction(); } finally { own = false; } return; } if (!ACTIONS[action]) return; const what = target(how);
  if (what || (action !== "App" && action !== "Shortcut")) { if (vibrates() && action !== "Silent mode") buzz(); }
  ACTIONS[action](what);
}
function tapped() {
  const mine = ++turn;
  if (++taps >= 2) { fire("double"); return; }
  if (pref("double") === "Nothing") { fire("single"); return; }          // nothing to wait for
  const wait = Number(pref("timeout"));
  after(wait >= 0.15 && wait <= 1.5 ? wait : 0.3, () => { if (mine === turn) fire("single"); });
}

// iOS opens Control Centre with a tap. Its three gesture recognizers (an app, the layout of several, the window of the status
// bar) all end in this one message (SpringBoard of 27.2.1). The swipe from the corner has a way of its own and is left alone.
if (!hook("SBControlCenterCoordinator", "handleIndirectStatusBarAction", (self, orig) => {
  if (own || self.isPresented() || pref("single") === IOS && pref("double") === "Nothing") return orig(); centre = self;
  after(0, tapped); return true;                 // (not while SpringBoard waits in this call)
})) log("not on this version of iOS: a tap stays as it is");

// In an app iOS may look for a double tap itself. Its recognizer then takes both taps, and the hook above hears of neither.
hook("SBDeviceApplicationSceneViewController", "_statusBarDoubleTapTop:", () => { after(0, () => fire("double")); });

// ---- a long press ----
// iOS has its tap on the status bar itself (STUIStatusBar; SpringBoard of 27.2.1), on the home screen and over an app alike: ours is on
// the same view, so it is there wherever the tap is. The card an app lies in and the windows of the home screen have one too, which says
// no everywhere but on the status icons. (MilkyWay has one on the cards, for the app switcher. Ours is a little quicker, and UIKit lets
// only one begin.)
const CARD = "SBFluidSwitcherItemContainer", ICONS = "STUIStatusBarForegroundView", HOME = "SBRootFolderView", BAR = "STUIStatusBar", NAME = "DuoActionButton.hold", SLIDE = "DuoActionButton.slide", ROOM = 6;
let holder = null, heldAt = 0;
function holdWanted() { const action = pref("hold"); return !!ACTIONS[action] && (action !== "App" && action !== "Shortcut" || target("hold") !== ""); }       // without an app the press is left to others
const holdTime = () => { const n = Number(pref("holdTime")); return n >= 0.3 && n <= 1.5 ? n : 0.4; };
const onScreen = v => { const w = v.window(), r = v.convertRect_toView_(v.bounds(), w), at = w.convertPoint_toWindow_([r[0], r[1]], null); return [at[0], at[1], r[2], r[3]]; };
const fullSize = (v, r) => { const b = v.bounds(), a = b[2] * b[3]; return a > 0 && Math.abs(r[2] * r[3] / a - 1) < 0.03; };       // (a card in the app switcher is smaller)
function overIcons(g, moved = 0) {             // moved: how far the finger has come already
  const on = g.view(), w = on && on.window(); if (!w || !fullSize(on, onScreen(on))) return false; if (String(on.class()) === BAR) return true;      // (it takes touches on its icons alone)
  const p = w.convertPoint_toWindow_(g.locationInView_(w), null).map((x, i) => i ? x : x - moved), scene = w.windowScene();
  const inside = (r, room) => p[0] >= r[0] - room && p[0] <= r[0] + r[2] + room && p[1] >= r[1] - room && p[1] <= r[1] + r[3] + room;
  const shown = v => { const u = v.window(); return u && !u.isHidden() && !v.isHidden() && v.alpha() >= 0.01 && u.windowScene() === scene; };       // (the iPhone Duo has a scene for each display)
  if (!views(ICONS).some(v => { if (!shown(v)) return false; const r = onScreen(v); return fullSize(v, r) && inside(r, ROOM); })) return false;
  return !views(CARD).some(c => { if (c.window() !== w || !shown(c)) return false; const r = onScreen(c); return !fullSize(c, r) && inside(r, 0); });       // a card of the app switcher lies there
}
function barOf(v) {                              // the status bar an icon is in; null for the one of Control Centre
  let bar = null; for (let n = 0; v && n < 16; n++, v = v.superview()) { const c = String(v.class()); if (!bar && c === BAR) bar = v; if (c.startsWith("CCUI")) return null; } return bar;
}
const onIcon = v => !!v && String(v.class()).startsWith("STUIStatusBarImageView");
function detach(v) { for (const g of items(v.gestureRecognizers())) if (g.name() === NAME || g.name() === SLIDE) v.removeGestureRecognizer_(g); }
function attach(v) {                             // v: a card or a window
  if (!holder || items(v.gestureRecognizers()).some(g => g.name() === NAME)) return;
  const g = cls("UILongPressGestureRecognizer").alloc().initWithTarget_action_(holder, "held:");
  g.setName_(NAME); g.setMinimumPressDuration_(holdTime()); g.setDelegate_(holder); v.addGestureRecognizer_(g);
  const s = cls("UIPanGestureRecognizer").alloc().initWithTarget_action_(holder, "slid:"); s.setName_(SLIDE); s.setMaximumNumberOfTouches_(1); s.setDelegate_(holder); v.addGestureRecognizer_(s);
}
function places(fn) {
  for (const c of views(CARD)) safe("card", () => fn(c));
  for (const v of views(ICONS)) safe("status bar", () => { const bar = barOf(v); if (bar) fn(bar); });
  for (const name of [HOME, ICONS]) for (const v of views(name)) safe("window", () => { const w = v.window(); if (w) fn(w); });
}
// ---- a slide sideways: the brightness ---- (as in CamControl-Duo. The glass does not tell how hard it is pressed: a slide to the side is what
// starts it. Down from there is Control Centre, as ever.)
const clamp = n => Math.min(1, Math.max(0, n)), SPAN = 220;      // points from dark to bright
const control = () => { const c = app().brightnessControl(), d = c && c._controllerForRoute_(1); if (!d) throw new Error("no brightness control"); return d; };      // (1 is the display, 2 a keyboard)
let soft = null, sliding = null; const tick = () => { const on = pref("vibrateSlide"); if (on === false || on === 0) return; safe("vibration", () => { if (!soft) soft = cls("UIImpactFeedbackGenerator").alloc().initWithStyle_(0); soft.impactOccurred(); }); };
const sideways = g => { const on = pref("slide"); if (on === false || on === 0) return false; const [x, y] = g.translationInView_(g.view()); return Math.abs(x) > Math.abs(y) * 1.5 && overIcons(g, x); };
function slideEnds() { const n = sliding; if (!n) return; sliding = null; n.control.noteValueUpdatesDidEnd(); log("brightness " + Math.round(n.begin * 100) + " -> " + Math.round(n.set * 100)); }
function slid(g) {
  const state = Number(g.state()); if (state === 1) { slideEnds(); const c = control(), level = clamp(Number(c.brightnessLevel())); sliding = { control: c, begin: level, level, set: level, from: g.translationInView_(g.view())[0] }; c.noteValueUpdatesWillBegin(); tick(); return; }
  const n = sliding; if (!n) return; if (state !== 2) { slideEnds(); return; }
  const x = g.translationInView_(g.view())[0], raw = clamp(n.level + (pref("reverse") ? -1 : 1) * (x - n.from) / SPAN * (Number(pref("speed")) || 1)), end = raw === 0 || raw === 1; if (end) { n.level = raw; n.from = x; }       // (from the end it is measured anew: turning back counts at once)
  const step = Math.min(50, Math.max(1, Math.round(Number(pref("step")) || 1))) / 100; if (!end && Math.abs(raw - n.set) < step * 0.6) return;
  const want = end ? raw : clamp(Math.round(raw / step) * step); if (Math.abs(want - n.set) < 0.001) return; if (want === 0 || want === 1 || step >= 0.05) tick(); n.set = want; n.control.setBrightnessLevel_animated_(want, false);
}

safe("long press", () => {
  holder = newClass("DuoActionButtonHold", "NSObject", {
    "held:": ["v24@0:8@16", (self, orig, g) => { if (g.state() !== 1 || Date.now() - heldAt < 300) return; heldAt = Date.now(); log("held on " + String(g.view().class())); after(0, () => fire("hold")); }],
    "gestureRecognizerShouldBegin:": ["B24@0:8@16", (self, orig, g) => safe("touch", () => g.name() === SLIDE ? sideways(g) : holdWanted() && overIcons(g)) === true],
    "slid:": ["v24@0:8@16", (self, orig, g) => { safe("slide", () => slid(g)); }],
    "gestureRecognizer:shouldRequireFailureOfGestureRecognizer:": ["B32@0:8@16@24", (self, orig, g, other) => safe("long press", () => g.name() !== SLIDE && other.isKindOfClass_(cls("UILongPressGestureRecognizer")) && onIcon(other.view())) === true],       // NetHUD's long press on the bell goes first
  }).alloc().init();
  hook(CARD, "didMoveToWindow", (self, orig) => { orig(); safe("card", () => { if (self.window()) attach(self); }); });
  for (const name of [HOME, ICONS]) hook(name, "didMoveToWindow", (self, orig) => { orig(); safe("window", () => { const w = self.window(); if (!w) return; if (name === ICONS) { const bar = barOf(self); if (bar) attach(bar); } attach(w); }); });
  let bars = 0; places(v => { detach(v); attach(v); if (String(v.class()) === BAR) bars++; }); log("long press: on " + bars + " status bar(s)");        // (one that an earlier run left has no target any more)
});

// ---- what iOS shows while the flashlight is on ----
// It is an activity of the Dynamic Island. SpringBoard (27.2.1) makes it when it hears of the new level; not told, it shows nothing. The
// blur comes from three places: the container of the island and the views in it, each with a radius of its own, and a layer under the
// island that blurs what lies around it while it is large (the variableBlurView of its controller).
let lit = false, litAt = 0;
const light = () => pref("torch"), noBlur = () => light() === "Without blur" && (lit || Date.now() - litAt < 2000);
safe("flashlight", () => { lit = cls("SBUIFlashlightController").sharedInstance().level() > 0; });
for (const sel of ["flashlightLevelDidChange:", "flashlightAvailabilityDidChange:"]) if (!hook("SBFlashlightActivityManager", sel, (self, orig) => {
  safe("flashlight", () => { const now = cls("SBUIFlashlightController").sharedInstance().level() > 0; if (now !== lit) { lit = now; litAt = Date.now(); told = false; after(2.1, () => safe("blur around", settle)); } for (const v of views(AROUND)) around(v); });
  if (light() === "None" && lit) return;          // (off is always passed on: what is there has to go)
  orig();
})) log("no " + sel);
let told = false;
const AROUND = "SBSystemApertureBackgroundBlurView", still = new Map();      // the views whose blur rests
const backdrops = (layer, depth = 0) => (layer.isKindOfClass_(cls("CABackdropLayer")) ? [layer] : []).concat(depth < 4 ? items(layer.sublayers()).flatMap(l => backdrops(l, depth + 1)) : []);
function around(v, off = noBlur()) {              // a backdrop layer that is not enabled shows nothing; iOS hides and moves the view as ever
  const id = String(v.hash()); if (still.has(id) === off) return; const layers = backdrops(v.layer()); for (const l of layers) l.setEnabled_(!off);
  if (off) still.set(id, v); else still.delete(id); log("blur around the island " + (off ? "off" : "on") + " (" + String(v.class()) + ", " + layers.length + " layer(s))");
}
function settle(all) { for (const v of [...still.values()]) if (all === true || !noBlur()) around(v, false); }
if (!hook("SBSystemApertureViewController", "variableBlurView", (self, orig) => { const v = orig(); if (v && (still.size || noBlur())) safe("blur around", () => around(v)); return v; })) log("no variableBlurView");
onPrefs(() => safe("blur around", settle));
for (const [name, sel] of [["SBSystemApertureContainerView", "setBlurRadius:"], ["UIView", "setSauiBlurRadius:"]]) if (!hook(name, sel, (self, orig, radius) => {
  if (!(radius > 0) || !noBlur()) return orig(); if (!told) { told = true; log("blur of " + radius + " left out (" + name + ")"); } orig(0);
})) log("no " + sel);

let heldFor = holdTime(); onPrefs(() => { const now = holdTime(); if (now === heldFor || !holder) return; heldFor = now; places(v => { for (const g of items(v.gestureRecognizers())) if (g.name() === NAME) g.setMinimumPressDuration_(now); }); });
onSwitch(on => { taps = 0; turn++; if (!on) safe("slide", slideEnds); if (!on) safe("blur around", () => settle(true)); if (holder) places(on ? attach : detach); });      // switched off, the hooks pass everything on: a tap opens Control Centre again
