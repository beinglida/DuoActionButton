// ClipLog-Duo with stand-ins for SpringBoard: what is kept, what is left out, which question is answered, and that erasing leaves nothing.
// (The panel and its gestures are not drawn here: they need a try on the phone.)
const assert = require("assert"), fs = require("fs"), path = require("path"), dir = path.join(__dirname, "../tweaks/ClipLog-Duo");
const source = fs.readFileSync(path.join(dir, "tweak.js"), "utf8"), pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
const defaults = Object.fromEntries(pkg.prefs.filter(r => r.key).map(r => [r.key, r.default])), PLACE = "/var/mobile/Library/SpringBoard/ClipLog-Duo", LIST = PLACE + "/history.plist";
let clock = 1e6; const RealDate = Date; global.Date = class extends RealDate { static now() { return clock; } };
function run(prefs = {}, disk = new Map(), closed = []) {
  const p = { ...defaults, ...prefs }, hooks = {}, posts = {}, timers = [], told = [], logs = []; let own, sw, now = 0, count = 5, board = {};
  const files = { URLsForDirectory_inDomains_: () => [{ path: () => "/var/mobile/Library" }], createDirectoryAtPath_withIntermediateDirectories_attributes_error_: f => !closed.some(c => f.startsWith(c)), isWritableFileAtPath_: () => true, removeItemAtPath_error_: f => disk.delete(f), contentsEqualAtPath_andPath_: (a, b) => disk.get(a) === disk.get(b), contentsOfDirectoryAtPath_error_: f => [...disk.keys()].filter(k => k.startsWith(f + "/")).map(k => k.slice(f.length + 1)) };
  const pb = { changeCount: () => count, pasteboardTypes: () => Object.keys(board), string: () => board.text, dataForPasteboardType_: t => { const v = board[t]; return { length: () => v.length, writeToFile_atomically_: f => { disk.set(f, v); return true; } }; } };
  const classes = { UIApplication: { sharedApplication: () => ({ windowSceneManager: () => ({ activeDisplayWindowScene: () => null }), connectedScenes: () => ({ allObjects: () => [] }) }) }, NSFileManager: { defaultManager: () => files }, UIPasteboard: { generalPasteboard: () => pb }, NSCache: { alloc: () => ({ init: () => ({ setCountLimit_() {}, removeAllObjects() {} }) }) },
    NSDictionary: { dictionaryWithContentsOfFile_: f => disk.has(f) ? JSON.parse(disk.get(f)) : null }, NSPropertyListSerialization: { dataWithPropertyList_format_options_error_: o => ({ writeToFile_atomically_: f => { disk.set(f, JSON.stringify(o)); return true; } }) }, NSOperationQueue: { alloc: () => ({ init: () => ({ setMaxConcurrentOperationCount_() {}, addOperation_() {} }) }) },
    NSInvocationOperation: { alloc: () => ({ initWithTarget_selector_object_: (t, s, a) => ({ isFinished: () => true, result: () => s === "string" ? pb.string() : pb.dataForPasteboardType_(a) }) }) }, SBUserNotificationAlert: "alert" };
  const api = { cls: n => classes[n], pref: k => p[k] ?? null, log: (...a) => logs.push(a.join(" ")), after: (s, f) => timers.push([now + s, f]), hook: (c, s, f) => { hooks[c + " " + s] = f; return true; }, onPrefs: f => { const g = api.changed; api.changed = () => { if (g) g(); f(); }; }, onSwitch: f => { sw = f; }, onPost: (n, f) => { posts[n] = f; }, newClass: (n, a, m) => { own = m; return {}; }, callback: f => f, __jinsb: { tools: { C() {} } } };
  new Function(...Object.keys(api), source)(...Object.values(api));
  const go = t => { const end = now + t; for (;;) { timers.sort((a, b) => a[0] - b[0]); if (!timers.length || timers[0][0] > end) break; const [at, f] = timers.shift(); clock += (at - now) * 1000; now = at; f(); } clock += (end - now) * 1000; now = end; };
  const kept = () => { const d = disk.has(LIST) ? JSON.parse(disk.get(LIST)) : { recents: [], favorites: [] }; return d.recents.map(e => e.text || e.type); };
  go(3); return { disk, logs, go, kept, own: () => own, copy(b) { board = b; count++; posts["com.apple.pasteboard.notify.changed"](); go(1); }, set(k, v) { p[k] = v; api.changed(); },
    ask(source, kind = "alert") { let shown = false, answer = null; hooks["SBAlertItemsController activateAlertItem:"]({}, () => { shown = true; }, { isKindOfClass_: c => c === kind, valueForKey_: () => source, _sendResponseAndCleanUp_: a => { answer = a; } }); go(0.1); return shown ? "shown" : answer; } };
}
let r = run(); r.copy({ text: "one" }); r.copy({ text: "two" }); r.copy({ text: "one" }); assert.deepStrictEqual(r.kept(), ["one", "two"]);                                // the newest first, each once
r.copy({ text: "secret", "org.nspasteboard.ConcealedType": "" }); assert.deepStrictEqual(r.kept(), ["one", "two"]);                                                    // marked as secret
r.copy({ "public.png": "picture" }); assert.deepStrictEqual(r.kept(), ["public.png", "one", "two"]); assert.strictEqual([...r.disk.keys()].filter(k => k.endsWith(".png")).length, 1);
assert.deepStrictEqual(run({}, r.disk).kept(), ["public.png", "one", "two"]);                                                                                         // there after a respring
// pause and erase: nothing is left, nothing new is kept; afterwards it goes on
r.set("pause", true); assert.strictEqual(r.disk.size, 0); r.copy({ text: "three" }); assert.strictEqual(r.disk.size, 0); r.set("items", 50); assert.strictEqual(r.disk.size, 0); r.set("pause", false); r.go(1); assert.deepStrictEqual(r.kept(), []); r.copy({ text: "four" }); assert.deepStrictEqual(r.kept(), ["four"]);
r = run({ late: true }); r.copy({ text: "x" }); assert.deepStrictEqual(r.kept(), []); r = run({ images: false }); r.copy({ "public.png": "p", text: "y" }); assert.deepStrictEqual(r.kept(), ["y"]);
r = run({ items: 20 }); for (let i = 0; i < 30; i++) r.copy({ text: "n" + i }); assert.strictEqual(r.kept().length, 20);
// the question of iOS: answered only when it is about pasting, and only right after this tweak has read something
for (const [allow, answer] of [["Show the question", "shown"], ["Always allow", 1], ["Never allow", 0]]) { r = run({ allow }); assert.strictEqual(r.ask("pasted"), "shown"); r.copy({ text: "a" }); assert.strictEqual(r.ask("tccd"), "shown"); assert.strictEqual(r.ask("pasted", "other"), "shown"); assert.strictEqual(r.ask("pasted"), answer, allow); r.copy({ text: "b" }); r.go(9); assert.strictEqual(r.ask("pasted"), "shown"); }
// another folder, if SpringBoard's own is closed; none at all: it does not start
assert(run({}, new Map(), ["/var/mobile/Library/SpringBoard"]).logs.some(l => l.includes("/var/mobile/Library/ClipLog-Duo"))); assert.throws(() => run({}, new Map(), ["/"]), /no folder/);
// the words of the panel, and every text of the settings in every language
const title = (language, n) => run({ language }).own()["tableView:titleForHeaderInSection:"][1](null, null, null, n); assert.strictEqual(title(null, 1), "Nothing copied yet"); assert.strictEqual(title("简体中文", 1), "还没有复制过内容");
const languages = JSON.parse(fs.readFileSync(path.join(dir, "languages.json"), "utf8")), texts = new Set(["Language", "Author", pkg.description]);
for (const row of pkg.prefs) { if (row.kind === "link" || row.older) continue; texts.add(row.title); for (const o of row.options || []) texts.add(o); }
assert.strictEqual(languages.length, 8); for (const l of languages) { assert.notStrictEqual(title(l.name, 1), "Nothing copied yet", l.name); assert.deepStrictEqual([...texts].filter(t => !l.strings[t]), [], l.name); assert.deepStrictEqual(Object.keys(l.strings).filter(t => !texts.has(t)), [], l.name); }
console.log("ClipLog-Duo: tests passed");
