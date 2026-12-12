import json, subprocess
from concurrent.futures import ThreadPoolExecutor

rows = json.load(open("/downloads/films_classic_154-dcb5517b.json", encoding="utf-8"))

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

GM = {"fantasy": "فانتازيا", "comedy": "كوميديا", "drama": "دراما", "horror": "رعب", "thriller": "إثارة",
      "action": "أكشن", "romance": "رومانسي", "western": "غربي", "crime": "جريمة", "mystery": "غموض",
      "adventure": "مغامرات", "documentary": "وثائقي", "animation": "أنيميشن", "sci-fi": "خيال علمي",
      "family": "عائلي", "war": "حرب", "musical": "موسيقي", "film-noir": "نوار"}

p = "data.js"
obj = json.loads(open(p, encoding="utf-8").read().split("=", 1)[1].rstrip().rstrip(";"))
have = {f.get("yt") for f in obj["films"] if f.get("yt")}

added, dropped, dup = 0, [], 0
for r, good in zip(rows, oks):
    vid = r["video_id"]
    if vid in have:
        dup += 1
        continue
    if not good:
        dropped.append(vid)
        continue
    gs = [GM.get(g, "") for g in (r.get("genres") or []) if GM.get(g)]
    obj["films"].append({
        "id": "cl-" + vid, "kind": "film",
        "ar": r.get("title_ar") or r.get("title_en") or "",
        "en": r.get("title_en") or "",
        "year": str(r.get("year") or ""),
        "genre": gs[0] if gs else "كلاسيكي",
        "yt": vid,
        "dur": int((r.get("duration_minutes") or 0) * 60),
        "poster": "https://i.ytimg.com/vi/%s/hqdefault.jpg" % vid,
        "src": "https://www.youtube.com/results?search_query=" + (r.get("channel_name") or "").replace(" ", "+"),
        "srcName": r.get("channel_name") or "",
        "desc": "فيلم كلاسيكي كامل من قناة رسمية على يوتيوب." + (" " + r["title_en"] if r.get("title_en") else ""),
        "lang": "en",
    })
    have.add(vid)
    added += 1

open(p, "w", encoding="utf-8").write("const DATA = " + json.dumps(obj, ensure_ascii=False, indent=0) + ";\n")
print("كلاسيكي: إجمالي الملف %d | اتضاف %d | مكرر %d | اتشال %d | القسم بقى %d"
      % (len(rows), added, dup, len(dropped), len(obj["films"])))
if dropped:
    print("اتشال:", ", ".join(dropped[:10]))
