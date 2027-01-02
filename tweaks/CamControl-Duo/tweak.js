// CamControl-Duo - Camera Control of the iPhone Duo: a light press and a slide set the brightness of the display; one press, two presses
// and a long press do what the settings say. A script for jinsb: it lives in SpringBoard.
//
// How the button comes in (SpringBoard and UIKit of 27.2.1): each change of it is an event of its own kind, which UIKit turns into a
// _UIDynamicButton (-[_UIDynamicButtonEvent _setHIDEvent:]): touched or not, where, how hard, and a stage. The stages are those of
// the practice button in Settings > Camera Control (-[AXUICameraButtonPracticeCell _updatePackageState:]): up to 1 a touch, 2 and 3 a light
// press, as light as "Light-Press Force" there says, and 4 the full press, the only one iOS opens the camera for. The button feels a finger only while somebody asks for it: SBCaptureHardwareButton has a message
// for that. An app that uses the button itself (Camera) gets its events directly; SpringBoard and this tweak then hear nothing. The same goes for that page of Settings.
const LIGHT = 2, FULL = 4, app = () => cls("UIApplication").sharedApplication(), safe = (what, fn) => { try { return fn(); } catch (e) { log(what + ": " + e); } };
const items = x => { if (!x) return []; if (Array.isArray(x)) return x; const a = []; for (let i = 0, n = Number(x.count()); i < n; i++) a.push(x.objectAtIndex_(i)); return a; };
const buttonsOf = event => { const all = event._allDynamicButtons(); return all ? Array.isArray(all) ? all : items(all.allObjects()) : []; };
const clamp = n => Math.min(1, Math.max(0, n)), round = n => Math.round(Number(n) * 1000) / 1000;

// ---- who has the button ----
// SpringBoard keeps two lists of the scenes in front that want it: the ones that take pictures, and the ones that want every event of it
// (-[SBCaptureHardwareButton _processZStackParticipantSettings:]). With one there, as Camera with its zoom of .5x, 1x and 2x, the button is
// all theirs: no brightness, no actions, and this tweak does not ask for the feeling of it either.
const any = x => { if (!x) return false; try { return Number(Array.isArray(x) ? x.length : x.count()) > 0; } catch (e) { return false; } };
const cameraOpen = () => { try { const a = cls("SBApplicationController").sharedInstance().applicationWithBundleIdentifier_("com.apple.camera"), s = a && a.processState(); return !!s && !!s.isForeground(); } catch (e) { return false; } };
const wanted = button => ["_foregroundCaptureSceneTargets", "_buttonEventRequestingScenes"].find(k => { try { return any(button.valueForKey_(k)); } catch (e) { return false; } }) || (cameraOpen() ? "Camera" : undefined);
let taken = null;                                // by whom
function whose() { const now = wanted(app().captureHardwareButton()) || null; if (now !== taken) { taken = now; log(now ? "the button is a camera's now (" + now + "): no brightness" : "the button is ours again"); } return now; }

// ---- the button feels a finger while the display is on ----
let asked = null;
// What iOS tells every process about the whole phone: 1, 0, or null when it cannot be read. (The iPhone Duo has two displays, and the objects
// of SpringBoard "for the main display" know the outer one alone: after a respring that one stays locked while the phone is used open.)
const tokens = {};
function told_(name) {
  try {
    const T = __jinsb.tools, room = C_("calloc", 2n, 8n); try {
      if (tokens[name] === undefined) {
        tokens[name] = null; for (let i = 0; i < 3 && !tokens[name]; i++) { if (C_("notify_register_check", T.mem(name), room) & 0xffffffffn) return null;       // (a token of 0 cannot be passed on: another one)
          const t = String(T.wrap(T.nativeAt(T.mo(T.CLASS("NSData"), "dataWithBytes:length:", room, 3n).p)).base64EncodedStringWithOptions_(0)), n = [...t].map(c => "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/".indexOf(c)), v = n[0] << 18 | n[1] << 12 | n[2] << 6 | n[3]; tokens[name] = v >> 16 | v & 0xff00 | (v & 255) << 16; }
      }
      if (!tokens[name]) return null; C_("memset", room, 0n, 16n); if (C_("notify_get_state", BigInt(tokens[name]), room) & 0xffffffffn) return null; return C_("memcmp", room, room + 8n, 8n) & 0xffffffffn ? 1 : 0;
    } finally { C_("free", room); }
  } catch (e) { return null; }
}
const C_ = (...a) => __jinsb.tools.C(...a), LOCK = "com.apple.springboard.lockstate", LIT = "com.apple.iokit.hid.displayStatus";
// On is: one of the displays is lit, or the phone is not locked. The word of the lock counts only once it has said "locked": where it is not kept it is always 0.
let lockSeen = false, evidence = "";
function displayOn() {
  const ask = fn => { try { return fn() ? 1 : 0; } catch (e) { return null; } }, outer = ask(() => cls("SBBacklightController").sharedInstanceForMainDisplay().screenIsOn()), locked = ask(() => cls("SBLockScreenManager").sharedInstanceForMainDisplay().isUILocked()), lit = told_(LIT), lock = told_(LOCK); if (lock === 1) lockSeen = true;
  const front = lit === null ? ask(() => app()._accessibilityFrontMostApplication()) : null, on = outer === 1 || locked === 0 || lit === 1 || lock === 0 && lockSeen || front === 1 || outer === null && locked === null && lit === null;
  evidence = "outer display lit " + outer + ", outer locked " + locked + ", any lit " + lit + ", phone locked " + lock + (front === null ? "" : ", app in front " + front); return on;
}
function feel(on) {
  if (on === !!asked) return;
  if (!on) { const a = asked; asked = null; a.invalidate(); log("the button rests" + (taken || pref("slide") === false ? "" : " (" + evidence + ")")); return; }
  const button = app().captureHardwareButton(); if (!button) throw new Error("no Camera Control on this device"); asked = button.requestActiveScanningModeForReason_("CamControl-Duo"); log("the button feels: " + !!asked);
}

// ---- the brightness ----
// (UIScreen's setBrightness: is for apps: it asks SpringBoard, and does nothing in SpringBoard itself. This is what the keys of a keyboard use.)
const DISPLAY = 1;                               // the route: 1 is the display, 2 the keyboard
const control = () => { const c = app().brightnessControl(), d = c && c._controllerForRoute_(DISPLAY); if (!d) throw new Error("no brightness control"); return d; };
let engine = null; const tap = () => { if (pref("vibrate") === false) return; safe("vibration", () => { if (!engine) engine = cls("UIImpactFeedbackGenerator").alloc().initWithStyle_(0); engine.impactOccurred(); }); };

// ---- a finger on the button ----
// Every stage has a _UIDynamicButton of its own, and an event brings all of them: the one the finger is in (phase 0 began, 1 changed), and
// those it went through on the way (phase 2), which stay where they were. Only the first counts. Phase 3 is the end of a stage: back to the
// stage below, or, without a touch, the finger is gone. The position runs along the button, from about -0.5 to 0.5; the other one is no number.
// now: { from: the position it is measured from, level: the brightness there, set: as it is, light: pressed lightly, since: sliding since, ... }
let now = null, slipAt = 0, heard = 0;
const START = 0.06, TRAVEL = 1.6, FAR = 0.15;    // less is a finger that lies there; 0.6 of the button is the whole range; a real slide goes this far
// How hard it has to be pressed: as iOS has it for a light press (the stage), or a force of the user's own, in parts of the force that
// presses the button in full (about 0.26 in a log of the phone; a light press is from 0.07). To go on, a little less is enough.
const PRESSED = 0.26, TOUCH = "A touch", OWN = "My own force", needed = () => Math.min(90, Math.max(10, Number(pref("force")) || 40)) / 100 * PRESSED;
const enough = (stage, force, part = 1) => { const how = pref("start"); return how === TOUCH || (how === OWN ? force >= needed() * part : stage >= LIGHT); };
const set = (n, level) => { n.set = level; n.control.setBrightnessLevel_animated_(level, false); };
// A full press is a slip of the finger only in the middle of a real slide: far, for a while, and still moving. Any other full press counts.
const slipping = n => !!n.since && n.far > FAR && Date.now() - n.since > 400 && Date.now() - n.movedAt < 150;
function stop(n) { if (!n.since) return; const c = n.control; n.since = 0; c.noteValueUpdatesDidEnd(); }
function gone() { const n = now; if (!n) return; now = null; const slid = !!n.since; stop(n); if (pref("measure") !== false) log("finger gone: " + n.events + " events, from " + round(n.low) + " to " + round(n.high) + ", force up to " + round(n.most) + " (" + Math.round(n.most / PRESSED * 100) + " %)" + (slid ? ", brightness " + round(n.begin) + " -> " + round(n.set) + ", is " + round(n.control.brightnessLevel()) : ", no slide")); }
function told(all) {
  let b = null, stage = -1, left = false;
  for (const x of all) { const phase = Number(x._phase()); if (phase > 2) { if (!x._isTouching()) left = true; } else if (phase < 2) { const s = Number(x._stage()); if (s > stage) { b = x; stage = s; } } }
  if (!b) { if (left) gone(); return; }
  if (taken) return;
  const p = b._position(), at = Number.isFinite(p[1]) ? p[1] : p[0], force = Number(b._normalizedForce()); if (!Number.isFinite(at)) return;
  if (!heard++) log("first event: button " + b._physicalButton() + ", source " + b._physicalButtonSource());
  if (now && stage < LIGHT && Number(b._phase()) === 0) gone();       // a new touch, and the end of the last one was not heard
  if (!now) now = { from: null, level: 0, set: 0, begin: 0, light: false, felt: false, since: 0, start: 0, far: 0, mark: 0, movedAt: 0, full: false, done: false, stage: -1, low: at, high: at, most: 0, events: 0, control: null };
  const n = now; n.events++; n.most = Math.max(n.most, force); n.low = Math.min(n.low, at); n.high = Math.max(n.high, at);
  if (stage !== n.stage) { n.stage = stage; if (pref("measure") !== false) log("stage " + stage + " at " + round(at) + ", force " + round(force)); }
  if (stage >= FULL) {                            // pressed in full: the slide before it was the shaking of the press, or the press is a slip
    if (!n.full) { n.full = true; if (slipping(n)) slipAt = Date.now(); else { if (n.since && n.far <= FAR) set(n, n.begin); stop(n); n.done = true; } }
    n.from = null; return;
  }
  n.full = false; if (n.done) return;              // nothing more with this touch: the finger comes up from the press
  if (pref("slide") === false) return;
  if (n.light && pref("keep") === true && !enough(stage, force, 0.7)) { n.light = n.felt = false; n.from = null; }      // pressed too lightly to go on: the brightness waits for the next press
  if (!n.light && enough(stage, force)) { n.light = true; n.from = null; if (pref("start") !== TOUCH) { n.felt = true; tap(); } }
  if (!n.light) return; if (n.from === null) { n.from = at; n.level = n.set; return; }
  if (!n.since) {
    if (Math.abs(at - n.from) < START) return;
    n.control = control(); n.begin = n.level = n.set = clamp(Number(n.control.brightnessLevel())); n.from = n.start = n.mark = at; n.since = n.movedAt = Date.now(); n.control.noteValueUpdatesWillBegin(); if (!n.felt) tap(); return;
  }
  n.far = Math.max(n.far, Math.abs(at - n.start)); if (Math.abs(at - n.mark) > 0.02) { n.mark = at; n.movedAt = Date.now(); }
  // (the position is taken to grow downwards, as everywhere in UIKit: up is brighter)
  const way = pref("reverse") ? 1 : -1, raw = clamp(n.level + way * (at - n.from) * TRAVEL * (Number(pref("speed")) || 1)), end = raw === 0 || raw === 1;
  if (end) { n.level = raw; n.from = at; }         // measured anew from the end: turning back counts at once
  // In steps: 33 % goes to 40 and 50 with steps of 10. A step is taken a little late, so that a still finger does not go back and forth.
  const step = Math.min(50, Math.max(1, Math.round(Number(pref("step")) || 1))) / 100; if (!end && Math.abs(raw - n.set) < step * 0.6) return;
  const want = end ? raw : clamp(Math.round(raw / step) * step); if (Math.abs(want - n.set) < 0.001) return; if (want === 0 || want === 1 || step >= 0.05) tap();
  set(n, want);
}
if (!hook("_UIDynamicButtonEvent", "_setHIDEvent:", (self, orig) => { orig(); safe("button", () => told(buttonsOf(self))); })) throw new Error("not on this version of iOS: no events of the button");

// ---- what a press can do (as in ActionButton-Duo) ----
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
  "Silent mode": () => { const r = app().ringerControl(); r.setRingerMuted_withFeedback_reason_clientType_(!r._accessibilityIsRingerMuted(), true, "CamControl-Duo", 0); },
  "Screenshot": () => app().takeScreenshot(),
  "Lock": () => app()._simulateLockButtonPress(),
  "ClipLog": () => post("com.34306.cliplog.toggle"),                  // (the tweak ClipLog of jinsb has to be on)
  "Translate screen": () => post("com.beinglida.translate.toggle"),   // (the tweak Translate-Duo has to be on)
  "App": what => { const id = what && bundleID(what); if (id) openApp(id); },
  "Shortcut": what => { if (what) openURL("shortcuts://run-shortcut?name=" + encodeURIComponent(what)); },
};
// A short tap of the Taptic Engine, as a button gives one. iOS gives its own with silent mode: not two of them.
// [style of UIImpactFeedbackGenerator, how many]: heavy is the strongest single one there is, so more than that is several in a row.
const STRENGTH = { "Light": [0, 1], "Medium": [1, 1], "Strong": [2, 1], "Very strong": [2, 4] }, engines = {};
const strength = () => { const s = String(pref("strength")); return STRENGTH[s] ? s : "Strong"; }, vibrates = () => { const on = pref("vibrateAction"); return on !== false && on !== 0; };
function buzz() {
  const [style, times] = STRENGTH[strength()], one = () => safe("vibration", () => { if (!engines[style]) engines[style] = cls("UIImpactFeedbackGenerator").alloc().initWithStyle_(style); engines[style].impactOccurred(); });
  one(); for (let n = 1; n < times; n++) after(n * 0.05, one);
}
let felt = strength() + vibrates();
onPrefs(() => { const now = strength() + vibrates(); if (now === felt) return; felt = now; if (vibrates()) after(0, buzz); });        // a new choice can be felt at once
const IOS = "As in iOS", target = how => String(pref(how + "Target") || "").trim(), choice = how => String(pref(how) || (how === "double" ? "Nothing" : IOS));
function run(how) {                              // "single", "double" or "hold"
  const action = choice(how), what = target(how); log(how + ": " + action); if (!ACTIONS[action]) return;
  if ((what || (action !== "App" && action !== "Shortcut")) && vibrates() && action !== "Silent mode") buzz();
  safe(action, () => ACTIONS[action](what));
}

// ---- one press, two presses, a long press ----
// iOS hears of a full press with these two messages, down and up (the recognizer of SBCaptureHardwareButton). While everything is left as
// in iOS they are passed on as they come. Otherwise they are kept until it is clear what the press is, and one that is for iOS is then sent
// to it with its own times. A camera app in front (or the page of Settings) gets every press: there the button is the shutter.
const B = "SBCaptureHardwareButton", DOWN = "_handleButtonDownAtTimestamp:isAccessibilityEvent:", UP = "_handleButtonUpAtTimestamp:forDownTimestamp:isAccessibilityEvent:";
let press = null, waiting = null, passing = false, own = false;      // the press that is down; the one that may become two; iOS has this press; our own message to iOS
const asInIOS = () => choice("single") === IOS && choice("double") === "Nothing" && choice("hold") === IOS;
const seconds = (key, usual, least, most) => { const n = Number(pref(key)); return n >= least && n <= most ? n : usual; };
function give(what, ...times) { own = true; try { const b = app().captureHardwareButton(); if (what === DOWN) b._handleButtonDownAtTimestamp_isAccessibilityEvent_(times[0], false); else b._handleButtonUpAtTimestamp_forDownTimestamp_isAccessibilityEvent_(times[0], times[1], false); } finally { own = false; } }
function single(p) { if (choice("single") === IOS) { log("one press: for iOS"); safe("press", () => { give(DOWN, p.down); give(UP, p.up, p.down); }); } else run("single"); }
function pressed(self, time) {
  if (waiting) { waiting = null; press = { used: true }; after(0, () => run("double")); return; }
  const p = press = { down: time, up: 0, used: false, ios: false };
  after(seconds("holdTime", 0.5, 0.3, 1.5), () => {
    if (press !== p || p.used) return; p.used = true;
    if (choice("hold") === IOS) { p.ios = true; log("long press: for iOS"); safe("press", () => give(DOWN, p.down)); } else run("hold");
  });
}
function released(time) {
  const p = press; press = null; if (!p || p.used) return;
  p.up = time; if (choice("double") === "Nothing") { after(0, () => single(p)); return; }
  waiting = p; after(seconds("timeout", 0.3, 0.15, 1), () => { if (waiting === p) { waiting = null; single(p); } });
}
let kept = false;
const downs = hook(B, DOWN, (self, orig, time, byAccessibility) => {
  if (own) return orig(); kept = Date.now() - slipAt < 300; if (kept) { log("a full press in the middle of a slide: left out"); return; }
  const why = byAccessibility ? "accessibility" : asInIOS() ? "all as in iOS" : !displayOn() ? "the display is off (" + evidence + ")" : wanted(self); passing = !!why; log("pressed" + (why ? ", passed on to iOS: " + why : "")); if (passing) { waiting = null; press = null; orig(); } else pressed(self, time);
});
const ups = downs && hook(B, UP, (self, orig, time, down) => { if (own) return orig(); if (kept) { kept = false; return; } if (passing) { passing = false; orig(); } else if (press && !press.ios) released(time); else { press = null; orig(); } });
if (!downs || !ups) log("not on this version of iOS: a press stays as it is");
hook(B, "cancelHardwareButtonPress", (self, orig) => { const ours = press && !press.ios; press = null; passing = kept = false; if (!ours) orig(); });

{
// ---- what iOS shows while the flashlight is on ---- (as in ActionButton-Duo; with both tweaks, each leaves out what its own setting says)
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
onSwitch(on => { if (!on) safe("blur around", () => settle(true)); });
}

let on = true; const look = () => safe("feel", () => { if (on && whose()) gone(); feel(on && !taken && pref("slide") !== false && displayOn()); }); look(); every(1, look);
let soon = false; if (!hook(B, "_processZStackParticipantSettings:", (self, orig) => { orig(); if (!soon) { soon = true; after(0, () => { soon = false; look(); }); } })) log("no word of what is in front: looked at every second");
onSwitch(x => { on = x; safe("end", gone); now = press = waiting = null; passing = kept = false; look(); });
onPrefs(look);
