import json, subprocess
from concurrent.futures import ThreadPoolExecutor

doc = json.load(open("/downloads/arabic-export-30766863.json", encoding="utf-8"))
rows = doc["items"] if isinstance(doc, dict) else doc
rows = [r for r in rows if "Victorian" not in (r.get("ar") or "")]

def sh(a):
    try: return subprocess.run(a, capture_output=True, text=True, timeout=20).stdout
    except Exception: return ""
def ok(v):
    u = "https://www.youtube.com/oembed?format=json&url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D" + v
    return sh(["curl","-s","-m","15","-o","/dev/null","-w","%{http_code}",u]).strip() == "200"

with ThreadPoolExecutor(max_workers=32) as ex:
    oks = list(ex.map(lambda r: ok(r["yt"]), rows))

obj = json.loads(open("data.js", encoding="utf-8").read().split("=", 1)[1].rstrip().rstrip(";"))
have = {m.get("yt") for m in obj["arabic"]}
KMAP = {"doc": "وثائقي", "film": "فيلم", "episode": "حلقة", "short": "قصير", "program": "برنامج"}
added, dropped, dup = 0, [], 0
for r, good in zip(rows, oks):
    vid = r["yt"]
    if vid in have:
        dup += 1; continue
    if not good:
        dropped.append(vid); continue
    obj["arabic"].append({
        "id": "ar-" + vid, "kind": "film", "arabic": True,
        "ar": r.get("ar") or "", "en": "",
        "year": str(r.get("year") or ""),
        "genre": KMAP.get(r.get("kind"), "عربي"),
        "yt": vid,
        "dur": int(r.get("duration_seconds") or 0),
        "poster": "https://i.ytimg.com/vi/%s/hqdefault.jpg" % vid,
        "src": "https://www.youtube.com/results?search_query=" + (r.get("channel") or "").replace(" ", "+"),
        "srcName": r.get("channel") or "",
        "desc": "من قناة عربية رسمية على يوتيوب.",
        "lang": "ar",
        "atype": r.get("kind") or "doc",
    })
    have.add(vid); added += 1

obj["arabic"].sort(key=lambda m: (-int(m["year"] or 0), m.get("ar") or ""))
open("data.js", "w", encoding="utf-8").write("const DATA = " + json.dumps(obj, ensure_ascii=False, indent=0) + ";\n")
print("عربي: ملف %d | اتضاف %d | مكرر %d | اتشال %d | الإجمالي %d" % (len(rows), added, dup, len(dropped), len(obj["arabic"])))
