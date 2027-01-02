// Nethud-Duo - upload and download speed in the status bar of the iPhone Duo, beside the bell. A script for jinsb: it lives in SpringBoard.
// From NetHUD of jinsb (after nethudtweak), with a readout that stays still while Control Centre comes and goes.
//
// Two forms:
//   * beside the bell: two short lines inside the status bar's indicator view, to the right of the symbol (bell, location arrow, ...).
//     This is a part of SpringBoard's own status cluster, so it moves, fades, hides and turns with the status bar.
//   * one line at the top: "↑ up  ↓ down" centred in a window of its own over everything.
const DUO = device.duo;
const besideNow = () => { const f = pref("form"); return f === "Beside the bell" || (f !== "One line at the top" && DUO); };
let BESIDE = false, enabled = false, fontSize = 9, bold = true;
const VIEW = "STUIStatusBarStringView", number = (key, least, other) => { const n = Number(pref(key)); return n >= least ? n : other; };

// A line of text at most six characters, the unit in full (the unit included).
function short(n) {
  if (n < 1000) return n.toFixed(0) + " B";
  const units = ["K", "M", "G", "T"]; let v = n / 1024, i = 0;
  while (v >= 999.5 && i < units.length - 1) { v /= 1024; i++; }
  return (v < 9.95 ? v.toFixed(1) : v.toFixed(0)) + " " + units[i] + "B";
}
// The classic line: "↑ 999 MB/s"
const classicText = n => (n < 1024 ? n.toFixed(0) + " B/s" : n < 1048576 ? (n / 1024).toFixed(1) + " KB/s" : (n / 1048576).toFixed(2) + " MB/s");


// ---------------- one place for the numbers ----------------
// Both forms keep the same state: the last counters and time. A tick reads traffic() and gives the two speeds to
// the form's show(up, down).
let last = traffic(), at = Date.now();
const speeds = () => { const now = traffic(), t = Date.now(), s = Math.max(0.5, (t - at) / 1000);
  const up = Math.max(0, now[1] - last[1]) / s, down = Math.max(0, now[0] - last[0]) / s; last = now; at = t; return [up, down]; };

// ---------------- colour: the one the system computes for the status bar ----------------
// Style updates come in bursts: one counts for all, the last one too.
let latest = null, coloured = 0;
function styleHook(paint) {
  if (!hook(VIEW, "applyStyleAttributes:", (self, orig, attributes) => {
    orig(); if (!enabled) return;
    if (BESIDE) { if (moving) missed.add(self); else try { noteStringView(self); } catch (e) { log("status view: " + e); } return; }       // (each cluster has the colour of its own icons, see syncColor)
    if (!attributes) return; if (Date.now() - coloured > 200) { if (latest) latest = attributes; paint(attributes); return; }
    const waiting = latest; latest = attributes; if (!waiting) after(0.25, () => { const a = latest; latest = null; if (a) paint(a); });
  })) throw new Error("no status bar");
}

// ================= the form beside the bell (iPhone Duo) =================
// The readout is a part of the status cluster's indicator: the indicator (an image view stacked over the clock)
// gets a width constraint (symbol + gap + readout, priority 999), draws its symbol at its left edge, and the
// readout is its subview. The status bar then centres, moves, turns, fades and hides bell and readout as one item.
// Without an indicator (ringer on, nothing else to show) the readout sits over the clock.
//
// Control Centre has a status bar of its own (CCUIStatusBar): the same cluster, which it lines up with the one underneath and then
// pulls apart into single items, frame by frame. A readout in there, or a width that changes meanwhile, is animated along and seems to
// drift. So its status bar gets no readout, and while Control Centre comes, is there or goes, nothing of this tweak touches a layout.
const missed = new Set();                        // string views that changed meanwhile: an app opened from Control Centre has a new status bar
let moving = false, centre = null, gone = 0;     // from the first frame of its coming to a moment after its going
function settle() {
  const late = [...missed]; missed.clear(); moving = false; gone = 0; if (!enabled || !BESIDE) return;
  for (const v of late) try { noteStringView(v); } catch (e) { log("settle: " + e); }
  for (const c of clusters.slice()) try { place(c, !c.icon); syncColor(c); boxShow(c.box, false); } catch (e) { log("settle: " + e); }
}
function watchCentre() {                        // 1 it comes, 2 it is there, 3 it goes, 0 it is gone (SpringBoard of 27.2.1)
  let turn = 0;
  if (!hook("SBControlCenterController", "controlCenterViewController:didChangePresentationState:", (self, orig, view, state) => {
    const mine = ++turn; centre = self; gone = 0; if (state !== 0) moving = true; orig();
    if (state === 0) after(0.3, () => { if (mine === turn) settle(); });
  })) log("Control Centre is not watched on this version of iOS");
}
function stillMoving() {                        // once a second: should its end have been missed, it is not waited for
  if (!moving) return false; try { gone = centre && centre.isVisible() ? 0 : gone + 1; } catch (e) { gone++; }
  if (gone < 3) return true; settle(); return false;
}
const foreign = new WeakSet();                   // the clusters of Control Centre
function inCentre(space) {
  if (foreign.has(space)) return true;
  for (let v = space.superview(), n = 0; v && n < 12; n++, v = v.superview()) if (String(v.class()).startsWith("CCUI")) { foreign.add(space); return true; }
  return false;
}
// A hook can come while SpringBoard is animating: a frame set then would be animated too.
function setFrame(view, rect) {
  const UIView = cls("UIView"), on = UIView.areAnimationsEnabled(); if (on) UIView.setAnimationsEnabled_(false);
  try { view.setFrame_(rect); } finally { if (on) UIView.setAnimationsEnabled_(true); }
}
const TAG = 0x4E4855, GAP = 2, WIDTH_ID = "NetHUD", CONTENT_LEFT = 7;
const clusters = [];                   // { space, clock, box, icon, iconWidth, iconNatural, iconMode, placedAt, coloredAt }

function label(text, alignment) {
  const l = cls("UILabel").alloc().init();
  l.setTextAlignment_(alignment); l.setTextColor_(cls("UIColor").whiteColor());
  l.setAdjustsFontSizeToFitWidth_(true); l.setMinimumScaleFactor_(0.6); l.setNumberOfLines_(1); l.setText_(text);
  return l;
}
function box(host) {                    // a view with the two short lines
  const view = cls("UIView").alloc().init();
  view.setUserInteractionEnabled_(false); view.setTag_(TAG); view.setHidden_(true);
  const b = { view, width: 0, rowHeight: 0, size: 0, bold: null, compact: false, visible: false, color: null, shownUp: "", shownDown: "", placement: null,
              upArrow: label("\u2191", 1), up: label("0 B", 0),
              downArrow: label("\u2193", 1), down: label("0 B", 0) };
  for (const l of [b.upArrow, b.up, b.downArrow, b.down]) view.addSubview_(l);
  host.addSubview_(view);
  return b;
}
let curUp = "0 B", curDown = "0 B";     // what the two lines say
const boxShow = (b, force) => {
  if (force || b.shownUp !== curUp) { b.up.setText_(curUp + (b.compact ? "" : "/s")); b.shownUp = curUp; }
  if (force || b.shownDown !== curDown) { b.down.setText_(curDown + (b.compact ? "" : "/s")); b.shownDown = curDown; }
};
const boxColor = (b, c) => {
  if (!b || !c || b.color === c || b.color && c.isEqual_(b.color)) return; b.color = c;
  for (const l of [b.upArrow, b.up, b.downArrow, b.down]) l.setTextColor_(c);
};
// the cluster as a row (wider than high) has less room beside the ring: the short form
function boxFit(c) {
  const b = c.box, sp = c.space.bounds(), compact = sp[2] > sp[3];
  if (compact === b.compact && b.size === fontSize && b.bold === bold) return;
  const scale = fontSize / 9, h = Math.ceil(11 * scale), x = Math.ceil(8 * scale);
  b.compact = compact; b.width = Math.ceil((compact ? 40 : 46) * scale); b.rowHeight = h;
  if (b.size !== fontSize || b.bold !== bold) {
    const font = bold ? cls("UIFont").systemFontOfSize_weight_(fontSize, 0.4) : cls("UIFont").systemFontOfSize_(fontSize);
    for (const l of [b.upArrow, b.up, b.downArrow, b.down]) l.setFont_(font);
  }
  b.upArrow.setFrame_([0, 0, x - 1, h]); b.downArrow.setFrame_([0, h, x - 1, h]);
  b.up.setFrame_([x, 0, b.width - x, h]); b.down.setFrame_([x, h, b.width - x, h]);
  b.size = fontSize; b.bold = bold;
  b.placement = null; if (b.visible) boxShow(b, true);
}
const iconThere = c => c.icon && c.icon.superview() === c.space && !c.icon.isHidden() && c.icon.alpha() >= 0.01;
// An NSArray that came back through the bridge is a proxy for the Objective-C object, not a JavaScript array:
// a proxy answers count() / objectAtIndex:(), not .length or [i]. (Some calls do hand back a real JS array; both
// are accepted.)
function arr(x) {
  if (!x) return [];
  if (Array.isArray(x)) return x;
  const out = [], n = Number(x.count()); for (let i = 0; i < n; i++) out.push(x.objectAtIndex_(i));
  return out;
}
function findIcon(c) {                  // the indicator: an image view stacked over the clock
  const clock = c.clock.frame(); let best = 30.0, icon = null;
  for (const v of arr(c.space.subviews())) {
    if (v === c.clock || v === c.box.view) continue;
    if (!String(v.class()).includes("ImageView")) continue;
    if (v.isHidden() || v.alpha() < 0.01) continue;
    const f = v.frame(), gap = clock[1] - (f[1] + f[3]);
    if (gap > -3.0 && gap < best && Math.abs((f[0] + f[2] / 2) - (clock[0] + clock[2] / 2)) < 8.0) { best = gap; icon = v; }
  }
  return icon;
}
function leaveIcon(c) {                 // the indicator gets its own width back
  if (!c.icon) return;
  try { if (c.iconWidth) c.iconWidth.setPriority_(1); } catch (e) { log("width reset: " + e); }       // (1 loses to everything; joinIcon finds it again)
  bellOff(c.icon);
  try { c.icon.setContentMode_(c.iconMode); } catch (e) { log("icon reset: " + e); }
  c.icon = null; c.iconWidth = null; c.iconNatural = -1;
}
function joinIcon(c, icon) {            // indicator and readout become one view
  const b = c.box;
  if (c.icon !== icon) {
    leaveIcon(c);
    for (const v of arr(icon.subviews())) if (v.tag() === TAG && v !== b.view) v.removeFromSuperview();
    c.iconMode = icon.contentMode(); if (c.iconMode === CONTENT_LEFT) c.iconMode = 0;       // (this code's own, from an earlier run)
    let width = null; for (const k of arr(icon.constraints())) { const id = k.identifier(); if (id && String(id) === WIDTH_ID) { width = k; break; } }
    c.icon = icon; c.iconWidth = width; c.iconNatural = -1;
    icon.setContentMode_(CONTENT_LEFT); bellOn(icon);
  }
  boxFit(c);
  let natural = icon.intrinsicContentSize()[0]; if (!(natural >= 0) || natural > 40) natural = 16;
  if (Math.abs(natural + b.width - c.iconNatural) > 0.1 || !c.iconWidth) {
    const want = natural + GAP + b.width;
    if (!c.iconWidth) {
      const w = icon.widthAnchor().constraintEqualToConstant_(want);
      w.setPriority_(999); w.setIdentifier_(WIDTH_ID); w.setActive_(true); c.iconWidth = w;
    } else { c.iconWidth.setConstant_(want); c.iconWidth.setPriority_(999); }
    c.iconNatural = natural + b.width; b.placement = null;
  }
  if (b.view.superview() !== icon) { icon.addSubview_(b.view); b.placement = null; b.view.setAutoresizingMask_(8 | 32); }
  const h = icon.bounds()[3], placement = "icon " + natural.toFixed(1) + " " + h.toFixed(1) + " " + b.width.toFixed(0);
  if (placement !== b.placement) {
    b.placement = h > 1.0 ? placement : null;
    setFrame(b.view, [natural + GAP, (h - 2 * b.rowHeight) / 2.0, b.width, 2 * b.rowHeight]);
  }
}

function sitOverClock(c) {              // no indicator: over the clock, in the indicator's place
  const b = c.box; leaveIcon(c);
  if (b.view.superview() !== c.space) { c.space.addSubview_(b.view); b.placement = null; b.view.setAutoresizingMask_(0); }
  boxFit(c);
  const clock = c.clock.frame(), rect = [clock[0] + clock[2] / 2 - b.width / 2, clock[1] - 1.0 - 2 * b.rowHeight, b.width, 2 * b.rowHeight];
  const placement = "clock " + rect[0].toFixed(0) + " " + rect[1].toFixed(0) + " " + b.width.toFixed(0);
  if (placement !== b.placement) { b.placement = placement; setFrame(b.view, rect); }
}
function placeNow(c, search) {
  if (!c.clock || c.clock.superview() !== c.space) { c.clock = null; return; }
  const icon = iconThere(c) && !search ? c.icon : findIcon(c);
  if (icon) joinIcon(c, icon); else sitOverClock(c);
  const b = c.box, was = b.visible; if (!was) { b.visible = true; b.view.setHidden_(false); boxShow(b, true); }
}
// Every app has a status bar of its own, made anew when it comes to the front. When its clock appears nothing in there has a place yet: a
// readout put in at that moment stands somewhere else, or in another colour, until the next second. So a new cluster waits for the
// layout of its status bar, which iOS does before the first frame is shown, and is looked after there for a moment: the bell can be later
// than the clock.
const fresh = new Set(), YOUNG = 1500; let laying = false;
function barOf(space) { for (let v = space, n = 0; v && n < 12; n++, v = v.superview()) if (String(v.class()) === "STUIStatusBar") return v; return null; }
function layFresh(bar) {
  if (laying || moving) return; laying = true; const UIView = cls("UIView"), on = UIView.areAnimationsEnabled(); if (on) UIView.setAnimationsEnabled_(false);
  try {
    for (const c of [...fresh]) {
      if (bar && c.bar !== bar) continue; if (Date.now() - c.born > YOUNG || !clusters.includes(c)) { fresh.delete(c); if (c.box.visible) continue; }
      try { c.space.layoutIfNeeded(); place(c, !c.icon); syncColor(c); c.space.layoutIfNeeded(); } catch (e) { log("new status bar: " + e); }
    }
  } finally { if (on) UIView.setAnimationsEnabled_(true); laying = false; }
}
function welcome(c) {
  c.born = Date.now(); c.bar = barOf(c.space); if (!c.bar) { place(c, true); return; } fresh.add(c); c.bar.setNeedsLayout();
  after(0.1, () => { if (enabled && BESIDE && fresh.has(c) && !c.box.visible) layFresh(null); });       // (should no layout have come)
  after(YOUNG / 1000 + 0.1, () => fresh.delete(c));
}
let placing = false;
function place(c, search) {             // a placement that arrives while one is running only asks for another round
  if (placing) { c.again = true; return; } placing = true;
  try { let rounds = 0; do { c.again = false; placeNow(c, search); } while (c.again && ++rounds < 3); } finally { placing = false; }
}
function syncColor(c) { try { const col = c.icon ? c.icon.tintColor() : c.clock.textColor(); if (col && col.isKindOfClass_(cls("UIColor"))) boxColor(c.box, col); } catch (e) {} }
function noteStringView(view, there) {         // a string view of a status bar: when it is a clock, its cluster gets a readout
  const space = view.superview(); if (!space) return;
  let c = null; for (const k of clusters) if (k.space === space) { c = k; break; }
  if (!c) {
    const t = view.text(); if (!t || !String(t).includes(":") || !view.window() || inCentre(space)) return;      // (outside a window it cannot be told whose it is: didMoveToWindow comes)
    c = { space, clock: view, iconNatural: -1, placedAt: 0, coloredAt: 0, windowless: 0, again: false, born: 0, bar: null };
    for (const v of arr(space.subviews())) if (v.tag() === TAG) v.removeFromSuperview();   // a box an earlier run left
    c.box = box(space); clusters.push(c);
    log("cluster " + clusters.length + " (" + String(view.class()) + " text \"" + String(t).slice(0, 20) + "\")");
    if (!there) { welcome(c); return; }          // (there: on the screen already, when this starts)
  }
  if (fresh.has(c)) { if (c.box.visible) { place(c, !c.icon); syncColor(c); } return; }
  const now = Date.now();
  if (!c.clock && view.text() && String(view.text()).includes(":")) c.clock = view;
  if (view === c.clock && now - c.placedAt > 300) { c.placedAt = now; place(c, !c.icon); }       // (an indicator that is there is not searched for: that costs, and updateDuo does it every four seconds)
  if (now - c.coloredAt > 200) { c.coloredAt = now; syncColor(c); }
  else if (!c.colorLater) { c.colorLater = true; after(0.25, () => { c.colorLater = false; if (enabled && BESIDE && !moving) syncColor(c); }); }       // the last one of a burst counts
}
let duoHooks = false, duoTicks = 0;
function prepareDuo() {
  if (duoHooks) return;
  for (const sel of ["didMoveToWindow", "setText:", "setAttributedText:"]) {
    if (!hook(VIEW, sel, (self, orig) => {
      orig();
      if (!enabled || !BESIDE) return; if (moving) { missed.add(self); return; }
      try { if (self.window()) noteStringView(self); } catch (e) { log("status view: " + e); }
    })) log("no " + sel);
  }
  if (!hook("STUIStatusBar", "layoutSubviews", (self, orig) => { orig(); if (fresh.size && enabled && BESIDE) layFresh(self); })) log("no layout of the status bar");
  watchCentre(); duoHooks = true;
}
function scan() {
  for (const v of views(VIEW)) {
    try { noteStringView(v, true); } catch (e) { log("scan: " + e); }
  }
}
function clearDuo() {
  for (const c of clusters) {
    leaveIcon(c);
    try { c.box.view.removeFromSuperview(); } catch (e) { log("remove: " + e); }
  }
  clusters.length = 0; fresh.clear();
}

// ---------------- a long press on the bell ----------------
// The bell is the indicator the readout sits beside. The actions are those of RealActionButton.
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
  catch (e) { log("open: " + e); way = "the older way"; cls("UIApplication").sharedApplication().launchApplicationWithIdentifier_suspended_(id, false); }
  after(1.5, () => safe("open", () => { const s = a.processState(); log(id + " (" + way + "): " + (!s ? "not running" : s.isForeground() ? "in front" : "running, not in front")); }));
}
const BELL_ACTS = {
  "Flashlight": () => { const f = cls("SBUIFlashlightController").sharedInstance(); f.setLevel_(f.level() ? 0 : 4); },
  "Camera": () => openApp("com.apple.camera"),
  "Silent mode": () => { const r = cls("UIApplication").sharedApplication().ringerControl(); r.setRingerMuted_withFeedback_reason_clientType_(!r._accessibilityIsRingerMuted(), true, "Nethud-Duo", 0); },
  "Screenshot": () => cls("UIApplication").sharedApplication().takeScreenshot(),
  "Lock": () => cls("UIApplication").sharedApplication()._simulateLockButtonPress(),
  "ClipLog": () => post("com.34306.cliplog.toggle"),
  "App": what => { const id = what && bundleID(what); if (id) openApp(id); },
  "Shortcut": what => { if (what) cls("UIApplication").sharedApplication().openURL_options_completionHandler_(cls("NSURL").URLWithString_("shortcuts://run-shortcut?name=" + encodeURIComponent(what)), {}, null); },
};
let bellTarget = null;
function bellFire() {
  const act = String(pref("bellAction") || "Flashlight"), what = String(pref("bellTarget") || "").trim();
  log("bell: long press -> " + act);
  if (BELL_ACTS[act]) { try { BELL_ACTS[act](what); } catch (e) { log("bell: " + e); } }
}
function bellMake() {
  if (bellTarget) return bellTarget;
  const T = newClass("NethudDuoBell", "NSObject", {
    "bellLongPressed:": ["v24@0:8@16", (self, orig, g) => {
      try { if (enabled && BESIDE && pref("bellPress") !== false && g.state() === 1) bellFire(); } catch (e) { log("bell: " + e); }
    }],
  });
  bellTarget = T.alloc().init(); return bellTarget;
}
// Each indicator has one recognizer (there is a cluster for the home screen and one for each app), added when it is joined.
function bellOff(icon) {
  try { const L = cls("UILongPressGestureRecognizer"); for (const g of arr(icon.gestureRecognizers())) if (g.isKindOfClass_(L)) icon.removeGestureRecognizer_(g); } catch (e) { log("bell: " + e); }       // (the status bar has none of its own there)
}
function bellOn(icon) {
  bellOff(icon);
  try {
    for (let v = icon, n = 0; v && n < 6; n++, v = v.superview()) { if (!v.isUserInteractionEnabled()) v.setUserInteractionEnabled_(true); if (String(v.class()) === "STUIStatusBar") break; }       // up to the status bar, which takes taps already
    const g = cls("UILongPressGestureRecognizer").alloc().initWithTarget_action_(bellMake(), "bellLongPressed:");
    g.setMinimumPressDuration_(0.45); icon.addGestureRecognizer_(g);
  } catch (e) { log("bell gesture: " + e); }
}
function updateDuo(up, down) {
  curUp = short(up); curDown = short(down); if (stillMoving()) return;
  const all = !(++duoTicks & 3);
  if (!clusters.length) scan();
  for (const c of clusters.slice()) {
    if (fresh.has(c) && !c.box.visible) continue;
    try {
      if (all && !c.space.window()) {
        if (++c.windowless >= 5) {
          leaveIcon(c); c.box.view.removeFromSuperview(); clusters.splice(clusters.indexOf(c), 1);
        }
        continue;
      }
      if (all) c.windowless = 0;
      if (all || !c.icon || !c.box.placement || !iconThere(c)) place(c, all || !c.icon);
      if (all && c.box.view.isHidden() === c.box.visible) c.box.view.setHidden_(!c.box.visible);
      syncColor(c); boxShow(c.box, false);
    } catch (e) { log("update: " + e); }
  }
}

// ================= the classic form: one line at the top of the screen =================
// A window of its own over everything, the line centred in its root view (which turns with the interface).
// SpringBoard has more scenes than the one of its interface: the line belongs into one with the role of an
// application.
function scene() {
  let best = null, most = -1;
  for (const s of arr(cls("UIApplication").sharedApplication().connectedScenes())) {
    if (!s.isKindOfClass_(cls("UIWindowScene"))) continue; const n = (s.activationState() === 0 ? 1 : 0) + (s.session().role() === "UIWindowSceneSessionRoleApplication" ? 2 : 0); if (n > most) { most = n; best = s; }
  }
  return best;
}
function createClassic() {
  let colour = null, wide = 0, host = -1, ticks = 0, words = "";
  const screen = cls("UIScreen").mainScreen().bounds(), clear = cls("UIColor").clearColor(), first = scene(), empty = cls("UIWindow").alloc();
  const window = first ? empty.initWithWindowScene_(first) : empty.initWithFrame_(screen), page = cls("UIViewController").alloc().init(), label = cls("UILabel").alloc().init();
  window.setFrame_(screen); window.setWindowLevel_(100000000); window.setBackgroundColor_(clear); window.setUserInteractionEnabled_(false);
  page.view().setBackgroundColor_(clear); page.view().setUserInteractionEnabled_(false); window.setRootViewController_(page);
  label.setTextAlignment_(1); label.setTextColor_(cls("UIColor").whiteColor()); label.setNumberOfLines_(1); label.setAutoresizingMask_(1 | 4); page.view().addSubview_(label);

  function layout(again) {                          // centred in the root view, which turns with the interface
    const room = page.view().bounds()[2]; if (!again && room === host) return; if (again) { label.sizeToFit(); wide = label.bounds()[2] + 6; }
    host = room; label.setFrame_([(room - wide) / 2, number("topOffset", 0, 2), wide, label.bounds()[3]]);
  }
  const write = (up, down) => { const now = "\u2191 " + classicText(up) + "  \u2193 " + classicText(down), other = now !== words; if (other) { words = now; label.setText_(now); } layout(other); };
  const looks = () => { label.setFont_(bold ? cls("UIFont").systemFontOfSize_weight_(fontSize, 0.4) : cls("UIFont").systemFontOfSize_(fontSize)); layout(true); };
  function paint(attributes) { coloured = Date.now(); const c = attributes.valueForKey_("textColor"); if (!c || !c.isKindOfClass_(cls("UIColor")) || colour && c.isEqual_(colour)) return; colour = c; label.setTextColor_(c); }

  function tick(up, down) {
    if (!(++ticks & 1)) {                           // after the phone was locked the window can be hidden, or in a scene that is gone
      const s = window.windowScene(), lost = !s || s.activationState() === -1, hidden = window.isHidden();
      if (lost || hidden) { const other = lost ? scene() : null; if (other) window.setWindowScene_(other); window.setHidden_(false); layout(true); }
    }
    write(up, down);
  }
  write(0, 0);
  return { tick, paint, looks, show: on => window.setHidden_(!on) };
}

let classic = null;
function applySettings() {
  const next = besideNow(), changed = next !== BESIDE;
  fontSize = Math.min(14, number("fontSize", 6, 9));
  bold = pref("bold") !== false;
  if (next) prepareDuo();
  else if (!classic) classic = createClassic();
  BESIDE = next;
  if (changed) log("layout changed: " + (BESIDE ? "beside the bell" : "one line at the top"));
  if (BESIDE) {
    if (classic) classic.show(false);
    if (!clusters.length) scan();
    for (const c of clusters.slice()) place(c, false);
  } else {
    clearDuo();
    classic.looks(); classic.show(true);
  }
}
styleHook(attributes => {
  if (enabled && !BESIDE && classic) classic.paint(attributes);
});
function switchHUD(on) {
  enabled = on;
  if (!on) {
    latest = null;
    clearDuo();
    if (classic) classic.show(false);
    return;
  }
  last = traffic(); at = Date.now();
  applySettings();
}
onPrefs(() => { if (enabled) applySettings(); });
onSwitch(switchHUD);
switchHUD(true);
every(1, () => {
  if (!enabled) return;
  const [up, down] = speeds();
  if (BESIDE) updateDuo(up, down);
  else classic.tick(up, down);
});
