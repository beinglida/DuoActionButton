// CamControl-Duo - slide along Camera Control to set the brightness of the display. A script for jinsb: it lives in SpringBoard.
// This is a first version for trying: it also writes what the button reports to the log.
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

// ---- the button feels a finger while the display is on ----
let asked = null;
// (the iPhone Duo has two displays, and this asks for the main one: so it counts as off only when the phone is locked too)
const displayOn = () => { try { return !!cls("SBBacklightController").sharedInstanceForMainDisplay().screenIsOn() || !cls("SBLockScreenManager").sharedInstanceForMainDisplay().isUILocked(); } catch (e) { return true; } };
function feel(on) {
  if (on === !!asked) return;
  if (!on) { const a = asked; asked = null; a.invalidate(); log("the button rests"); return; }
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
let now = null, slidAt = 0, heard = 0;
const START = 0.06, TRAVEL = 1.6, SLIP = 250;    // less is a finger that lies there; 0.6 of the button is the whole range; ms: a shorter slide before a full press is only the press
const set = (n, level) => { n.set = level; n.control.setBrightnessLevel_animated_(level, false); };
const slipped = () => now && now.since && Date.now() - now.since > SLIP || Date.now() - slidAt < SLIP;
function stop(n) { if (!n.since) return; if (Date.now() - n.since > SLIP) slidAt = Date.now(); const c = n.control; n.since = 0; c.noteValueUpdatesDidEnd(); }
function gone() { const n = now; if (!n) return; now = null; const slid = !!n.since; stop(n); if (pref("measure") !== false) log("finger gone: " + n.events + " events, from " + round(n.low) + " to " + round(n.high) + ", force up to " + round(n.most) + (slid ? ", brightness " + round(n.begin) + " -> " + round(n.set) + ", is " + round(n.control.brightnessLevel()) : ", no slide")); }
function told(all) {
  let b = null, stage = -1, left = false;
  for (const x of all) { const phase = Number(x._phase()); if (phase > 2) { if (!x._isTouching()) left = true; } else if (phase < 2) { const s = Number(x._stage()); if (s > stage) { b = x; stage = s; } } }
  if (!b) { if (left) gone(); return; }
  const p = b._position(), at = Number.isFinite(p[1]) ? p[1] : p[0], force = Number(b._normalizedForce()); if (!Number.isFinite(at)) return;
  if (!heard++) log("first event: button " + b._physicalButton() + ", source " + b._physicalButtonSource());
  if (now && stage < LIGHT && Number(b._phase()) === 0) gone();       // a new touch, and the end of the last one was not heard
  if (!now) now = { from: null, level: 0, set: 0, begin: 0, light: false, felt: false, since: 0, stage: -1, low: at, high: at, most: 0, events: 0, control: null };
  const n = now; n.events++; n.most = Math.max(n.most, force); n.low = Math.min(n.low, at); n.high = Math.max(n.high, at);
  if (stage !== n.stage) { n.stage = stage; if (pref("measure") !== false) log("stage " + stage + " at " + round(at) + ", force " + round(force)); }
  if (stage >= FULL) { if (n.since && !slipped()) { set(n, n.begin); stop(n); } if (!n.since) n.light = false; n.from = null; return; }    // pressed in full: that is for iOS
  if (!n.light && (pref("start") === "A touch" || stage >= LIGHT)) { n.light = true; n.from = null; if (stage >= LIGHT) { n.felt = true; tap(); } }
  if (!n.light) return; if (n.from === null) { n.from = at; n.level = n.set; return; }
  if (!n.since) {
    if (Math.abs(at - n.from) < START) return;
    n.control = control(); n.begin = n.level = n.set = clamp(Number(n.control.brightnessLevel())); n.from = at; n.since = Date.now(); n.control.noteValueUpdatesWillBegin(); if (!n.felt) tap(); return;
  }
  // (the position is taken to grow downwards, as everywhere in UIKit: up is brighter)
  const way = pref("reverse") ? 1 : -1, want = clamp(n.level + way * (at - n.from) * TRAVEL * (Number(pref("speed")) || 1)), end = want === 0 || want === 1;
  if (end) { n.level = want; n.from = at; }       // measured anew from the end: turning back counts at once
  if (want === n.set || !end && Math.abs(want - n.set) < 0.004) return; if (end) tap();
  set(n, want);
}
if (!hook("_UIDynamicButtonEvent", "_setHIDEvent:", (self, orig) => { orig(); safe("button", () => told(buttonsOf(self))); })) throw new Error("not on this version of iOS: no events of the button");

// A full press at the end of a slide is a slip of the finger: no camera for it. Its release is kept back with it.
const B = "SBCaptureHardwareButton"; let kept = false;
if (!hook(B, "_handleButtonDownAtTimestamp:isAccessibilityEvent:", (self, orig) => { kept = !!slipped(); if (kept) log("a full press while sliding: left out"); else orig(); })) log("no press");
if (!hook(B, "_handleButtonUpAtTimestamp:forDownTimestamp:isAccessibilityEvent:", (self, orig) => { if (!kept) orig(); kept = false; })) log("no release");

let on = true; const look = () => safe("feel", () => feel(on && displayOn())); look(); every(2, look);
onSwitch(x => { on = x; safe("end", gone); now = null; look(); });
