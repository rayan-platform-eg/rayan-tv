import json, re, subprocess, urllib.parse
from concurrent.futures import ThreadPoolExecutor

items = json.load(open("archive_slim.json", encoding="utf-8"))

def sh(a):
    try:
        return subprocess.run(a, capture_output=True, text=True, timeout=25).stdout
    except Exception:
        return ""

def yt_ok(vid):
    u = "https://www.youtube.com/oembed?format=json&url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D" + vid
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
    code = sh(["curl", "-s", "-L", "-m", "20", "-o", "/dev/null", "-w", "%{http_code}", u]).strip()
    return code in ("200", "206")

def check(it):
    v = it[5]
    if v.startswith("yt:"):
        return yt_ok(v[3:])
    if "archive.org" in v:
        return ia_ok(v)
    if v.startswith("http"):
        return loc_ok(v)
    return False

with ThreadPoolExecutor(max_workers=16) as ex:
    oks = list(ex.map(check, items))

kept = [it for it, ok in zip(items, oks) if ok]
dropped = len(items) - len(kept)
json.dump(kept, open("archive_slim.json", "w", encoding="utf-8"), ensure_ascii=False)
open("archive.js", "w", encoding="utf-8").write("window.ARCHIVE=" + json.dumps(kept, ensure_ascii=False, separators=(",", ":")) + ";\n")
print("total %d | kept %d | dropped %d" % (len(items), len(kept), dropped))
from collections import Counter
print("groups", Counter(k[6] for k in kept))
print("embeddable false", sum(1 for k in kept if k[7] == 0))
