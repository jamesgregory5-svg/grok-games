#!/usr/bin/env python3
"""Merge forced channels into channels.json if their RSS works."""
import json, re, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
CHANNELS = ROOT / "channels.json"
FORCED = ROOT / "forced-channels.json"
UA = "GrokGamesFeed/1.19.3 (https://github.com/jamesgregory5-svg/grok-games)"

def rss_ok(cid):
    url = f"https://www.youtube.com/feeds/videos.xml?channel_id={cid}"
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=20) as res:
            body = res.read().decode("utf-8", "replace")
        return res.status == 200 and "<feed" in body, body
    except Exception as e:
        return False, str(e)

def main():
    channels = json.loads(CHANNELS.read_text()) if CHANNELS.exists() else []
    forced = json.loads(FORCED.read_text())
    by_id = {c["id"]: c for c in channels}
    added, kept, failed = [], [], []
    for ch in forced:
        ok, body = rss_ok(ch["id"])
        title = ""
        if ok:
            m = re.search(r"<feed[\s\S]*?<title>([^<]+)</title>", body)
            title = m.group(1) if m else ""
            if title:
                ch = dict(ch)
                ch["name"] = title
        if not ok:
            failed.append((ch["handle"], ch["id"], body[:200]))
            continue
        if ch["id"] in by_id:
            # Keep existing, but mark forced and preserve category if we set one
            by_id[ch["id"]]["forced"] = True
            by_id[ch["id"]]["category"] = ch["category"]
            if title:
                by_id[ch["id"]]["name"] = title
            kept.append(by_id[ch["id"]]["name"])
        else:
            channels.append(ch)
            by_id[ch["id"]] = ch
            added.append(ch["name"])
    channels.sort(key=lambda c: (c.get("category",""), -int(c.get("subs") or 0), c.get("name","").lower()))
    CHANNELS.write_text(json.dumps(channels, indent=2) + "\n")
    print(f"channels={len(channels)} added={added} updated={kept} failed={failed}")

if __name__ == "__main__":
    main()
