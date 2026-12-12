import json, re, subprocess
from concurrent.futures import ThreadPoolExecutor

m = json.load(open("/downloads/tunisian-series-map-0107dbce.json", encoding="utf-8"))
series = m["series"]
VALID = {"title", "title_word", "title_ep"}

def sh(a):
    try: return subprocess.run(a, capture_output=True, text=True, timeout=20).stdout
    except Exception: return ""
def ok(v):
    u = "https://www.youtube.com/oembed?format=json&url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D" + v
    return sh(["curl","-s","-m","15","-o","/dev/null","-w","%{http_code}",u]).strip() == "200"

# collect candidate episodes
cand = []   # (series_index, ep_no, video_id, dur, title)
for si, s in enumerate(series):
    for e in s.get("episodes", []):
        if e.get("number_source") not in VALID:
            continue
        mm = re.search(r"v=([\w-]{11})", (e.get("video_url") or e.get("embed_url") or ""))
        if not mm:
            continue
        cand.append((si, int(e.get("episode") or 0), mm.group(1), int(e.get("duration_seconds") or 0), (e.get("title") or "")[:70]))

with ThreadPoolExecutor(max_workers=32) as ex:
    oks = list(ex.map(lambda c: ok(c[2]), cand))

by_series = {}
bad = 0
for c, good in zip(cand, oks):
    if not good:
        bad += 1
        continue
    by_series.setdefault(c[0], []).append((c[1], c[2], c[3], c[4]))

obj = json.loads(open("data.js", encoding="utf-8").read().split("=", 1)[1].rstrip().rstrip(";"))
obj["series"] = [x for x in obj["series"] if not x.get("id", "").startswith(("ser-tn", "ser-tn2"))]

added = []
for si, eps in by_series.items():
    eps = sorted(set(eps))
    if len(eps) < 3:
        continue
    s = series[si]
    name = (s.get("series") or "").strip()
    ym = re.search(r"\((19|20)\d{2}\)", s.get("playlist_title") or "")
    obj["series"].append({
        "id": "ser-tn3-" + str(len(obj["series"]) + 1),
        "kind": "series", "ar": name, "en": "",
        "year": ym.group(0).strip("()") if ym else "",
        "genre": "مسلسل", "desc": "مسلسل تونسي — %d حلقة مرقّمة." % len(eps),
        "epcount": len(eps), "incomplete": bool(s.get("episodes_missing")), "season_total": len(eps),
        "poster": "https://i.ytimg.com/vi/%s/hqdefault.jpg" % eps[0][1],
        "src": m.get("channel_url", ""), "srcName": "التلفزة التونسية", "lang": "ar",
        "seasons": [{"s": 1, "eps": [{"n": n, "t": t or ("الحلقة %d" % n), "yt": v, "dur": d} for n, v, d, t in eps]}],
    })
    added.append((name, len(eps)))

open("data.js", "w", encoding="utf-8").write("const DATA = " + json.dumps(obj, ensure_ascii=False, indent=0) + ";\n")
print("candidates %d | dropped (oembed) %d | series %d | episodes %d" % (len(cand), bad, len(added), sum(a[1] for a in added)))
print("series total", len(obj["series"]), "| episodes total", sum(len(se["eps"]) for x in obj["series"] for se in x["seasons"]))
print("sample:", ", ".join("%s(%d)" % a for a in added[:6]))
