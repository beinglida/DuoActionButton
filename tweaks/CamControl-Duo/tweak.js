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
function screen() { try { const s = app().windowSceneManager().activeDisplayWindowScene(); if (s && s.screen()) return s.screen(); } catch (e) { } return cls("UIScreen").mainScreen(); }
let engine = null; const tap = () => { if (pref("vibrate") === false) return; safe("vibration", () => { if (!engine) engine = cls("UIImpactFeedbackGenerator").alloc().initWithStyle_(0); engine.impactOccurred(); }); };

// ---- a finger on the button ----
// now: { from: the position it is measured from, axis, unit, level: the brightness there, sliding, light: pressed lightly, ... }
let now = null, slidAt = 0, heard = 0;
const START = 0.06;                              // of the button's length: less is a finger that lies there
function told(b) {
  const touching = !!b._isTouching(), stage = Number(b._stage()), phase = Number(b._phase()), at = b._position(), force = Number(b._normalizedForce());
  if (!heard++) log("first event: button " + b._physicalButton() + ", source " + b._physicalButtonSource());
  const over = !touching; if (!now && over) return;
  if (!now) { now = { first: at, from: null, axis: -1, unit: 0, level: 0, sliding: false, light: false, felt: false, stage: -1, low: at.slice(), high: at.slice(), most: 0, events: 0, wrote: 0, screen: null, set: 0, end: 0 }; }
  const n = now; n.events++; n.most = Math.max(n.most, force); for (const i of [0, 1]) { n.low[i] = Math.min(n.low[i], at[i]); n.high[i] = Math.max(n.high[i], at[i]); }
  if (pref("measure") !== false && (stage !== n.stage || Date.now() - n.wrote > 300 || over)) { n.wrote = Date.now(); log("stage " + stage + ", phase " + phase + ", at " + at.map(round).join(" "), "force " + round(force) + " of " + round(b._nextStageNormalizedForceThreshold()) + "/" + round(b._pressedStageNormalizedForceThreshold()) + (touching ? "" : ", no touch")); }
  n.stage = stage;
  if (over) { log("finger gone: " + n.events + " events, moved " + [0, 1].map(i => round(n.high[i] - n.low[i])).join(" ") + ", force up to " + round(n.most) + (n.sliding ? ", brightness " + round(n.screen.brightness()) : ", no slide")); if (n.sliding) slidAt = Date.now(); now = null; return; }
  if (stage >= FULL) { n.from = null; return; }    // pressed in full: that is for iOS
  if (!n.light && (pref("start") === "A touch" || stage >= LIGHT)) { n.light = true; n.from = null; if (stage >= LIGHT) { n.felt = true; tap(); } }
  if (!n.light) return; if (!n.from) { n.from = at.slice(); return; }
  if (!n.sliding) {
    const d = [Math.abs(at[0] - n.from[0]), Math.abs(at[1] - n.from[1])], axis = d[0] >= d[1] ? 0 : 1; n.unit = Math.max(...n.high.map(Math.abs)) > 1.5 ? 60 : 1;        // (a part of the length, or points)
    if (d[axis] < START * n.unit) return; n.axis = axis; n.sliding = true; n.from = at.slice(); n.screen = screen(); n.level = Number(n.screen.brightness()); n.set = n.level; if (!n.felt) tap(); log("sliding, from brightness " + round(n.level)); return;
  }
  const way = pref("reverse") ? -1 : 1, want = clamp(n.level + way * (at[n.axis] - n.from[n.axis]) / n.unit * (Number(pref("speed")) || 1)), end = want === 0 || want === 1;
  if (end) { n.level = want; n.from = at.slice(); }       // measured anew from the end: turning back counts at once
  if (want === n.set || !end && Math.abs(want - n.set) < 0.004) return; if (end) tap();
  n.set = want; n.screen.setBrightness_(want);
}
if (!hook("_UIDynamicButtonEvent", "_setHIDEvent:", (self, orig) => { orig(); safe("button", () => { for (const b of buttonsOf(self)) told(b); }); })) throw new Error("not on this version of iOS: no events of the button");

// A full press at the end of a slide is a slip of the finger: no camera for it. Its release is kept back with it.
const B = "SBCaptureHardwareButton"; let kept = false;
if (!hook(B, "_handleButtonDownAtTimestamp:isAccessibilityEvent:", (self, orig) => { kept = !!(now && now.sliding) || Date.now() - slidAt < 250; if (kept) log("a full press while sliding: left out"); else orig(); })) log("no press");
if (!hook(B, "_handleButtonUpAtTimestamp:forDownTimestamp:isAccessibilityEvent:", (self, orig) => { if (!kept) orig(); kept = false; })) log("no release");

let on = true; const look = () => safe("feel", () => feel(on && displayOn())); look(); every(2, look);
onSwitch(x => { on = x; now = null; look(); });
