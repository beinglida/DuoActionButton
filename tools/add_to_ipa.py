#!/usr/bin/env python3
# add_to_ipa.py <jinsb.ipa> <new.ipa> [stay.json]
# Puts the tweaks of this project into the source built into jinsb, so that they can be installed there without a web server.
# Nothing is compiled. The signature is taken away: the new IPA has to be signed again, with a tool that keeps arm64e.
# stay.json: also replaces the scripts of jinsb's own tweaks (made by jinsb's tools/make_stay.py).
import json, os, subprocess, sys, tempfile, zipfile
if len(sys.argv) not in (3, 4): sys.exit(__doc__ or 'usage: add_to_ipa.py <jinsb.ipa> <new.ipa> [stay.json]')
src, dst = sys.argv[1:3]; stay = open(sys.argv[3], 'rb').read() if len(sys.argv) == 4 else None
if os.path.abspath(src) == os.path.abspath(dst): sys.exit('the new IPA needs another name')
here = os.path.dirname(os.path.abspath(__file__))
with tempfile.TemporaryDirectory() as t:
    f = os.path.join(t, 'own.json'); subprocess.run([sys.executable, os.path.join(here, 'make_source.py'), os.path.join(here, '..'), '--inline', f], check=True, stdout=subprocess.DEVNULL)
    own = json.load(open(f, encoding='utf-8'))['packages']
done = 0
with zipfile.ZipFile(src) as a, zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED) as b:
    for i in a.infolist():
        if '/_CodeSignature/' in i.filename or i.filename.endswith('.app/embedded.mobileprovision'): continue
        d = a.read(i)
        if i.filename.endswith('.app/default_source.json'):
            s = json.loads(d); ids = {p['id'] for p in own}; s['packages'] = own + [p for p in s['packages'] if p['id'] not in ids]
            d = json.dumps(s, ensure_ascii=False, indent=1).encode('utf-8'); done += 1
        if stay and i.filename.endswith('.app/stay.json'): d = stay
        b.writestr(i, d, zipfile.ZIP_DEFLATED)
if done != 1: os.remove(dst); sys.exit('this is not an IPA of jinsb')
print(f'{dst}: with {", ".join(p["name"] + " " + p["version"] for p in own)}; sign it before installing')
