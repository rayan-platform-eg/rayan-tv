#!/usr/bin/env python3
"""Pre-publish health check: every item must actually load/embed."""
import json, re, subprocess, sys, urllib.parse
from concurrent.futures import ThreadPoolExecutor

def sh(args):
    try:
        r = subprocess.run(args, capture_output=True, text=True, timeout=25)
        return r.stdout
    except Exception:
        return ""

def yt_ok(vid):
    u = "https://www.youtube.com/oembed?format=json&url=" + \
        "https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D" + vid
    out = sh(["curl", "-s", "-m", "15", "-o", "/dev/null", "-w", "%{http_code}", u])
    return out.strip() == "200"

def archive_ok(u):
    m = re.match(r"https://archive\.org/download/([^/]+)/(.+)", u)
    if not m:
        return url_ok(u)
    ident = m.group(1)
    path = urllib.parse.unquote(m.group(2))
    meta = sh(["curl", "-s", "-m", "20", "https://archive.org/metadata/" + ident])
    try:
        files = {f["name"] for f in json.loads(meta).get("files", [])}
    except Exception:
        return False
    return path in files

def url_ok(u):
    out = sh(["curl", "-s", "-L", "-m", "25", "-o", "/dev/null",
              "-w", "%{http_code} %{content_type}", "-r", "0-1024", u])
    parts = out.strip().split()
    if len(parts) < 2:
        return False
    code, ctype = parts[0], parts[1]
    return code in ("200", "206") and ("video" in ctype or "octet-stream" in ctype)

def load():
    src = open("data.js", encoding="utf-8").read().split("=", 1)[1].rstrip().rstrip(";")
    return json.loads(src)

def main():
    d = load()
    jobs = []  # (kind, id, checker-arg, is_yt)
    for c in d["channels"]:
        vid = c.get("vid") or c.get("yt")
        if vid:
            jobs.append(("channel", c["id"], vid, True))
    for f in d["films"]:
        if f.get("yt"):
            jobs.append(("film", f["id"], f["yt"], True))
        elif f.get("url"):
            jobs.append(("film", f["id"], f["url"], False))
    for m in d.get("modern", []):
        if m.get("yt"):
            jobs.append(("modern", m["id"], m["yt"], True))
    for p in d.get("picks", []):
        if p.get("url"):
            jobs.append(("pick", p["id"], p["url"], False))
    for s in d["series"]:
        for season in s.get("seasons", []):
            for e in season["eps"]:
                if e.get("yt"):
                    jobs.append(("episode", s["id"] + "#s%d e%d" % (season["s"], e["n"]), e["yt"], True))
                elif e.get("url"):
                    jobs.append(("episode", s["id"] + "#s%d e%d" % (season["s"], e["n"]), e["url"], False))

    def run(job):
        kind, iid, arg, is_yt = job
        if is_yt:
            ok = yt_ok(arg)
        elif "archive.org/download/" in arg:
            ok = archive_ok(arg)
        else:
            ok = url_ok(arg)
        return (kind, iid, ok)

    with ThreadPoolExecutor(max_workers=28) as ex:
        results = list(ex.map(run, jobs))

    bad = [{"kind": k, "id": i} for k, i, ok in results if not ok]
    ok_count = len(results) - len(bad)
    report = {
        "checked_at": __import__("datetime").datetime.now().isoformat(timespec="seconds"),
        "total": len(results),
        "ok": ok_count,
        "bad_count": len(bad),
        "bad": bad,
    }
    # persist into data.js so the UI can hide broken items
    d["health"] = {"bad": [b["id"] for b in bad if "#" not in b["id"]], "checked_at": report["checked_at"]}
    open("data.js", "w", encoding="utf-8").write(
        "const DATA = " + json.dumps(d, ensure_ascii=False, indent=0) + ";\n")
    open("health.json", "w", encoding="utf-8").write(json.dumps(report, ensure_ascii=False, indent=1))

    print("=== فحص المحتوى قبل النشر ===")
    print("الإجمالي: %d | شغال: %d | معطّل: %d" % (report["total"], report["ok"], report["bad_count"]))
    for b in bad[:40]:
        print("  معطّل: [%s] %s" % (b["kind"], b["id"]))
    if len(bad) > 40:
        print("  ... و%d عنصر كمان" % (len(bad) - 40))
    print("==============================")
    return 0

if __name__ == "__main__":
    sys.exit(main())
