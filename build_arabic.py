import json, subprocess
from concurrent.futures import ThreadPoolExecutor
rows = json.load(open("/downloads/films_arabic_verified-ab1a174b.json", encoding="utf-8"))
def sh(a):
    try: return subprocess.run(a, capture_output=True, text=True, timeout=20).stdout
    except Exception: return ""
def ok(v):
    u = "https://www.youtube.com/oembed?format=json&url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D" + v
    return sh(["curl","-s","-m","15","-o","/dev/null","-w","%{http_code}",u]).strip() == "200"
with ThreadPoolExecutor(max_workers=12) as ex:
    oks = list(ex.map(lambda r: ok(r["video_id"]), rows))
kept, dropped = [], []
for r, good in zip(rows, oks):
    if not good:
        dropped.append(r["video_id"]); continue
    kept.append({"id":"ar-"+r["video_id"],"kind":"film","arabic":True,
        "ar": r.get("title_ar") or r.get("title_en") or "",
        "en": r.get("title_en") or "",
        "year": str(r.get("year") or ""),
        "genre": "عربي",
        "yt": r["video_id"],
        "dur": int((r.get("duration_minutes") or 0)*60),
        "poster": "https://i.ytimg.com/vi/%s/hqdefault.jpg" % r["video_id"],
        "src": "https://www.youtube.com/channel/" + (r.get("channel_id") or ""),
        "srcName": r.get("channel_name") or "",
        "desc": "فيلم عربي كامل من قناة رسمية على يوتيوب.",
        "lang": "ar"})
kept.sort(key=lambda m: -int(m["year"] or 0))
p="data.js"
obj=json.loads(open(p,encoding="utf-8").read().split("=",1)[1].rstrip().rstrip(";"))
obj["arabic"]=kept
open(p,"w",encoding="utf-8").write("const DATA = "+json.dumps(obj,ensure_ascii=False,indent=0)+";\n")
print("عربي: إجمالي %d | شغال %d | اتشال %d" % (len(rows), len(kept), len(dropped)))
