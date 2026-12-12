import json, subprocess
from concurrent.futures import ThreadPoolExecutor

rows = json.load(open("/downloads/series_v3-3f5e5503.json", encoding="utf-8"))

def sh(a):
    try:
        return subprocess.run(a, capture_output=True, text=True, timeout=20).stdout
    except Exception:
        return ""

def ok(vid):
    u = "https://www.youtube.com/oembed?format=json&url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D" + vid
    return sh(["curl", "-s", "-m", "15", "-o", "/dev/null", "-w", "%{http_code}", u]).strip() == "200"

jobs = []
for s in rows:
    for e in s["episodes"]:
        jobs.append((s["name"], e["ep"]))

def check(job):
    s = next(x for x in rows if x["name"] == job[0])
    e = next(x for x in s["episodes"] if x["ep"] == job[1])
    return ok(e["video_id"])

with ThreadPoolExecutor(max_workers=18) as ex:
    oks = list(ex.map(check, jobs))

okset = {(j[0], j[1]) for j, good in zip(jobs, oks) if good}
total_eps = len(jobs)

seen_key = set()
series = []
for s in rows:
    key = (s["name"].strip(), s.get("season") or 1)
    if key in seen_key:
        continue
    seen_key.add(key)
    eps = [e for e in s["episodes"] if (s["name"], e["ep"]) in okset]
    if not eps:
        continue
    eps.sort(key=lambda e: e["ep"])
    season_total = s.get("season_total_episodes") or len(s["episodes"])
    series.append({
        "id": "ser-" + str(len(series) + 1) + "-" + str(s.get("season") or 1),
        "kind": "series",
        "ar": s["name"],
        "en": s.get("name_en") or "",
        "year": str(s.get("year") or ""),
        "genre": "مسلسل",
        "desc": "موسم %s كامل — %d حلقة." % (s.get("season") or 1, len(eps)),
        "epcount": len(eps),
        "incomplete": len(eps) < season_total,
        "season_total": season_total,
        "poster": "https://i.ytimg.com/vi/%s/hqdefault.jpg" % eps[0]["video_id"],
        "src": s.get("channel_url") or "",
        "srcName": s.get("channel") or "",
        "lang": s.get("language") or "ar",
        "seasons": [{"s": s.get("season") or 1, "eps": [{"n": e["ep"], "t": "الحلقة %d" % e["ep"], "yt": e["video_id"], "dur": 0} for e in eps]}],
    })

# keep the existing archive.org series too
p = "data.js"
obj = json.loads(open(p, encoding="utf-8").read().split("=", 1)[1].rstrip().rstrip(";"))
existing = [s for s in obj["series"] if s["id"] == "Petticoat_Junction_Series"]
obj["series"] = series + existing

open(p, "w", encoding="utf-8").write("const DATA = " + json.dumps(obj, ensure_ascii=False, indent=0) + ";\n")
json.dump({"series": len(series), "episodes": sum(len(x["seasons"][0]["eps"]) for x in series),
           "dropped": total_eps - sum(len(x["seasons"][0]["eps"]) for x in series)},
          open("series_report.json", "w"), ensure_ascii=False)
print("مسلسلات: %d | حلقات فحصت: %d | حلقات شغالة: %d | اتشال: %d"
      % (len(series), total_eps, sum(len(x["seasons"][0]["eps"]) for x in series), total_eps - sum(len(x["seasons"][0]["eps"]) for x in series)))
print("ناقص:", [x["ar"] for x in series if x["incomplete"]])
print("من غير سنة:", [x["ar"] for x in series if not x["year"]])
