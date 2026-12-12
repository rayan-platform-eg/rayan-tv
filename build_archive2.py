import json, glob, re, subprocess
from concurrent.futures import ThreadPoolExecutor

rows = []
for f in sorted(glob.glob("/tmp/cat4/batch-*.json")):
    d = json.load(open(f, encoding="utf-8"))
    rows.extend(d if isinstance(d, list) else d.get("items", []))

slim = []
for r in rows:
    u = r.get("source_url", "") or ""
    vid = ""
    m = re.search(r"youtube\.com/watch\?v=([\w-]{6,})", u)
    if m:
        vid = m.group(1)
    aud = ((r.get("languages") or {}).get("audio") or [""])
    lang = aud[0] if aud else ""
    pr = r.get("priority") or 3
    slim.append([r.get("title", "")[:110], r.get("year") or "", r.get("type") or "", lang,
                 int(r.get("duration_seconds") or 0),
                 ("yt:" + vid) if vid else u,
                 1 if pr == 1 else (2 if pr == 2 else 3),
                 1 if r.get("embeddable") else 0])

def sh(a):
    try:
        return subprocess.run(a, capture_output=True, text=True, timeout=25).stdout
    except Exception:
        return ""

def yt_ok(v):
    u = "https://www.youtube.com/oembed?format=json&url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D" + v
    return sh(["curl", "-s", "-m", "15", "-o", "/dev/null", "-w", "%{http_code}", u]).strip() == "200"

def ia_ok(u):
    m = re.match(r"https://archive\.org/(?:details|download)/([^/?#]+)", u)
    if not m:
        return False
    meta = sh(["curl", "-s", "-m", "20", "https://archive.org/metadata/" + m.group(1)])
    try:
        files = json.loads(meta).get("files", [])
    except Exception:
        return False
    return any(f.get("name", "").lower().endswith((".mp4", ".m4v", ".ogv", ".webm")) for f in files)

def loc_ok(u):
    return sh(["curl", "-s", "-L", "-m", "20", "-o", "/dev/null", "-w", "%{http_code}", u]).strip() in ("200", "206")

def check(it):
    v = it[5]
    if v.startswith("yt:"):
        return yt_ok(v[3:])
    if "archive.org" in v:
        return ia_ok(v)
    if v.startswith("http"):
        return loc_ok(v)
    return False

import os
CK = "/home/sandbox/site/.arch_ck.json"
cache = {}
if os.path.exists(CK):
    try:
        cache = json.load(open(CK))
    except Exception:
        cache = {}
todo = [i for i, it in enumerate(slim) if it[5] not in cache]
print("checking %d of %d (cached %d)" % (len(todo), len(slim), len(slim) - len(todo)))
def run_idx(i):
    return i, check(slim[i])
with ThreadPoolExecutor(max_workers=64) as ex:
    done = 0
    for i, good in ex.map(run_idx, todo):
        cache[slim[i][5]] = bool(good)
        done += 1
        if done % 250 == 0:
            json.dump(cache, open(CK, "w"))
            print("progress %d/%d" % (done, len(todo)), flush=True)
json.dump(cache, open(CK, "w"))
oks = [cache.get(it[5], False) for it in slim]

kept = [it for it, ok in zip(slim, oks) if ok or (it[7] == 0 and "loc.gov" in it[5])]
open("/home/sandbox/site/archive.js", "w", encoding="utf-8").write(
    "window.ARCHIVE=" + json.dumps(kept, ensure_ascii=False, separators=(",", ":")) + ";\n")
from collections import Counter
print("total %d | kept %d | dropped %d" % (len(slim), len(kept), len(slim) - len(kept)))
print("groups", Counter(k[6] for k in kept))
print("embeddable false", sum(1 for k in kept if k[7] == 0))
