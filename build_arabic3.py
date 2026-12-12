import json, subprocess
from concurrent.futures import ThreadPoolExecutor
rows = json.load(open("/downloads/films_arabic_final-33c9f9cb.json", encoding="utf-8"))
def sh(a):
    try: return subprocess.run(a, capture_output=True, text=True, timeout=20).stdout
    except Exception: return ""
def ok(v):
    u = "https://www.youtube.com/oembed?format=json&url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D" + v
    return sh(["curl","-s","-m","15","-o","/dev/null","-w","%{http_code}",u]).strip() == "200"
with ThreadPoolExecutor(max_workers=16) as ex:
    oks = list(ex.map(lambda r: ok(r["video_id"]), rows))
kept, dropped = [], []
seen = set()
for r, good in zip(rows, oks):
    v = r["video_id"]
    if v in seen:
        continue
    seen.add(v)
    if not good:
        dropped.append(v); continue
    vis = bool(r.get("duration_visible"))
    kept.append({"id": "ar-" + v, "kind": "film", "arabic": True,
        "ar": r.get("title_ar") or r.get("title_en") or "",
        "en": r.get("title_en") or "",
        "year": str(r.get("year") or ""),
        "genre": "عربي",
        "yt": v,
        "dur": int((r.get("duration_minutes") or 0) * 60) if vis else 0,
        "showDur": vis,
        "poster": "https://i.ytimg.com/vi/%s/hqdefault.jpg" % v,
        "src": "https://www.youtube.com/results?search_query=" + (r.get("channel_name") or "").replace(" ", "+"),
        "srcName": r.get("channel_name") or "",
        "desc": "فيلم عربي كامل من قناة رسمية على يوتيوب.",
        "lang": "ar"})
kept.sort(key=lambda m: -int(m["year"] or 0))
obj = json.loads(open("data.js", encoding="utf-8").read().split("=", 1)[1].rstrip().rstrip(";"))
obj["arabic"] = kept
open("data.js", "w", encoding="utf-8").write("const DATA = " + json.dumps(obj, ensure_ascii=False, indent=0) + ";\n")
print("أفلام عربية: %d | شغال %d | اتشال %d | بمدة %d | من غير مدة %d"
      % (len(rows), len(kept), len(dropped), sum(1 for k in kept if k["showDur"]), sum(1 for k in kept if not k["showDur"])))
