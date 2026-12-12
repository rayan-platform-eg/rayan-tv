import json, subprocess
from concurrent.futures import ThreadPoolExecutor

def sh(a):
    try: return subprocess.run(a, capture_output=True, text=True, timeout=20).stdout
    except Exception: return ""
def ok(v):
    u = "https://www.youtube.com/oembed?format=json&url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D" + v
    return sh(["curl","-s","-m","15","-o","/dev/null","-w","%{http_code}",u]).strip() == "200"

GEN = [("Action","أكشن"),("Comedy","كوميديا"),("Horror","رعب"),("Thriller","إثارة"),("Drama","دراما"),
       ("Sci-Fi","خيال علمي"),("Romance","رومانسي"),("Documentary","وثائقي"),("Animation","أنيميشن"),
       ("Family","عائلي"),("Crime","جريمة"),("Adventure","مغامرات"),("Fantasy","فانتازيا"),("Mystery","غموض")]
def genre_of(t):
    tl = (t or "").lower()
    for k, v in GEN:
        if k.lower() in tl:
            return v
    return "دراما"

# ---- modern: replace with the 839 reference file
mrows = json.load(open("/downloads/films_modern_verified-dbfad192.json", encoding="utf-8"))
with ThreadPoolExecutor(max_workers=32) as ex:
    moks = list(ex.map(lambda r: ok(r["video_id"]), mrows))
modern, mdrop, seen = [], 0, set()
for r, good in zip(mrows, moks):
    v = r["video_id"]
    if v in seen:
        continue
    seen.add(v)
    if not good:
        mdrop += 1; continue
    modern.append({"id": "mod-"+v, "kind": "film", "modern": True,
        "region": "ar" if (r.get("category") == "عربي") else "intl",
        "ar": r.get("title_ar") or r.get("title_en") or "", "en": r.get("title_en") or "",
        "year": str(r.get("year") or ""), "genre": genre_of(r.get("yt_title") or r.get("title_en")),
        "yt": v, "dur": int((r.get("duration_minutes") or 0)*60),
        "poster": "https://i.ytimg.com/vi/%s/hqdefault.jpg" % v,
        "src": "https://www.youtube.com/results?search_query=" + (r.get("channel_name") or "").replace(" ", "+"),
        "srcName": r.get("channel_name") or "",
        "desc": "فيلم كامل من قناة رسمية على يوتيوب.", "lang": "ar" if r.get("category")=="عربي" else "en"})
modern.sort(key=lambda m: (-int(m["year"] or 0), m["ar"]))

# ---- classic: merge catalog classic rows into existing
obj = json.loads(open("data.js", encoding="utf-8").read().split("=", 1)[1].rstrip().rstrip(";"))
classic = obj["films"]
have = {f.get("yt") for f in classic if f.get("yt")}
cat = [r for r in json.load(open("/downloads/movies_catalog-4f33e438.json", encoding="utf-8")) if r.get("section") == "classic"]
with ThreadPoolExecutor(max_workers=32) as ex:
    coks = list(ex.map(lambda r: ok(r["video_id"]), cat))
cadd, cdrop, cdup = 0, 0, 0
for r, good in zip(cat, coks):
    v = r["video_id"]
    if v in have:
        cdup += 1; continue
    if not good:
        cdrop += 1; continue
    matched = r.get("runtime_matched")
    dur = int((matched or 0) * 60) if matched else 0
    classic.append({"id": "cl-"+v, "kind": "film",
        "ar": r.get("title") or "", "en": r.get("title") or "",
        "year": str(r.get("year") or ""), "genre": (r.get("genre") or ["كلاسيكي"])[0] if r.get("genre") else "كلاسيكي",
        "yt": v, "dur": dur, "showDur": bool(matched),
        "poster": "https://i.ytimg.com/vi/%s/hqdefault.jpg" % v,
        "src": "https://www.youtube.com/results?search_query=" + (r.get("channel") or "").replace(" ", "+"),
        "srcName": r.get("channel") or "",
        "desc": "فيلم كلاسيكي كامل من قناة رسمية على يوتيوب.", "lang": "en"})
    have.add(v); cadd += 1

obj["modern"] = modern
open("data.js", "w", encoding="utf-8").write("const DATA = " + json.dumps(obj, ensure_ascii=False, indent=0) + ";\n")
print("modern: %d (dropped %d) | classic: +%d (dup %d, dropped %d) total %d"
      % (len(modern), mdrop, cadd, cdup, cdrop, len(classic)))
