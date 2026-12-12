import json, subprocess, re
from concurrent.futures import ThreadPoolExecutor

def sh(a):
    try: return subprocess.run(a, capture_output=True, text=True, timeout=20).stdout
    except Exception: return ""
def ok(v):
    u = "https://www.youtube.com/oembed?format=json&url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D" + v
    return sh(["curl","-s","-m","15","-o","/dev/null","-w","%{http_code}",u]).strip() == "200"

GM = {"fantasy":"فانتازيا","comedy":"كوميديا","drama":"دراما","horror":"رعب","thriller":"إثارة","action":"أكشن",
      "romance":"رومانسي","western":"غربي","crime":"جريمة","mystery":"غموض","adventure":"مغامرات",
      "documentary":"وثائقي","animation":"أنيميشن","sci-fi":"خيال علمي","family":"عائلي","war":"حرب",
      "musical":"موسيقي","film-noir":"نوار","tv movie":"فيلم تلفزيوني"}

obj = json.loads(open("data.js", encoding="utf-8").read().split("=", 1)[1].rstrip().rstrip(";"))
modern = obj["modern"]; classic = obj["films"]
mvids = {m.get("yt") for m in modern}
cids = {f.get("yt") for f in classic}
mkeys = {(m.get("ar") or "").strip().lower() + "|" + str(m.get("year")) for m in modern}
ckeys = {(f.get("ar") or "").strip().lower() + "|" + str(f.get("year")) for f in classic}

def genre_from(t):
    tl = (t or "").lower()
    for k, v in GM.items():
        if k in tl:
            return v
    return "دراما"

jobs = []
md = json.load(open("/downloads/films_modern_delta-8fdfe23c.json", encoding="utf-8"))
cd = json.load(open("/downloads/films_classic_delta-23e63104.json", encoding="utf-8"))
allrows = [("modern", r) for r in md] + [("classic", r) for r in cd]
with ThreadPoolExecutor(max_workers=16) as ex:
    oks = list(ex.map(lambda kr: ok(kr[1]["video_id"]), allrows))

added_m = added_c = dup = dropped = 0
dropped_ids = []
for (kind, r), good in zip(allrows, oks):
    vid = r["video_id"]
    title = (r.get("title_ar") or r.get("title_en") or "").strip()
    key = title.lower() + "|" + str(r.get("year") or "")
    if kind == "modern":
        if vid in mvids or key in mkeys:
            dup += 1; continue
    else:
        if vid in cids or key in ckeys:
            dup += 1; continue
    if not good:
        dropped += 1; dropped_ids.append(vid); continue
    item = {
        "id": ("mod-" if kind == "modern" else "cl-") + vid,
        "kind": "film",
        "ar": title, "en": r.get("title_en") or "",
        "year": str(r.get("year") or ""),
        "genre": genre_from(r.get("yt_title") or r.get("title_en") or ""),
        "yt": vid,
        "dur": int((r.get("duration_minutes") or 0) * 60),
        "poster": "https://i.ytimg.com/vi/%s/hqdefault.jpg" % vid,
        "src": ("https://www.youtube.com/channel/" + r["channel_id"]) if r.get("channel_id") else "https://www.youtube.com/results?search_query=" + (r.get("channel_name") or "").replace(" ", "+"),
        "srcName": r.get("channel_name") or "",
        "desc": ("فيلم كامل من قناة رسمية على يوتيوب." if kind == "modern" else "فيلم كلاسيكي كامل من قناة رسمية على يوتيوب."),
        "lang": "ar" if (r.get("category") == "عربي") else "en",
    }
    if kind == "modern":
        item["modern"] = True
        item["region"] = "ar" if r.get("category") == "عربي" else "intl"
        modern.append(item); mvids.add(vid); mkeys.add(key); added_m += 1
    else:
        classic.append(item); cids.add(vid); ckeys.add(key); added_c += 1

modern.sort(key=lambda m: (-int(m.get("year") or 0), m.get("ar") or ""))

# tunisian series
tmap = json.load(open("/downloads/tunisian-series-map-113d777f.json", encoding="utf-8"))
tser = tmap["series"] if isinstance(tmap, dict) else tmap
VALID = {"title", "title_word"}
existing = {s["ar"].strip() for s in obj["series"]}
sadd = []; eps_added = 0; eps_skipped = 0
for s in tser:
    name = (s.get("series") or "").strip()
    if not name:
        continue
    eps = []
    for e in s.get("episodes", []):
        if e.get("number_source") not in VALID:
            eps_skipped += 1
            continue
        m = re.search(r"v=([\w-]{11})", e.get("video_url") or e.get("embed_url") or "")
        if not m:
            eps_skipped += 1; continue
        eps.append((int(e.get("episode") or 0), m.group(1), int(e.get("duration_seconds") or 0)))
    eps = sorted(set(eps))
    if len(eps) < 3:
        continue
    # replace earlier auto-built tunisian entry with the same name, else add
    obj["series"] = [x for x in obj["series"] if not (x.get("id", "").startswith("ser-tn-") and x["ar"].strip() == name)]
    existing.discard(name)
    obj["series"].append({
        "id": "ser-tn2-" + str(len(obj["series"]) + 1),
        "kind": "series", "ar": name, "en": "",
        "year": str(re.search(r"\((19|20)\d{2}\)", s.get("playlist_title") or "").group(0).strip("()")) if re.search(r"\((19|20)\d{2}\)", s.get("playlist_title") or "") else "",
        "genre": "مسلسل", "desc": "مسلسل تونسي — %d حلقة مرقّمة." % len(eps),
        "epcount": len(eps), "incomplete": False, "season_total": len(eps),
        "poster": "https://i.ytimg.com/vi/%s/hqdefault.jpg" % eps[0][1],
        "src": tmap.get("channel_url", "") if isinstance(tmap, dict) else "",
        "srcName": "التلفزة التونسية", "lang": "ar",
        "seasons": [{"s": 1, "eps": [{"n": n, "t": "الحلقة %d" % n, "yt": v, "dur": d} for n, v, d in eps]}],
    })
    sadd.append((name, len(eps))); eps_added += len(eps)

open("data.js", "w", encoding="utf-8").write("const DATA = " + json.dumps(obj, ensure_ascii=False, indent=0) + ";\n")
print("modern +%d | classic +%d | dup %d | dropped %d" % (added_m, added_c, dup, dropped))
if dropped_ids: print("dropped:", ", ".join(dropped_ids[:10]))
print("tunisian series added %d, episodes %d, skipped (playlist_order) %d" % (len(sadd), eps_added, eps_skipped))
print("series total", len(obj["series"]), "modern total", len(modern), "classic total", len(classic))
