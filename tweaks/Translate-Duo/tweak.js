// Translate-Duo - translates what is on the screen, in its place, without leaving the app. A script for jinsb: it lives in SpringBoard.
// CamControl-Duo opens it with its action "Translate screen" (a Darwin notification, below); the same again, or the cross, closes it.
//
//   1. a picture of the display in use, as the screenshot service takes it        on the main thread, before anything of ours is shown
//   2. the text in it, by Vision of iOS, on the device                            on an operation queue
//   3. the lines that belong together, as paragraphs, to Apple's translation       by the app jinsb-Duo, on the device (jinsb/TranslateHost.swift)
//      and what that cannot do to Google, if the settings allow it                on that queue too; only text is sent, never the picture
//   4. the picture, still, over everything, with the old words painted over and the new ones in their place
//   5. the text in either can be selected and copied
const T = __jinsb.tools, C = T.C, OPEN = "com.beinglida.translate.toggle", TAG = 0x545244, app = () => cls("UIApplication").sharedApplication();
const safe = (what, fn) => { try { return fn(); } catch (e) { log(what + ": " + e); return undefined; } };
const items = x => { if (!x) return []; if (Array.isArray(x)) return x; const a = []; for (let i = 0, n = Number(x.count()); i < n; i++) a.push(x.objectAtIndex_(i)); return a; };
const Address = callback(() => {}).constructor;  // what the engine holds a plain pointer in
const numberOf = p => p instanceof Address ? p.p : BigInt(p || 0);
const WORDS = { "English": ["Reading the screen…", "Translating…", "No text found", "The translator cannot be reached", "Nothing here needs a translation", "Original", "Translation", "Copy", "Copied", "Both", "Back", "Copy picture", "Apple, on this iPhone", "Google", "Apple and Google", "jinsb-Duo is not running: open it once", "Download in the Translate app: ", "Close", "Select all"],
  "简体中文": ["正在识别文字…", "正在翻译…", "没有找到文字", "无法连接翻译服务", "这里没有需要翻译的内容", "原文", "译文", "拷贝", "已拷贝", "对照", "返回", "拷贝图片", "Apple，在本机翻译", "Google", "Apple 和 Google", "jinsb-Duo 没有运行，请打开一次", "请在“翻译”App 中下载语言：", "关闭", "全选"] };
const word = n => (WORDS[pref("language")] || WORDS.English)[n];

// ---- the language to translate into ----
const TARGETS = { "English": "en", "简体中文": "zh-CN", "繁體中文": "zh-TW", "日本語": "ja", "한국어": "ko", "Español": "es", "Français": "fr", "Deutsch": "de", "Tiếng Việt": "vi" };
function into() {
  const chosen = TARGETS[pref("target")]; if (chosen) return chosen; const first = String(items(cls("NSLocale").preferredLanguages())[0] || "en");
  return /^zh/.test(first) ? /Hant|TW|HK|MO/.test(first) ? "zh-TW" : "zh-CN" : first.split("-")[0];
}

// ---- work away from the main thread ----
// Sends a message with several arguments on the queue, and looks from time to time whether it has come back. Scripts run on the main
// thread alone: JavaScript takes no part in the work itself. Arguments are objects; those left out are 0. target: an object, or the name of a class.
const queue = cls("NSOperationQueue").alloc().init(); queue.setMaxConcurrentOperationCount_(1);
function away(target, selector, args, seconds, done) {
  const t = typeof target === "string" ? { p: T.CLASS(target) } : T.keep(T.unwrap(target)), sig = T.mo(t.p, "methodSignatureForSelector:", T.SEL(selector)), inv = T.mo(T.CLASS("NSInvocation"), "invocationWithMethodSignature:", sig.p);
  const n = Number(T.m(sig.p, "numberOfArguments")) - 2, room = C("calloc", BigInt(n + 1), 8n), held = args.map(a => T.keep(T.unwrap(a)));
  T.m(inv.p, "setTarget:", t.p); T.m(inv.p, "setSelector:", T.SEL(selector));
  for (let i = 0; i < n; i++) { const at = room + BigInt(8 * i); if (held[i]) C("objc_storeStrong", at, held[i].p); T.m(inv.p, "setArgument:atIndex:", at, BigInt(i + 2)); }
  const op = cls("NSInvocationOperation").alloc().initWithInvocation_(T.wrap(T.nativeAt(inv.p)));       // (it retains the arguments)
  for (let i = 0; i < n; i++) if (held[i]) C("objc_storeStrong", room + BigInt(8 * i), 0n); C("free", room); queue.addOperation_(op);
  const hold = [t, sig, inv, held];                // (alive until it is through)
  let left = Math.ceil(seconds / 0.1); const wait = () => after(0.1, () => { if (!op.isFinished()) { if (left-- > 0) wait(); else { op.cancel(); done(null, false); } return; } hold.length = 0; let r = null, ok = true; try { r = op.result(); } catch (e) { ok = false; log(selector + ": " + e); } done(r, ok); }); wait();
}

// ---- where it is shown ---- (as in ClipLog-Duo: a window made here does not turn with the interface, what is in it is turned instead)
const sizeOf = b => [b[2], b[3]];
function sceneNow() {
  try { const s = app().windowSceneManager().activeDisplayWindowScene(); if (s) return s; } catch (e) { }
  const all = items(app().connectedScenes().allObjects()).filter(s => s.isKindOfClass_(cls("UIWindowScene"))); return all.find(s => s.activationState() === 0) || all[0] || null;
}
function orientation() { let o = 1; try { o = Number(app().activeInterfaceOrientation()); } catch (e) { } return o >= 1 && o <= 4 ? o : 1; }
// Three bytes of the memory at an address, as a number (the lowest first).
function three(at) { const T = __jinsb.tools, t = String(T.wrap(T.nativeAt(T.mo(T.CLASS("NSData"), "dataWithBytes:length:", at, 3n).p)).base64EncodedStringWithOptions_(0)), n = [...t].map(c => "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/".indexOf(c)), v = n[0] << 18 | n[1] << 12 | n[2] << 6 | n[3]; return v >> 16 | v & 0xff00 | (v & 255) << 16; }
// What iOS tells every process about the whole phone: 1, 0, or null when it cannot be read. (The iPhone Duo has two displays, and the objects
// of SpringBoard "for the main display" know the outer one alone: after a respring that one stays locked while the phone is used open.)
const tokens = {};
function told_(name, number) {       // (number: the value itself)
  try {
    const T = __jinsb.tools, room = C_("calloc", 2n, 8n); try {
      if (tokens[name] === undefined) {
        tokens[name] = null; for (let i = 0; i < 3 && !tokens[name]; i++) { if (C_("notify_register_check", T.mem(name), room) & 0xffffffffn) return null;       // (a token of 0 cannot be passed on: another one)
          tokens[name] = three(room); }
      }
      if (!tokens[name]) return null; C_("memset", room, 0n, 16n); if (C_("notify_get_state", BigInt(tokens[name]), room) & 0xffffffffn) return null; if (number) return three(room); return C_("memcmp", room, room + 8n, 8n) & 0xffffffffn ? 1 : 0;
    } finally { C_("free", room); }
  } catch (e) { return null; }
}
const C_ = (...a) => __jinsb.tools.C(...a), LOCK = "com.apple.springboard.lockstate", LIT = "com.apple.iokit.hid.displayStatus";
const locked = () => { let outer = false; try { outer = !!cls("SBLockScreenManager").sharedInstanceForMainDisplay().isUILocked(); } catch (e) { } if (!outer) return false; const lock = told_(LOCK); return lock === null ? !front() : lock === 1; };
const front = () => { try { const a = app()._accessibilityFrontMostApplication(); return a ? String(a.bundleIdentifier()) : ""; } catch (e) { return ""; } };

// ---- 1. the picture ----
// The display's own memory does not turn with the interface: how the picture has to be turned to be upright, as an EXIF number (for Vision)
// and as one of UIImage. One that already has the shape of a turned interface is upright.
const EXIF = [1, 1, 3, 8, 6], UP = [0, 0, 1, 2, 3];
function picture(screen, s, o) {
  const surface = numberOf(cls("UIWindow").createIOSurfaceFromScreen_(screen)); if (!surface) throw new Error("no picture of the screen");
  let cg = 0n; try { cg = C("UICreateCGImageFromIOSurface", surface); if (!cg) throw new Error("no image");
    const w = Number(C("CGImageGetWidth", cg)), h = Number(C("CGImageGetHeight", cg)), turn = o >= 3 && (w > h) === (s[0] > s[1]) ? 1 : o;
    const image = cls("UIImage").alloc().initWithCGImage_scale_orientation_(new Address(cg), 1, UP[turn]); log("picture " + w + " x " + h + ", interface " + s.map(Math.round).join(" x ") + ", orientation " + o); return { image, exif: EXIF[turn] };
  } finally { if (cg) C("CGImageRelease", cg); C("CFRelease", surface); }
}

// ---- 2. the text in it ----
function read(shot, s, done) {
  if (!cls("VNRecognizeTextRequest")) cls("NSBundle").bundleWithPath_("/System/Library/Frameworks/Vision.framework").load();
  const R = cls("VNRecognizeTextRequest"); if (!R) throw new Error("no Vision here");
  const request = R.alloc().init(); request.setRecognitionLevel_(0); request.setUsesLanguageCorrection_(true); safe("languages", () => request.setAutomaticallyDetectsLanguage_(true));
  const handler = cls("VNImageRequestHandler").alloc().initWithCGImage_orientation_options_(shot.image.CGImage(), shot.exif, {});
  away(handler, "performRequests:error:", [[request]], 15, (r, ok) => {
    if (!ok) { done([]); return; } const lines = [];
    for (const seen of items(request.results())) { const best = items(seen.topCandidates_(1))[0]; if (!best) continue; const b = seen.boundingBox(), raw = String(best.string() || ""), text = raw.trim(); if (text) lines.push({ best, lead: raw.indexOf(text), text, x: b[0] * s[0], y: (1 - b[1] - b[3]) * s[1], w: b[2] * s[0], h: b[3] * s[1] }); }       // (Vision counts from the lower left corner)
    done(lines);
  });
}

// ---- 3. paragraphs ---- a line goes on with the one above it: just below, about as high, and beginning at the same place or in its middle
const WIDE = /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]/, LETTER = /\p{L}/u;
// An arrow at the end of a row is read as a sign of its own ("English ^"): it goes, and stays in the picture.
function tidy(l) { l = { ...l, line: l }; const text = l.text.replace(/\s+[^\p{L}\p{N}\s.,!?)\]"'”’。！？…%]{1,2}$/u, ""); return text === l.text || !text ? l : { ...l, text, w: l.w * (text.length + 0.3) / l.text.length }; }
// A time, a price, a speed, an address or a name with @ needs no translation.
function worth(text) { const letters = (text.match(/\p{L}/gu) || []).length, digits = (text.match(/\p{N}/gu) || []).length; return (letters > 1 || WIDE.test(text)) && letters > digits && !/^\S*[@/_]\S*$/.test(text) && !/^[\w ]{1,12}: ?\S*[@/_]\S*$/.test(text); }
function paragraphs(lines) {
  const all = [];
  for (const l of lines.map(tidy).sort((a, b) => a.y - b.y || a.x - b.x)) {
    const p = all.find(p => { const gap = l.y - (p.y + p.h), big = Math.max(l.h, p.line), small = Math.min(l.h, p.line); return gap > -small * 0.5 && gap < small * 0.7 && big / small < 1.35 && (Math.abs(l.x - p.x) < big * 0.8 || Math.abs(l.x + l.w / 2 - p.x - p.w / 2) < big * 0.5) && p.last > p.w * 0.55; });
    if (!p) { all.push({ text: l.text, x: l.x, y: l.y, w: l.w, h: l.h, line: l.h, last: l.w, rows: [l] }); continue; }
    const right = Math.max(p.x + p.w, l.x + l.w), a = p.text[p.text.length - 1], b = l.text[0]; p.text = /[A-Za-z]-$/.test(p.text) && /[a-z]/.test(b) ? p.text.slice(0, -1) + l.text : p.text + (WIDE.test(a) && WIDE.test(b) ? "" : " ") + l.text;
    p.x = Math.min(p.x, l.x); p.w = right - p.x; p.h = l.y + l.h - p.y; p.last = l.w; p.rows.push(l);
  }
  groups_ = all; return all.filter(p => worth(p.text)).slice(0, 120);
}

// ---- the translator: Apple ---- asked through the app jinsb-Duo, which has to be running; that it has taken the request shows within a second
const files = cls("NSFileManager").defaultManager(), library = items(files.URLsForDirectory_inDomains_(5, 1)).map(u => String(u.path()))[0] || "/var/mobile/Library";
const folder = [library + "/SpringBoard/Translate-Duo", library + "/Translate-Duo", library + "/Caches/Translate-Duo"].find(f => files.createDirectoryAtPath_withIntermediateDirectories_attributes_error_(f, true, null, null) && files.isWritableFileAtPath_(f)) || null;
const REQUEST = folder + "/request.json", ANSWER = folder + "/answer.json", bytesOf = text => { const k = T.mo(T.keep(text).p, "dataUsingEncoding:", 4n); return T.wrap(T.nativeAt(k.p)); }, drop = f => { files.removeItemAtPath_error_(f, null); };
let asking = null, number = Date.now() % 1000000000;
function apple(texts, mine, done) {              // done(list with null for what was not translated, languages that are not downloaded); done(null): the app is not there
  if (!folder) { done(null, []); return; } const a = asking = { id: ++number, taken: false, done: (...r) => { if (asking !== a) return; asking = null; drop(REQUEST); drop(ANSWER); if (mine === turn) done(...r); } };
  drop(ANSWER); const code = into(); if (!bytesOf(JSON.stringify({ id: a.id, target: { "zh-CN": "zh-Hans", "zh-TW": "zh-Hant" }[code] || code, texts })).writeToFile_atomically_(REQUEST, true)) { log("the request could not be written"); a.done(null, []); return; }
  post("com.beinglida.translate.ask"); after(1.2, () => { if (!a.taken) a.done(null, []); }); after(12, () => a.done(null, []));
}
onPost("com.beinglida.translate.taken", () => { if (asking) asking.taken = true; });
onPost("com.beinglida.translate.done", () => { const a = asking, data = a && cls("NSData").dataWithContentsOfFile_(ANSWER); if (!data) return;
  const answer = safe("answer", () => JSON.parse(String(cls("NSString").alloc().initWithData_encoding_(data, 4)))); if (answer && answer.id === a.id && Array.isArray(answer.out)) a.done(answer.out, answer.missing || []); });

// ---- the translator: Google ---- the web address that many free tools use. Google does not document it: it can change, or refuse too many requests.
// One paragraph per line goes there, and as many lines have to come back; if not, each half is asked for by itself.
const SERVICE = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&dt=t&tl=";
function translate(texts, mine, done) {          // done(list), or done(null): not reached
  if (mine !== turn) return; const body = T.mo(T.keep("q=" + encodeURIComponent(texts.join("\n"))).p, "dataUsingEncoding:", 4n), request = cls("NSMutableURLRequest").requestWithURL_(cls("NSURL").URLWithString_(SERVICE + into()));
  request.setHTTPMethod_("POST"); request.setHTTPBody_(T.wrap(T.nativeAt(body.p))); request.setTimeoutInterval_(10); request.setValue_forHTTPHeaderField_("application/x-www-form-urlencoded;charset=UTF-8", "Content-Type");
  away("NSURLConnection", "sendSynchronousRequest:returningResponse:error:", [request], 12, data => {
    if (mine !== turn) return; let out = null;
    try { const answer = JSON.parse(String(cls("NSString").alloc().initWithData_encoding_(data, 4))); out = answer[0].map(x => x[0] || "").join("").split("\n").map(x => x.trim()); } catch (e) { log("translator: " + (data ? "an answer that is not understood, " + Number(data.length()) + " bytes" : "no answer")); done(null); return; }
    if (out.length === texts.length) { done(out); return; } if (texts.length === 1) { done([out.join(" ")]); return; }
    log("translator: " + out.length + " lines for " + texts.length); const half = texts.length >> 1; translate(texts.slice(0, half), mine, a => { if (!a) { done(null); return; } translate(texts.slice(half), mine, b => done(b && [...a, ...b])); });
  });
}
function batches(list, most = 3500) { const all = [[]]; let n = 0; for (const p of list) { if (n && n + p.text.length > most) { all.push([]); n = 0; } all[all.length - 1].push(p); n += p.text.length + 1; } return all.filter(b => b.length); }

// ---- 4. how it is written ---- as on a Pixel: the old words go, in the colour that is behind them, and the new ones have their colour, size and place
// The colours come from a smaller copy of the picture with plain 8-bit pixels. Only a few rows of it are read, as base64: a script cannot look into memory.
const SAMPLE = 2, B64 = new Uint8Array(128); "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/".split("").forEach((c, i) => { B64[c.charCodeAt(0)] = i; });
const luma = c => c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114, apart = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]), median = a => a.sort((x, y) => x - y)[a.length >> 1];
const middle = list => [0, 1, 2].map(k => median(list.map(c => c[k]))), ui = (c, alpha = 1) => cls("UIColor").colorWithRed_green_blue_alpha_(c[0] / 255, c[1] / 255, c[2] / 255, alpha);
function sampler(image, s) {                     // (x0, x1, y) -> the colours of the picture along that row, in points of the interface
  const format = cls("UIGraphicsImageRendererFormat").preferredFormat(); format.setScale_(SAMPLE); format.setPreferredRange_(2); format.setOpaque_(true);
  const small = cls("UIGraphicsImageRenderer").alloc().initWithSize_format_(s, format).imageWithActions_(callback(() => image.drawInRect_([0, 0, ...s]))), cg = numberOf(small.CGImage());
  const w = Number(C("CGImageGetWidth", cg)), h = Number(C("CGImageGetHeight", cg)), line = Number(C("CGImageGetBytesPerRow", cg)), info = Number(C("CGImageGetBitmapInfo", cg)); if (Number(C("CGImageGetBitsPerPixel", cg)) !== 32) throw new Error("pixels of another kind");
  const p = C("CGDataProviderCopyData", C("CGImageGetDataProvider", cg)); if (!p) throw new Error("no pixels"); let data; try { data = T.wrap(T.nativeAt(p)); } finally { C("CFRelease", p); }
  const little = (info & 0x7000) === 0x2000, first = [2, 4, 6].includes(info & 31), [R, G, B] = little ? first ? [2, 1, 0] : [3, 2, 1] : first ? [1, 2, 3] : [0, 1, 2];
  return (x0, x1, y) => {
    const a = Math.min(w - 1, Math.max(0, Math.round(x0 * SAMPLE))), b = Math.min(w, Math.max(a + 1, Math.round(x1 * SAMPLE))), row = Math.min(h - 1, Math.max(0, Math.round(y * SAMPLE)));
    const t = String(data.subdataWithRange_([row * line + a * 4, (b - a) * 4]).base64EncodedStringWithOptions_(0)), bytes = [], out = [];
    for (let i = 0; i + 3 < t.length; i += 4) { const v = B64[t.charCodeAt(i)] << 18 | B64[t.charCodeAt(i + 1)] << 12 | B64[t.charCodeAt(i + 2)] << 6 | B64[t.charCodeAt(i + 3)]; bytes.push(v >> 16, v >> 8 & 255, v & 255); }
    for (let i = 0; i < b - a; i++) out.push([bytes[i * 4 + R], bytes[i * 4 + G], bytes[i * 4 + B]]); return out;
  };
}
let pixels = null;
// A line of the old text: what is behind it, from just above and just below it, in as many pieces as that changes along the line; and its own colour.
function look(r) {
  const x0 = r.x - 3, x1 = r.x + r.w + 3, y0 = r.y - 3, y1 = r.y + r.h + 3, above = pixels(x0, x1, y0), below = pixels(x0, x1, y1), n = Math.min(above.length, below.length), count = Math.min(24, Math.max(1, Math.ceil((x1 - x0) / 10))), parts = [];
  for (let i = 0; i < count; i++) { const a = Math.floor(n * i / count), b = Math.max(a + 1, Math.floor(n * (i + 1) / count)); parts.push(middle([...above.slice(a, b), ...below.slice(a, b)])); }
  const all = middle(parts.slice()), even = parts.every(c => apart(c, all) < 14); r.behind = even ? [all] : parts;
  const ink = [0.35, 0.5, 0.65].flatMap(f => pixels(x0, x1, r.y + r.h * f).map((c, i, a) => [apart(c, parts[Math.min(count - 1, Math.floor(i * count / a.length))]), c])).sort((a, b) => b[0] - a[0]), best = ink.slice(0, Math.max(3, Math.round(ink.length * 0.06)));
  r.ink = best[best.length >> 1][0] > 90 ? middle(best.map(x => x[1])) : luma(all) > 128 ? [20, 20, 20] : [240, 240, 240]; return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
// Vision's box is as high as the letters in it: "Translate into" is lower than "Language", at the same size. In parts of the size of the font:
const heightOf = text => WIDE.test(text) ? 0.95 : (/[A-Z0-9bdfhklt]/.test(text) ? 0.72 : 0.54) + (/[gjpqy]/.test(text) ? 0.2 : 0);
function label(p) {
  const W = size[0], F = cls("UIFont"), rows = p.rows, dark = []; let font = median(rows.map(r => r.h / heightOf(r.text)));
  for (const r of rows) {                        // the old words go
    const box = pixels ? look(r) : { x: r.x - 3, y: r.y - 3, w: r.w + 6, h: r.h + 6 }, parts = r.behind || [[128, 128, 128]], n = parts.length; dark.push(r.ink || [255, 255, 255]);
    parts.forEach((c, i) => { const v = cls("UIView").alloc().initWithFrame_([box.x + box.w * i / n, box.y, box.w / n + (i < n - 1 ? 0.6 : 0), box.h]); v.setBackgroundColor_(ui(c)); over.addSubview_(v); });
  }
  const one = rows.length === 1, centre = p.x + p.w / 2, others = page_.filter(q => q !== p), left = p.x < W * 0.12 || others.some(q => Math.abs(q.x - p.x) < 4), flush = others.some(q => Math.abs(q.x + q.w - p.x - p.w) < 5) && p.x > W * 0.45;
  // how the old one was set: at the left like others, at the right like others, or by itself and then in the middle of its button
  const mid = Math.abs(centre - W / 2) < 14 && p.w < W * 0.8 || (one ? !left && !flush : rows.every(r => Math.abs(r.x + r.w / 2 - centre) < 6) && rows.some(r => r.x - p.x > 8)), right = one && !mid && !left && flush;
  const l = cls("UILabel").alloc().initWithFrame_([p.x, p.y, p.w, p.h]); l.setText_(p.to); l.setNumberOfLines_(one ? 1 : 0); l.setTextColor_(ui(middle(dark))); l.setTextAlignment_(mid ? 1 : right ? 2 : 0);
  // a single line may be longer than the old one, as far as there is room beside it
  const beside = (from, to) => others.filter(q => q.y < p.y + p.h && q.y + q.h > p.y && q.x < to && q.x + q.w > from), ends = Math.min(W - 10, ...beside(p.x + p.w, W).map(q => q.x - 8)), starts = Math.max(10, ...beside(0, p.x).map(q => q.x + q.w + 8));
  const most = one ? Math.max(p.w, Math.min(p.w * 1.7, mid ? 2 * Math.min(centre - starts, ends - centre) : right ? p.x + p.w - starts : ends - p.x)) : p.w + 4;
  font = Math.min(64, Math.max(8, font)); let w = most, h = p.h;
  for (let i = 0; i < 12; i++) { l.setFont_(F.systemFontOfSize_(font)); const need = l.sizeThatFits_([one ? 10000 : most, 10000]); w = one ? need[0] : most; h = need[1]; if ((one ? w <= most + 0.5 : h <= p.h * 1.12 + 4) || font <= 8) break; font = Math.max(8, font * 0.93); }
  w = Math.min(w, most); l.setFrame_([one ? mid ? centre - w / 2 : right ? p.x + p.w - w : p.x : p.x, one ? p.y + p.h / 2 - h / 2 : p.y + Math.max(-4, Math.min(0, (p.h - h) / 2)), w, h]); over.addSubview_(l);
  p.spot = { f: [one ? mid ? centre - w / 2 : right ? p.x + p.w - w : p.x : p.x, one ? p.y + p.h / 2 - h / 2 : p.y + Math.max(-4, Math.min(0, (p.h - h) / 2)), w, h], font: F.systemFontOfSize_(font), align: mid ? 1 : right ? 2 : 0 };
}

// ---- 5. the window ---- page: the picture with the translation on it. Two fingers make it larger; or smaller, and then it is a card that
// floats over the app, which can be used beside it: the window is only as large as the card.
let window = null, stage = null, page = null, still = null, over = null, glow = null, status = null, spin = null, cross = null, buttons = [], by = null, glass = null, both = null, sheet = null, size = [0, 0], turned = 1, turn = 0, result = [], page_ = [], used = new Set();
let at = null, grip = null, ink = [255, 255, 255];        // at: { k: how large, x, y: where its middle is }; grip: while fingers are on it
const color = name => cls("UIColor")[name](), LEAST = 210, MOST = 4;
function close() { turn++; safe("selection", unpick); groups_ = []; blocks = []; result = []; page_ = []; used = new Set(); pixels = null; grip = null; held = null; if (asking) { asking = null; safe("files", () => { drop(REQUEST); drop(ANSWER); }); } if (!window) return; const w = window; window = stage = page = still = over = glow = status = spin = cross = by = glass = both = sheet = null; buttons = []; w.setHidden_(true); w.setWindowScene_(null); }
// A rectangle of the interface as a frame of the upright display (as in ClipLog-Duo)
function fixed([x, y, w, h], s, o) {
  const dx = x + w / 2 - s[0] / 2, dy = y + h / 2 - s[1] / 2, side = o >= 3, [cx, cy] = o === 2 ? [-dx, -dy] : o === 3 ? [-dy, dx] : o === 4 ? [dy, -dx] : [dx, dy], [W, H] = side ? [s[1], s[0]] : s, [a, b] = side ? [h, w] : [w, h];
  return [W / 2 + cx - a / 2, H / 2 + cy - b / 2, a, b];
}
const isCard = () => at.k < 1 && !grip;
function lay() {
  const [W, H] = size, w = W * at.k, h = H * at.k, box = isCard() ? [at.x - w / 2, at.y - h / 2, w, h] : [0, 0, W, H], f = fixed(box, size, turned), angle = [0, 0, Math.PI, Math.PI / 2, -Math.PI / 2][turned], c = Math.cos(angle), n = Math.sin(angle);
  window.setFrame_(f); stage.setTransform_([1, 0, 0, 1, 0, 0]); stage.setBounds_([0, 0, box[2], box[3]]); stage.setCenter_([f[2] / 2, f[3] / 2]); stage.setTransform_([c, n, -n, c, 0, 0]);
  page.setCenter_([at.x - box[0], at.y - box[1]]); page.setTransform_([at.k, 0, 0, at.k, 0, 0]); page.layer().setCornerRadius_(at.k < 1 ? 20 / at.k : 0); page.layer().setBorderWidth_(at.k < 1 ? 1 / at.k : 0);
  if (glow) glow.setHidden_(at.k < 1); if (at.k < 1) chrome(at.x - w / 2 - box[0], at.y - h / 2 - box[1], w, h, true); else chrome(0, 0, W, H, false); if (bubble) menu();
}
function settle() {                              // the fingers are gone
  const [W, H] = size; grip = null; if (at.k > 0.92 && at.k < 1.06) at.k = 1;
  const w = W * at.k, h = H * at.k, keep = (v, all, part) => part >= all ? Math.min(part / 2, Math.max(all - part / 2, v)) : Math.min(all - part / 2 - 6, Math.max(part / 2 + 6, v)); at.x = keep(at.x, W, w); at.y = keep(at.y, H, h); lay(); mark();
}
// What is under the fingers stays there. (The window becomes as large as the display first: then the next word of the fingers counts from there.)
function fingers(g, zoom) {
  const state = Number(g.state()); if (both) return; if (state === 1) { grip = { from: null }; lay(); return; } if (!grip) return; if (state !== 2) { settle(); return; }
  const [x, y] = g.locationInView_(stage), scale = zoom ? Number(g.scale()) : 1; if (!grip.from) { grip.from = { x, y, scale, k: at.k, ax: at.x, ay: at.y }; return; }
  const a = grip.from, k = zoom ? Math.min(MOST, Math.max(Math.min(0.9, LEAST / size[0]), a.k * scale / a.scale)) : a.k; if (!zoom && a.k === 1) return; at = { k, x: x + (a.ax - a.x) * k / a.k, y: y + (a.ay - a.y) * k / a.k }; lay();
}

// The buttons are light or dark, by what is under them, with a little shadow of the other kind.
const shade = () => luma(ink) > 128 ? [0, 0, 0] : [255, 255, 255];
function paint(l) { l.setTextColor_(ui(ink)); l.setShadowColor_(ui(shade(), 0.55)); l.setShadowOffset_([0, 0.7]); }
function button(title, selector) {
  const b = cls("UIButton").buttonWithType_(0), l = b.titleLabel(); l.setFont_(cls("UIFont").boldSystemFontOfSize_(13)); l.setAdjustsFontSizeToFitWidth_(true); l.setMinimumScaleFactor_(0.6); l.setShadowOffset_([0, 0.7]); b.setTitle_forState_(title, 0); b.setTitleColor_forState_(ui(ink), 0); b.setTitleShadowColor_forState_(ui(shade(), 0.55), 0);
  b.addTarget_action_forControlEvents_(stage, selector, 64); stage.addSubview_(b); slides(b); return b;
}
function chrome(x, y, w, h, small) {             // at the edges of the display, or of the card
  const tall = small || both ? 32 : 42, each = Math.min(66, (w - 64) / 3), wide = each * 3 + 36 + 16, left = x + w / 2 - wide / 2, from = left + 8, up = y + h - tall - 6; if (glass) { glass.setFrame_([left, up, wide, tall]); glass.layer().setCornerRadius_(tall / 2); }
  buttons.forEach((b, i) => b.setFrame_([from + i * each, up + 1, each, 30])); if (cross) cross.setFrame_([from + each * 3, up + 1, 36, 30]);
  if (by) { by.setFrame_([from, up + 28, wide - 16, 11]); by.setHidden_(small || !!both); } if (status) status.setFrame_([from + 26, up + (tall - 30) / 2, each * 3 - 26, 30]); if (spin) spin.setFrame_([from + 2, up + (tall - 20) / 2, 20, 20]);
}
// The glass under the buttons: what is behind it is blurred, and over that lies a light or dark tint. How much of both: the setting, or what
// a finger that slides along the buttons chose since (kept in a file: jinsb passes a setting on only after an Inject). The later one counts.
// jinsb-Duo also says a changed setting to the whole phone (a hundred times the value, and 1), which needs no Inject: that one counts until jinsb hands over its settings.
const LIVE = "com.beinglida.setting.Translate-Duo.glass"; let live = null;
const setting = () => { const v = live === null ? pref("glass") : live, n = Number(v); return v === null || !Number.isFinite(n) ? 40 : Math.min(100, Math.max(0, n)); }, GLASS = folder + "/glass.json";
let slid = safe("glass", () => { const d = folder && cls("NSData").dataWithContentsOfFile_(GLASS), v = d && JSON.parse(String(cls("NSString").alloc().initWithData_encoding_(d, 4))); return v && v.value >= 0 && v.value <= 100 ? v : null; }) || null;
const opaque = () => slid && slid.base === setting() ? slid.value : setting();
// The blur grows slowly: 0.5 at 20 %, 1.5 at 40, 3.5 at 60, 10 at 100, and none at 0. (From about 5 on nothing behind it can be made out any
// more, and the glass looks solid however thin the tint is: with 10 at 20 %, as it was, the setting seemed to do nothing.)
let radius = -1;
function pane() { radius = -1; const v = cls("UIVisualEffectView").alloc().initWithEffect_(null); v.setClipsToBounds_(true); return v; }
function stain() {
  if (!glass) return; const t = opaque() / 100, r = Math.round(20 * t * t) / 2, E = cls("UIBlurEffect");
  if (r !== radius) { radius = r; glass.setEffect_(r ? safe("blur", () => E.effectWithBlurRadius_(r)) || E.effectWithStyle_(6) : null); }       // (a blur without a colour of its own; else the thinnest material of iOS)
  glass.contentView().setBackgroundColor_(ui(luma(ink) > 128 ? [82, 82, 92] : [250, 250, 252], t)); safe("rim", () => { const c = ui(ink, 0.1 + 0.25 * t), l = glass.layer(); l.setBorderWidth_(0.5); l.setBorderColor_(c.CGColor()); });
}
let held = null, due = false;
// The setting has changed. What is on the screen gets a new pane, as if it were opened again, and from a timer: the message comes from jinsb in the middle
// of whatever SpringBoard does, and what is drawn right then may not show before something else is.
function changed() {
  if (slid && slid.base !== setting()) { slid = null; safe("glass", () => drop(GLASS)); }       // (the setting is the later choice now, also when it comes back to where it was)
  log("glass " + opaque() + " %" + (window ? "" : ", from the next opening on")); if (due || !window) return; due = true;
  after(0.02, () => { due = false; if (!window || !glass) return; safe("glass", () => { if (held !== null) { stain(); return; } const old = glass; glass = pane(); stage.insertSubview_belowSubview_(glass, old); old.removeFromSuperview(); slides(glass); stain(); lay(); }); });
}
function along(g) {                              // a finger slides along the buttons: to the right the glass gets denser. The number shows in the middle
  const state = Number(g.state()), x = Number(g.translationInView_(stage)[0]); if (state === 1) { held = opaque(); return; } if (held === null) return;
  if (state === 2) { const value = Math.round(Math.min(100, Math.max(0, held + x / 1.8))); slid = { value, base: setting() }; stain(); if (buttons.length) name(1, value + " %"); return; }
  held = null; if (buttons.length) name(1, both ? 10 : 9); if (slid && folder) bytesOf(JSON.stringify(slid)).writeToFile_atomically_(GLASS, true);
}
function slides(v) { const g = cls("UIPanGestureRecognizer").alloc().initWithTarget_action_(stage, "td_glass:"); g.setMaximumNumberOfTouches_(1); v.addGestureRecognizer_(g); }
function shine(s) {                              // a soft light around the screen while this is open
  const v = cls("UIView").alloc().initWithFrame_([0, 0, ...s]), D = 16, [W, H] = s; v.setUserInteractionEnabled_(false);
  for (const [frame, from, to, c] of [[[0, 0, D, H], [0, 0.5], [1, 0.5], [70, 130, 255]], [[W - D, 0, D, H], [1, 0.5], [0, 0.5], [255, 150, 90]], [[0, 0, W, D], [0.5, 0], [0.5, 1], [150, 110, 255]], [[0, H - D, W, D], [0.5, 1], [0.5, 0], [70, 200, 190]]]) {
    const g = cls("CAGradientLayer").layer(), near = ui(c, 0.55), far = ui(c, 0); g.setFrame_(frame); g.setStartPoint_(from); g.setEndPoint_(to); g.setColors_([near.CGColor(), far.CGColor()].map(x => x instanceof Address ? x : new Address(numberOf(x)))); v.layer().addSublayer_(g); }
  return v;
}
function open(scene, shot, s, o) {
  size = s; turned = o; at = { k: 1, x: s[0] / 2, y: s[1] / 2 }; ink = [255, 255, 255]; window = cls("UIWindow").alloc().initWithWindowScene_(scene); window.setWindowLevel_(1102); window.setBackgroundColor_(color("clearColor"));
  stage = Stage.alloc().initWithFrame_([0, 0, ...s]); stage.setTag_(TAG); stage.setClipsToBounds_(true); window.addSubview_(stage);
  page = cls("UIView").alloc().initWithFrame_([0, 0, ...s]); page.setClipsToBounds_(true); safe("border", () => page.layer().setBorderColor_(color("separatorColor").CGColor())); stage.addSubview_(page);
  still = cls("UIImageView").alloc().initWithFrame_([0, 0, ...s]); still.setImage_(shot.image); page.addSubview_(still); over = cls("UIView").alloc().initWithFrame_([0, 0, ...s]); page.addSubview_(over);
  const pinch = cls("UIPinchGestureRecognizer").alloc().initWithTarget_action_(stage, "td_pinch:"), pan = cls("UIPanGestureRecognizer").alloc().initWithTarget_action_(stage, "td_pan:"), twice = cls("UITapGestureRecognizer").alloc().initWithTarget_action_(stage, "td_whole:"); pan.setMaximumNumberOfTouches_(1); twice.setNumberOfTapsRequired_(2); for (const g of [pinch, pan, twice]) page.addGestureRecognizer_(g);
  safe("selection", () => { const rest = cls("UILongPressGestureRecognizer").alloc().initWithTarget_action_(stage, "td_rest:"); rest.setMinimumPressDuration_(0.35); page.addGestureRecognizer_(rest); page.addGestureRecognizer_(cls("UITapGestureRecognizer").alloc().initWithTarget_action_(stage, "td_tap:")); });
  glow = safe("light", () => shine(s)) || null; if (glow) stage.addSubview_(glow);
  glass = pane(); stage.addSubview_(glass); stain(); slides(glass);
  cross = cls("UIButton").buttonWithType_(0); cross.setTintColor_(ui(ink)); cross.setImage_forState_(cls("UIImage").systemImageNamed_withConfiguration_("xmark", cls("UIImageSymbolConfiguration").configurationWithPointSize_weight_(12, 7)), 0); cross.setAccessibilityLabel_(word(17)); cross.addTarget_action_forControlEvents_(stage, "td_close:", 64); stage.addSubview_(cross); slides(cross);
  spin = cls("UIActivityIndicatorView").alloc().initWithActivityIndicatorStyle_(100); spin.setColor_(ui(ink)); spin.startAnimating(); stage.addSubview_(spin);
  status = cls("UILabel").alloc().initWithFrame_([0, 0, 300, 30]); status.setFont_(cls("UIFont").boldSystemFontOfSize_(14)); status.setTextAlignment_(1); status.setAdjustsFontSizeToFitWidth_(true); paint(status); status.setText_(word(0)); stage.addSubview_(status);
  lay(); window.setHidden_(false);
  const mine = turn; after(0.02, () => { if (mine !== turn) return; pixels = safe("colours", () => sampler(shot.image, s)) || null; if (!pixels) return; ink = luma(middle([44, 32, 20, 10].flatMap(d => pixels(s[0] / 2 - 120, s[0] / 2 + 120, s[1] - d)))) > 140 ? [25, 25, 25] : [255, 255, 255]; stain(); if (status) { paint(status); spin.setColor_(ui(ink)); cross.setTintColor_(ui(ink)); } });
}
function say(text, last) { if (!status) return; status.setText_(text); if (!last) return; spin.setHidden_(true); const mine = turn, later = () => after(2.5, () => { if (mine !== turn) return; if (picked) later(); else close(); }); later(); }       // (not while text is being selected)
function finished() {
  spin.stopAnimating(); spin.setHidden_(true); status.setHidden_(true); buttons = [button(word(5), "td_swap:"), button(word(9), "td_both:"), button(word(7), "td_copy:")];
  by = cls("UILabel").alloc().initWithFrame_([0, 0, 200, 14]); by.setText_(word(used.size > 1 ? 14 : used.has("Apple") ? 12 : 13)); by.setTextAlignment_(1); by.setFont_(cls("UIFont").systemFontOfSize_(9)); paint(by); stage.addSubview_(by); lay();
}

// ---- both pictures, side by side ---- two fingers make them larger
const GAP = 12, name = (i, n) => buttons[i].setTitle_forState_(typeof n === "number" ? word(n) : n, 0);
// Draws layers into a picture. iOS calls the function at once, while the message is still on its way.
function drawn(w, h, layers) { return cls("UIGraphicsImageRenderer").alloc().initWithSize_([w, h]).imageWithActions_(callback(() => { const at = new Address(C("UIGraphicsGetCurrentContext")); for (const l of layers) l.renderInContext_(at); })); }
function compare() {
  unpick();
  if (both) { both.removeFromSuperview(); both = sheet = null; buttons[0].setHidden_(false); name(1, 9); name(2, 7); lay(); return; }
  const [w, h] = size, hidden = over.isHidden(); over.setHidden_(false); let image; try { image = drawn(w, h, [still.layer(), over.layer()]); } finally { over.setHidden_(hidden); } if (!image) throw new Error("no picture of the translation");
  const wide = w * 2 + GAP, fit = Math.min((w - 24) / wide, (h - 200) / h); sheet = cls("UIView").alloc().initWithFrame_([0, 0, wide, h]);
  [still.image(), image].forEach((x, i) => { const v = cls("UIImageView").alloc().initWithFrame_([i * (w + GAP), 0, w, h]); v.setImage_(x); sheet.addSubview_(v); });
  at = { k: 1, x: w / 2, y: h / 2 }; both = cls("UIScrollView").alloc().initWithFrame_([0, 0, w, h]); both.setBackgroundColor_(ui(shade())); both.setContentInsetAdjustmentBehavior_(2); both.setDelegate_(stage); both.addSubview_(sheet); both.setContentSize_([wide, h]); both.setMinimumZoomScale_(fit); both.setMaximumZoomScale_(2); both.setZoomScale_(fit);
  const top = Math.max(0, (h - h * fit) / 2 - 10), left = Math.max(0, (w - wide * fit) / 2); both.setContentInset_([top, left, top, left]); both.setContentOffset_([-left, -top]); stage.insertSubview_belowSubview_(both, glass);
  buttons[0].setHidden_(true); name(1, 10); name(2, 11); lay();
}
function copy() {
  if (picked) { take(); return; }
  const board = cls("UIPasteboard").generalPasteboard(); if (!both) board.setString_(result.map(p => p.to).join("\n")); else { const b = sheet.bounds(), image = drawn(b[2], b[3], [sheet.layer()]); if (!image) throw new Error("no picture"); board.setImage_(image); }
  name(2, 8);
}
// What is seen is a still picture: it goes when the phone is turned, folded or locked. Over the whole screen it also goes when another app comes to the front; a card stays.
function watch(mine, o, s, scene, was) {
  after(0.4, () => { if (mine !== turn) return; const now = front(), same = safe("watch", () => { const now = sceneNow(); return !locked() && !!now && !!now.isEqual_(scene) && orientation() === o && sizeOf(now.screen().bounds()).every((x, i) => x === s[i]); }) && (now === was || at.k < 1); if (!same) close(); else watch(mine, o, s, scene, now); });
}
function show() {
  if (window) { close(); return; } if (locked()) { log("the phone is locked"); return; }
  const scene = sceneNow(); if (!scene) { log("no scene"); return; } const screen = scene.screen(), s = sizeOf(screen.bounds()), o = orientation(), shot = picture(screen, s, o), mine = ++turn; open(scene, shot, s, o); watch(mine, o, s, scene, front());
  read(shot, s, lines => { if (mine !== turn) return;
    const list = paragraphs(lines), engine = String(pref("engine")); log(lines.length + " lines, " + list.length + " paragraphs"); if (!list.length) { say(word(2), true); return; } say(word(1)); page_ = list;
    // the writing takes a while: a few at a time, so that SpringBoard does not stand still
    const todo = []; let writing = false, over_ = null; const write = () => { if (mine !== turn) return; for (const p of todo.splice(0, 5)) safe("label", () => label(p)); if (todo.length) after(0.02, write); else { writing = false; if (over_) over_(); } };
    const put = (p, to, who) => { p.to = to; if (!to || to.toLowerCase() === p.text.toLowerCase()) return; used.add(who); result.push(p); todo.push(p); if (!writing) { writing = true; after(0.02, write); } };
    const end = n => { over_ = () => { if (result.length) finished(); else say(typeof n === "string" ? n : word(n), true); }; if (!writing) over_(); };
    const google = rest => { const parts = batches(rest), next = i => { if (i === parts.length) { end(4); return; }
      translate(parts[i].map(p => p.text), mine, out => { if (!out) { end(3); return; } parts[i].forEach((p, k) => put(p, out[k], "Google")); next(i + 1); }); }; next(0); };
    if (engine === "Only Google") { google(list); return; }
    apple(list.map(p => p.text), mine, (out, missing) => {
      if (out) list.forEach((p, k) => { if (out[k]) put(p, out[k], "Apple"); }); const rest = out ? list.filter((p, k) => !out[k]) : list; log("Apple: " + (out ? list.length - rest.length + " of " + list.length : "no answer, jinsb-Duo is not running or not injected") + (missing.length ? ", not downloaded: " + missing.join(", ") : ""));
      if (!rest.length) end(4); else if (engine === "Only Apple") end(!out ? 15 : missing.length ? word(16) + missing.join(", ") : 4); else google(rest);
    });
  });
}
// ---- 6. selecting text ---- as in Photos: a finger that rests on a word, or two taps, selects it; the two ends can be pulled, over lines and paragraphs.
// The same in the original and in the translation. block: a paragraph as it is seen now; row: a line of it; cells: from where to where each letter goes.
// A place in the text is { b: block, r: row, i: before which letter }.
let groups_ = [], blocks = [], picked = null, marks = null, bars = [], ends_ = [], bubble = null, pull_ = null, first_ = null;
const BLUE = [0, 122, 255], order = (p, q) => p.b - q.b || p.r - q.r || p.i - q.i, wideness = c => WIDE.test(c) ? 1 : /[iljt.,:;'|! ]/.test(c) ? 0.3 : /[A-Z@mwMW]/.test(c) ? 0.72 : 0.54;
function spread(text, x0, x1) { const list = [...text], all = list.reduce((n, c) => n + wideness(c), 0) || 1, out = []; let x = x0; for (const c of list) { const to = x + (x1 - x0) * wideness(c) / all; out.push([x, to]); if (c.length > 1) out.push([to, to]); x = to; } return out; }
// A line of the picture: Vision knows where each word is, the letters in it are estimated.
function cellsOf(row) {
  if (row.cells) return row.cells; const { text, x, w, line } = row, guess = spread(text, x, x + w); row.cells = guess; if (!line || !line.best) return guess;
  safe("letters", () => { const cells = guess.slice(); let n = 0;
    for (const m of text.matchAll(/[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]|[^\s\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]+/g)) {
      if (++n > 80) return; const seen = line.best.boundingBoxForRange_error_([line.lead + m.index, m[0].length], null); if (!seen) return; const b = seen.boundingBox(), from = b[0] * size[0], to = from + b[2] * size[0], about = guess[m.index + m[0].length - 1][1] - guess[m.index][0];
      if (!(to > from) || to - from > about * 1.8 + 8 || from < x - 8 || to > x + w + 8) return; spread(m[0], from, to).forEach((c, k) => { cells[m.index + k] = c; }); }
    for (let i = 0; i < cells.length; i++) if (/\s/.test(text[i])) cells[i] = [i ? cells[i - 1][1] : x, Math.max(i ? cells[i - 1][1] : x, i + 1 < cells.length ? cells[i + 1][0] : x + w)];
    if (cells.every((c, i) => !i || c[0] >= cells[i - 1][0] - 2)) row.cells = cells; });
  return row.cells;
}
// A paragraph of the translation: set once more by TextKit, as the label sets it, to learn where its lines break and where each letter is.
function setOut(text, { f, font, align }) {
  const rows = safe("letters", () => {
    const store = cls("NSTextStorage").alloc().initWithString_(text), manager = cls("NSLayoutManager").alloc().init(), room = cls("NSTextContainer").alloc().initWithSize_([f[2] + 0.5, 100000]), out = []; room.setLineFragmentPadding_(0); manager.addTextContainer_(room); store.addLayoutManager_(manager); store.addAttribute_value_range_("NSFont", font, [0, text.length]);
    let row = null, i = 0; for (const c of text) { const [x, y, w, h] = manager.boundingRectForGlyphRange_inTextContainer_(manager.glyphRangeForCharacterRange_actualCharacterRange_([i, c.length], null), room); if (!(h >= 0)) return null; if (!row || y > row.y + row.h / 2) out.push(row = { text: "", x: 0, y, w: 0, h, cells: [], sep: "" }); row.text += c; row.cells.push([x, x + w]); if (c.length > 1) row.cells.push([x + w, x + w]); if (c.trim()) row.w = Math.max(row.w, x + w); i += c.length; }
    return out;
  });
  const list = rows && rows.length ? rows : [{ text, x: 0, y: 0, w: f[2], h: f[3], cells: spread(text, 0, f[2]), sep: "" }], last = list[list.length - 1], top = f[1] + (f[3] - last.y - last.h) / 2;
  for (const r of list) { const dx = f[0] + (align === 1 ? (f[2] - r.w) / 2 : align === 2 ? f[2] - r.w : 0); r.x = dx; r.y += top; r.cells = r.cells.map(([a, b]) => [dx + Math.min(a, r.w), dx + Math.min(b, r.w)]); } return list;
}
function gather() {                              // what can be read now, in the order of reading
  const left = groups_.slice().sort((a, b) => a.y - b.y), out = []; while (left.length) { const a = left[0], beside = left.filter(p => p === a || p.y < a.y + a.line * 0.6); beside.sort((p, q) => p.x - q.x).forEach(p => { out.push(p); left.splice(left.indexOf(p), 1); }); }
  blocks = out.map(p => { if (p.spot && !over.isHidden()) { const f = p.spot.f; let rows = null; return { f, get rows() { return rows = rows || setOut(p.to, p.spot); }, get known() { return !!rows; } }; }
    const rows = p.rows.map(r => r.line || r).map((l, i, all) => { const next = all[i + 1], a = l.text[l.text.length - 1]; return { text: l.text, x: l.x, y: l.y, w: l.w, h: l.h, line: l, sep: !next || WIDE.test(a) && WIDE.test(next.text[0]) ? "" : " " }; }); return { f: [p.x, p.y, p.w, p.h], rows, known: true }; });
}
const off = (x, y, [a, b, w, h]) => Math.hypot(Math.max(a - x, 0, x - a - w), Math.max(b - y, 0, y - b - h)), nearest = (list, far) => list.reduce((best, v, i) => { const d = far(v); return d < best[0] ? [d, i] : best; }, [Infinity, -1]);
function placeAt(x, y) {
  const [far, b] = nearest(blocks, k => off(x, y, k.f)); if (b < 0) return null; const rows = blocks[b].rows, r = nearest(rows, k => off(x, y, [k.x, k.y, k.w, k.h]))[1], cells = cellsOf(rows[r]), text = rows[r].text;
  let i = cells.findIndex(c => x < (c[0] + c[1]) / 2); if (i < 0) i = cells.length; if (i < text.length && /[\udc00-\udfff]/.test(text[i])) i++; const on = cells.findIndex(c => x < c[1]); return { b, r, i, far, on: on < 0 ? text.length - 1 : on };
}
function wordAt({ b, r, on }) {
  const text = blocks[b].rows[r].text; while (on > 0 && /\s/.test(text[on])) on--; let from = on, to = on + 1; const list = typeof Intl !== "undefined" && Intl.Segmenter ? [...new Intl.Segmenter(undefined, { granularity: "word" }).segment(text)].map(s => [s.index, s.index + s.segment.length]) : [...text.matchAll(/[\p{L}\p{N}_'’]+|\s+|[^\p{L}\p{N}\s]/gu)].map(m => [m.index, m.index + m[0].length]);
  for (const [a, z] of list) if (on >= a && on < z) { from = a; to = z; } return [{ b, r, i: from }, { b, r, i: to }];
}
const edge = (p, end) => { const row = blocks[p.b].rows[p.r], cells = cellsOf(row); return { x: end ? p.i ? cells[p.i - 1][1] : row.x : p.i < cells.length ? cells[p.i][0] : row.x + row.w, y: row.y, h: row.h }; };
function chosen() {
  if (!picked) return ""; const [p, q] = picked; let out = "";
  for (let b = p.b; b <= q.b; b++) { const rows = blocks[b].rows, from = b === p.b ? p.r : 0, to = b === q.b ? q.r : rows.length - 1; for (let r = from; r <= to; r++) { const t = rows[r].text; out += t.slice(b === p.b && r === p.r ? p.i : 0, b === q.b && r === q.r ? q.i : t.length) + (r < to ? rows[r].sep : ""); } if (b < q.b) out += "\n"; } return out.trim();
}
function areas() {
  const [p, q] = picked, out = [];
  for (let b = p.b; b <= q.b; b++) { const k = blocks[b]; if (b > p.b && b < q.b && !k.known) { out.push(k.f); continue; }
    k.rows.forEach((row, r) => { const lo = b === p.b ? r - p.r : 1, hi = b === q.b ? q.r - r : 1; if (lo < 0 || hi < 0) return; const from = lo ? row.x : edge(p, false).x, to = hi ? row.x + row.w : edge(q, true).x; if (to > from) out.push([from, row.y, to - from, row.h]); }); }
  return out;
}
const box_ = (c, alpha) => { const v = cls("UIView").alloc().initWithFrame_([0, 0, 1, 1]); v.setBackgroundColor_(ui(c, alpha)); marks.addSubview_(v); return v; };
function mark() {                                // (the sizes of the handles stay the same while the page is larger or smaller)
  if (!picked) return; if (!marks) { marks = cls("UIView").alloc().initWithFrame_([0, 0, ...size]); marks.setUserInteractionEnabled_(false); page.addSubview_(marks); }
  const k = at.k, list = areas(); list.forEach((f, i) => { if (!bars[i]) { bars[i] = box_(BLUE, 0.3); bars[i].layer().setCornerRadius_(2); } bars[i].setFrame_([f[0] - 1, f[1], f[2] + 2, f[3]]); bars[i].setHidden_(false); }); bars.slice(list.length).forEach(v => v.setHidden_(true));
  if (!ends_.length) ends_ = [0, 1, 2, 3].map(() => box_(BLUE, 1)); const a = edge(picked[0], false), z = edge(picked[1], true), d = 11 / k, w = 2 / k;
  ends_[0].setFrame_([a.x - w, a.y - 1, w, a.h + 2]); ends_[1].setFrame_([a.x - w / 2 - d / 2, a.y - d, d, d]); ends_[2].setFrame_([z.x, z.y - 1, w, z.h + 2]); ends_[3].setFrame_([z.x + w / 2 - d / 2, z.y + z.h, d, d]); for (const i of [1, 3]) { ends_[i].layer().setCornerRadius_(d / 2); marks.bringSubviewToFront_(ends_[i]); }
}
function unpick() { picked = null; pull_ = first_ = null; if (marks) marks.removeFromSuperview(); marks = null; bars = []; ends_ = []; if (bubble) bubble.removeFromSuperview(); bubble = null; }
// The little menu over the selection, or under it where there is no room above.
function menu() {
  if (!picked) return; const W = 132, H = 36;
  if (!bubble) { bubble = cls("UIView").alloc().initWithFrame_([0, 0, W, H]); bubble.setBackgroundColor_(ui([44, 44, 48], 0.97)); const l = bubble.layer(); l.setCornerRadius_(10); l.setBorderWidth_(0.5); l.setBorderColor_(ui([255, 255, 255], 0.25).CGColor());
    [[7, "td_take:"], [18, "td_all:"]].forEach(([n, selector], i) => { const b = cls("UIButton").buttonWithType_(0), t = b.titleLabel(); t.setFont_(cls("UIFont").systemFontOfSize_(15)); t.setAdjustsFontSizeToFitWidth_(true); b.setTitle_forState_(word(n), 0); b.setTitleColor_forState_(ui([255, 255, 255]), 0); b.setFrame_([i * W / 2 + 4, 0, W / 2 - 8, H]); b.addTarget_action_forControlEvents_(stage, selector, 64); bubble.addSubview_(b); if (i) { const v = cls("UIView").alloc().initWithFrame_([W / 2, 8, 0.5, H - 16]); v.setBackgroundColor_(ui([255, 255, 255], 0.3)); bubble.addSubview_(v); } }); stage.addSubview_(bubble); }
  bubble.setHidden_(!!pull_ || !!first_ || !!grip); const a = edge(picked[0], false), z = edge(picked[1], true), k = at.k, card = isCard(), w = card ? size[0] * k : size[0], h = card ? size[1] * k : size[1], sx = x => (card ? w / 2 : at.x) + (x - size[0] / 2) * k, sy = y => (card ? h / 2 : at.y) + (y - size[1] / 2) * k;
  const middle_ = picked[0].b === picked[1].b && picked[0].r === picked[1].r ? (a.x + z.x) / 2 : a.x + W / 2 / k, over_ = sy(a.y) - H - 18, under = sy(z.y + z.h) + 18, top = over_ >= 8 ? over_ : Math.min(under, h - H - 60); bubble.setFrame_([Math.max(6, Math.min(w - W - 6, sx(middle_) - W / 2)), Math.max(8, top), W, H]);
}
function pick(x, y) { if (!over || both || !groups_.length) return false; unpick(); gather(); const p = placeAt(x, y); if (!p || p.far > 22 / at.k) return false; picked = wordAt(p); mark(); return true; }
function stretch(a, z, x, y) { const p = placeAt(x, y); if (!p) return; const next = order(p, a) < 0 ? [p, z] : order(p, z) > 0 ? [a, p] : [a, z]; if (order(next[0], picked[0]) || order(next[1], picked[1])) { picked = next; mark(); } }
function rest(g) {                               // the finger rests on a word, and may go on from there
  const state = Number(g.state()), [x, y] = g.locationInView_(page); if (state === 1) { if (pick(x, y)) first_ = picked; return; } if (!first_) return;
  if (state === 2) { stretch(first_[0], first_[1], x, y); return; } first_ = null; menu();
}
function pulled(g) {                             // true: the finger has one of the two ends
  const state = Number(g.state()); if (state === 1) pull_ = null; if (!picked || both || state !== 1 && !pull_) return false; const [x, y] = g.locationInView_(page);
  if (state === 1) { const [dx, dy] = g.translationInView_(page), spots = [edge(picked[0], false), edge(picked[1], true)], [far, i] = nearest(spots, (e => Math.min(Math.hypot(x - dx - e.x, y - dy - e.y), Math.hypot(x - dx - e.x, y - dy - e.y - e.h)))); if (far > 28 / at.k) return false; pull_ = { other: picked[1 - i], ox: spots[i].x - (x - dx), oy: spots[i].y + spots[i].h / 2 - (y - dy) }; menu(); return true; }
  if (state === 2) { const o = pull_.other, p = placeAt(x + pull_.ox, y + pull_.oy); if (p && order(p, o)) { const next = order(p, o) < 0 ? [p, o] : [o, p]; if (order(next[0], picked[0]) || order(next[1], picked[1])) { picked = next; mark(); } } return true; }
  pull_ = null; menu(); return true;
}
function tapped(g) { if (!picked) return; const [x, y] = g.locationInView_(page); if (areas().some(f => off(x, y, f) < 4)) menu(); else unpick(); }
function take() { const text = chosen(); if (!text) return; cls("UIPasteboard").generalPasteboard().setString_(text); log("copied " + text.length + " letters"); unpick(); if (buttons.length) { name(2, 8); const mine = turn; after(1.5, () => { if (mine === turn && buttons.length && !both) name(2, 7); }); } }
function all_() { if (!blocks.length) return; const b = blocks.length - 1, rows = blocks[b].rows, r = rows.length - 1; picked = [{ b: 0, r: 0, i: 0 }, { b, r, i: rows[r].text.length }]; mark(); menu(); }
const Stage = newClass("TranslateDuoStage", "UIView", {
  "td_close:": ["v24@0:8@16", () => close()],
  "td_swap:": ["v24@0:8@16", () => { if (!over || !buttons.length) return; safe("selection", unpick); const hide = !over.isHidden(); over.setHidden_(hide); name(0, hide ? 6 : 5); }],
  "td_copy:": ["v24@0:8@16", () => { if (buttons.length) safe("copy", copy); }],
  "td_both:": ["v24@0:8@16", () => { if (buttons.length) safe("both", compare); }],
  "td_pinch:": ["v24@0:8@16", (self, orig, g) => { if (window) safe("pinch", () => fingers(g, true)); }],
  "td_pan:": ["v24@0:8@16", (self, orig, g) => { if (window) safe("pan", () => { if (!pulled(g)) fingers(g, false); }); }],
  "td_rest:": ["v24@0:8@16", (self, orig, g) => { if (window) safe("selection", () => rest(g)); }],
  "td_tap:": ["v24@0:8@16", (self, orig, g) => { if (window) safe("selection", () => tapped(g)); }],
  "td_take:": ["v24@0:8@16", () => { if (window) safe("selection", take); }],
  "td_all:": ["v24@0:8@16", () => { if (window) safe("selection", all_); }],
  "td_glass:": ["v24@0:8@16", (self, orig, g) => { if (window) safe("glass", () => along(g)); }],
  "td_whole:": ["v24@0:8@16", (self, orig, g) => { if (!window || both) return; if (at.k === 1 && safe("selection", () => { const [x, y] = g.locationInView_(page); if (!pick(x, y)) return false; menu(); return true; })) return; at = { k: 1, x: size[0] / 2, y: size[1] / 2 }; settle(); }],
  "viewForZoomingInScrollView:": ["@24@0:8@16", () => sheet],
});
onPost(OPEN, () => { try { show(); } catch (e) { log("not shown: " + e); close(); } });
let was_ = setting(); const follow = () => { const n = setting(); if (n !== was_) { was_ = n; changed(); } };
onPrefs(() => { live = null; follow(); });
told_(LIVE, true); onPost(LIVE, () => { const n = told_(LIVE, true); if (!n) return; live = (n - 1) / 100; follow(); });
onSwitch(on => { if (!on) close(); });
