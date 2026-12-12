import json, subprocess
from concurrent.futures import ThreadPoolExecutor

rows = json.load(open("/downloads/films_modern_verified-6fe38a7c.json", encoding="utf-8"))

def sh(a):
    try:
        return subprocess.run(a, capture_output=True, text=True, timeout=20).stdout
    except Exception:
        return ""

def ok(vid):
    u = "https://www.youtube.com/oembed?format=json&url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D" + vid
    return sh(["curl", "-s", "-m", "15", "-o", "/dev/null", "-w", "%{http_code}", u]).strip() == "200"

with ThreadPoolExecutor(max_workers=16) as ex:
    oks = list(ex.map(lambda r: ok(r["video_id"]), rows))

GEN = [("Action", "أكشن"), ("Comedy", "كوميديا"), ("Horror", "رعب"), ("Thriller", "إثارة"), ("Drama", "دراما"),
       ("Sci-Fi", "خيال علمي"), ("Romance", "رومانسي"), ("Documentary", "وثائقي"), ("Animation", "أنيميشن"),
       ("Family", "عائلي"), ("Crime", "جريمة"), ("Adventure", "مغامرات"), ("Fantasy", "فانتازيا"), ("Mystery", "غموض")]

def genre_of(r):
    t = (r.get("yt_title") or "") + " " + (r.get("title_en") or "")
    for k, v in GEN:
        if k.lower() in t.lower():
            return v
    return "دراما"

kept, dropped = [], []
for r, good in zip(rows, oks):
    if not good:
        dropped.append(r["video_id"])
        continue
    cat = (r.get("category") or "").strip()
    kept.append({
        "id": "mod-" + r["video_id"], "kind": "film", "modern": True,
        "region": "ar" if cat == "عربي" else "intl",
        "ar": r.get("title_ar") or r.get("title_en") or "",
        "en": r.get("title_en") or "",
        "year": str(r.get("year") or ""),
        "genre": genre_of(r),
        "yt": r["video_id"],
        "dur": int((r.get("duration_minutes") or 0) * 60),
        "poster": "https://i.ytimg.com/vi/%s/hqdefault.jpg" % r["video_id"],
        "src": "https://www.youtube.com/channel/" + (r.get("channel_id") or ""),
        "srcName": r.get("channel_name") or "",
        "desc": "فيلم كامل من قناة رسمية على يوتيوب." + (" " + r["title_en"] if r.get("title_en") else ""),
        "lang": "ar" if cat == "عربي" else "en",
    })

kept.sort(key=lambda m: (-int(m["year"] or 0), m["ar"]))

p = "data.js"
obj = json.loads(open(p, encoding="utf-8").read().split("=", 1)[1].rstrip().rstrip(";"))
obj["modern"] = kept
open(p, "w", encoding="utf-8").write("const DATA = " + json.dumps(obj, ensure_ascii=False, indent=0) + ";\n")
json.dump({"kept": len(kept), "dropped": dropped}, open("modern_report.json", "w"), ensure_ascii=False)

print("فحص الأفلام الحديثة: إجمالي %d | شغال %d | اتشال %d" % (len(rows), len(kept), len(dropped)))
if dropped:
    print("اتشال:", ", ".join(dropped[:20]))
from collections import Counter
print("عربي", sum(1 for k in kept if k["region"] == "ar"), "| أجنبي", sum(1 for k in kept if k["region"] == "intl"))
print("سنين:", Counter(k["year"][:3] + "0s" for k in kept).most_common(6))
print("أنواع:", Counter(k["genre"] for k in kept).most_common(6))
