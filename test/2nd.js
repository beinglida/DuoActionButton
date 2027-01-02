// 2nd-Duo with stand-ins for SpringBoard: what the clock becomes, what is left alone, and that it comes back. (It does not replace a try on the phone.)
const assert = require("assert"), fs = require("fs"), path = require("path"), dir = path.join(__dirname, "../tweaks/2nd-Duo");
const source = fs.readFileSync(path.join(dir, "tweak.js"), "utf8"), pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
const defaults = Object.fromEntries(pkg.prefs.filter(r => r.key).map(r => [r.key, r.default]));
let clock = 6e7; Date.now = () => clock;
function run(prefs = {}) {
  const p = { ...defaults, ...prefs }, hooks = {}, set = new Set(), all = []; let sw, changed, tick, writes = 0;
  const astr = parts => ({ parts, string: () => parts.map(x => x[0]).join(""), appendAttributedString_(o) { parts.push(...o.parts); } });
  let on = true; const send = (v, sel, a, orig) => on ? hooks["STUIStatusBarStringView " + sel](v, orig, a) : orig();       // (switched off, a hook passes everything on)
  const view = s => { const v = { s, lines: 1, styled: null, at: null, text: () => v.s, window: () => ({}), superview: () => null, numberOfLines: () => v.lines, setNumberOfLines_: n => { v.lines = n; }, setTextAlignment_() {},
    setText_: t => { send(v, "setText:", t, () => { v.s = t; v.at = null; }); }, setAttributedText_: a => { send(v, "setAttributedText:", a, () => { v.s = a.string(); v.at = a; writes++; }); }, applyStyleAttributes_: a => { send(v, "applyStyleAttributes:", a, () => { v.styled = a; }); } }; all.push(v); return v; };
  const fmt = () => { let f = ""; return { setLocale_() {}, setDateFormat_: x => { f = x; }, stringFromDate_: () => "<" + f + "@" + (/s/.test(f) ? Math.floor(clock / 1000) : Math.floor(clock / 60000)) + ">" }; };
  const classes = { NSDateFormatter: { alloc: () => ({ init: fmt }) }, NSLocale: { autoupdatingCurrentLocale: () => null }, NSDate: { date: () => null }, NSHashTable: { weakObjectsHashTable: () => ({ addObject_: o => set.add(o), containsObject_: o => set.has(o), allObjects: () => [...set], removeAllObjects: () => set.clear() }) },
    NSAttributedString: { alloc: () => ({ initWithString_attributes_: (t, a) => astr([[t, a.NSFont]]), initWithString_: t => astr([[t, null]]) }) }, NSMutableAttributedString: { alloc: () => ({ init: () => astr([]) }) }, UIFont: { systemFontOfSize_weight_: (n, w) => [n, w] } };
  const first = view("9:41"), speed = view("12 KB/s"), api = { cls: n => classes[n], pref: k => p[k] ?? null, log() {}, views: () => all, every: (s, f) => { tick = f; }, onPrefs: f => { changed = f; }, onSwitch: f => { sw = f; }, hook: (c, s, f) => { hooks[c + " " + s] = f; return true; } };
  new Function(...Object.keys(api), source)(...Object.values(api));
  return { first, speed, view, tick: ms => { clock += ms; tick(); }, sw: x => { on = x; sw(x); }, set: (k, v) => { p[k] = v; changed(); }, writes: () => writes };
}
let r = run(); assert.strictEqual(r.first.s, "<HH:mm@1000>\n<E MM/dd/yyyy@1000>"); assert.deepStrictEqual(r.first.at.parts.map(x => x[1]), [[9.5, 0.4], null, [6.5, 0.4]]); assert.strictEqual(r.first.lines, 2); assert.strictEqual(r.speed.s, "12 KB/s");        // the clock, not a speed
for (const s of ["17:48", "5:48 PM", "17.48"]) { const v = r.view(""); v.setText_(s); assert.strictEqual(v.lines, 2, s); } for (const s of ["5G", "1.25 MB/s", "100%"]) { const v = r.view(""); v.setText_(s); assert.strictEqual(v.s, s); assert.strictEqual(v.lines, 1); }
r.first.applyStyleAttributes_("style"); assert.strictEqual(r.first.styled, null); r.speed.applyStyleAttributes_("style"); assert.strictEqual(r.speed.styled, "style");                // iOS's large font stays off our lines
r.tick(1000); let n = r.writes(); r.tick(1000); assert.strictEqual(r.writes(), n); r.tick(60000); assert(r.writes() > n); assert(r.first.s.includes("@1001>"));                                        // written by the minute
r = run({ timeFormat: "HH:mm:ss" }); n = r.writes(); r.tick(1000); assert(r.writes() > n);                                                                                            // ... or by the second
r.set("bold", false); r.set("timeWeight", "Medium"); r.set("timeSize", 12); assert.deepStrictEqual(r.first.at.parts.map(x => x[1]), [[12, 0.23], null, [6.5, 0]]);                      // settings at once
r.first.setText_("9:43"); r.first.applyStyleAttributes_("style"); r.sw(false); assert.strictEqual(r.first.lines, 1); assert.strictEqual(r.first.s, "9:43"); assert.strictEqual(r.first.styled, "style"); r.sw(true); assert.strictEqual(r.first.lines, 2);                  // off and on
// every text of the settings in every language
const languages = JSON.parse(fs.readFileSync(path.join(dir, "languages.json"), "utf8")), texts = new Set(["Language", "Author", pkg.description]);
for (const row of pkg.prefs) { if (row.kind === "link" || row.older) continue; texts.add(row.title); for (const o of row.options || []) texts.add(o); }
assert.strictEqual(languages.length, 8); for (const l of languages) { assert.deepStrictEqual([...texts].filter(t => !l.strings[t]), [], l.name); assert.deepStrictEqual(Object.keys(l.strings).filter(t => !texts.has(t)), [], l.name); }
console.log("2nd-Duo: tests passed");
