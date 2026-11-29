#!/usr/bin/env python3
"""Resolve handles, keep school-list candidates with 1M+ subs and working RSS."""
from __future__ import annotations

import json
import re
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CAND_PATH = Path(__file__).resolve().parent / "candidates.json"
OUT_PATH = Path(__file__).resolve().parent / "channels.json"
CACHE_PATH = Path("/tmp/yt-channel-cache.json")
UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
)

# Famous 1M+ IDs used only if the channel page hides sub counts.
KNOWN_IDS = {
    "dudeperfect": "UCRijo3ddMTht_IHyNSNXpNQ",
    "pgatour": "UCKwGZZMrhNYKzucCtTPY2Nw",
    "mlb": "UCoLrcjPV5PbUrUyXq5mjc_A",
    "nfl": "UCDVYQ4Zhbm3S2dlz7P1GBDg",
    "nba": "UCWJ2lWNubArHWmf3FIHbfcQ",
    "espn": "UCiWLfSweyRNmLpgEHekhoAg",
    "goodgood": "UCDVWBNM5HpSvo_wR4GeVvug",
    "rickshielspga": "UCFHZHhZaH7Rc_FOMIzUziJA",
    "granthorvatgolf": "UCLQs4NhoLcGqg1pLYkXxJIA",
    "golfdigest": "UCkMOtD7MMYs1H55XH6CkWEw",
    "usga": "UCsZsn_S93Zs8JOdKMRbklmg",
    "thedodo": "UCINb0wqPz-A0dV9nARjJlOQ",
    "markrober": "UCY1kMZp36IQSyNx_9h4mpCg",
    "veritasium": "UCHnyfMqiRRG1u-2MsSQLbXA",
    "natgeo": "UCpVm7bg6pXKo1Pr6k5kxG9A",
    "bbcearth": "UCwmZiChSryoWQCZMIQezgTg",
    "howridiculous": "UC5f5IV0Bf79YLp_p9nfInRA",
    "afv": "UC_zEzzq54Rm0iy7lmmZbCIg",
    "zachking": "UCq8DICunczvLuJJq414110A",
    "slomoguys": "UCm_xY9o_6KICHnnyNmfeXZQ",
    "theslowmoguys": "UCm_xY9o_6KICHnnyNmfeXZQ",
    "ncaa": "UC0nOdMq78X8ifkIxnIoqfHQ",
    "mlbnetwork": "UCnfdlSStduhKXE9Qp9-edsA",
    "golf": "UCqZYv-GOxZdfr4-1huwBBwA",
    "titleist": "UCyy8ULLDGSm16_EkXdIt4Gw",
    "taylormadegolf": "UClJO9jvaU5mvNuP-XTbhHGw",
    "peterfinchgolf": "UCZArXevqzklWNZN0w7hxxrQ",
}


def parse_subs(text: str | None) -> float:
    if not text:
        return 0.0
    t = (
        text.lower()
        .replace("subscribers", "")
        .replace("subscriber", "")
        .replace(",", "")
        .strip()
    )
    m = re.search(r"(\d+(?:\.\d+)?)\s*([kmb]|million|billion|thousand)?", t)
    if not m:
        return 0.0
    try:
        n = float(m.group(1))
    except ValueError:
        return 0.0
    u = (m.group(2) or "").lower()
    if u in ("k", "thousand"):
        n *= 1_000
    elif u in ("m", "million"):
        n *= 1_000_000
    elif u in ("b", "billion"):
        n *= 1_000_000_000
    return n


def fetch(url: str, timeout: int = 20, method: str = "GET") -> tuple[int, str, dict]:
    req = urllib.request.Request(
        url,
        method=method,
        headers={
            "User-Agent": UA,
            "Accept-Language": "en-US,en;q=0.9",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as res:
            data = res.read()
            try:
                text = data.decode("utf-8", "replace")
            except Exception:
                text = ""
            return res.status, text, dict(res.headers)
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", "replace") if e.fp else ""
        return e.code, body, dict(e.headers or {})
    except Exception as e:
        return 0, str(e), {}


def extract_profile(html: str, handle: str) -> dict:
    cid = None
    m = re.search(
        r'<link rel="canonical" href="https://www\.youtube\.com/channel/(UC[^"]+)"',
        html,
    )
    if m:
        cid = m.group(1)
    if not cid:
        m = re.search(r'"externalId":"(UC[^"]+)"', html)
        if m:
            cid = m.group(1)
    if not cid:
        m = re.search(r'"channelId":"(UC[^"]+)"', html)
        if m:
            cid = m.group(1)
    if not cid:
        known = KNOWN_IDS.get(handle.lower())
        if known:
            cid = known

    name = None
    m = re.search(r'property="og:title" content="([^"]+)"', html)
    if m:
        name = html_unescape(m.group(1)).replace(" - YouTube", "").strip()
    if not name:
        m = re.search(r'"name":"([^"]{1,80})","alternateName"', html)
        if m:
            name = html_unescape(m.group(1))

    subs_text = None
    for pat in (
        r'"subscriberCountText":\{"simpleText":"([^"]+)"\}',
        r'"subscriberCountText":\{"accessibility":\{"accessibilityData":\{"label":"([^"]+)"\}\}',
        r'"shortSubscriberCountText":\{"simpleText":"([^"]+)"\}',
        r'subscriberCountText":\{"simpleText":"([^"]+)"',
        r'([\d.,]+\s*(?:[KMB]|million|billion)?)\s+subscribers',
    ):
        m = re.search(pat, html, re.I)
        if m:
            subs_text = m.group(1)
            break
    return {"id": cid, "name": name, "subs_text": subs_text, "subs": parse_subs(subs_text)}


def html_unescape(s: str) -> str:
    return (
        s.replace("&#39;", "'")
        .replace("&quot;", '"')
        .replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
    )


def load_cache() -> dict:
    if CACHE_PATH.exists():
        try:
            return json.loads(CACHE_PATH.read_text())
        except Exception:
            return {}
    return {}


def save_cache(cache: dict) -> None:
    CACHE_PATH.write_text(json.dumps(cache))


def rss_ok(channel_id: str) -> tuple[bool, str]:
    url = f"https://www.youtube.com/feeds/videos.xml?channel_id={channel_id}"
    status, body, _ = fetch(url, timeout=20)
    if status == 200 and "<feed" in body and "<entry>" in body:
        title = re.search(r"<feed[\s\S]*?<title>([^<]+)</title>", body)
        return True, title.group(1) if title else ""
    if status == 200 and "<feed" in body:
        # Valid channel but no recent videos
        title = re.search(r"<feed[\s\S]*?<title>([^<]+)</title>", body)
        return True, title.group(1) if title else ""
    return False, f"rss-{status}"


def main() -> None:
    candidates = json.loads(CAND_PATH.read_text())
    cache = load_cache()
    kept = []
    dropped = []
    print(f"candidates: {len(candidates)}", flush=True)

    for i, row in enumerate(candidates, 1):
        handle = row["handle"]
        cat = row["category"]
        key = handle.lower()
        info = cache.get(key)
        if not info or not info.get("id"):
            status, html, _ = fetch(f"https://www.youtube.com/@{handle}", timeout=20)
            if status != 200 or not html:
                # try /videos too
                time.sleep(0.15)
                status, html, _ = fetch(f"https://www.youtube.com/@{handle}/videos", timeout=20)
            info = extract_profile(html or "", handle)
            info["http"] = status
            cache[key] = info
            if i % 15 == 0:
                save_cache(cache)
            time.sleep(0.22)
        cid = info.get("id")
        subs = float(info.get("subs") or 0)
        name = info.get("name") or handle
        if not cid:
            dropped.append((handle, cat, "no-id", info.get("http")))
        elif subs and subs < 1_000_000:
            dropped.append((handle, cat, f"subs-{info.get('subs_text')}", cid))
        else:
            # If subs unknown, keep only if we clearly found a real channel page
            # and we'll require RSS. Mark uncertain.
            info["_uncertain_subs"] = not bool(subs)
            info["_handle"] = handle
            info["_cat"] = cat
            kept.append(info) if False else None
            cache[key]["_handle"] = handle
            cache[key]["_cat"] = cat
            cache[key]["_uncertain_subs"] = not bool(subs)
        if i % 25 == 0:
            print(f"  looked up {i}/{len(candidates)}  cache={len(cache)}", flush=True)

    save_cache(cache)

    # Second pass: RSS check for those with IDs and (subs>=1M or unknown)
    to_rss = []
    for row in candidates:
        key = row["handle"].lower()
        info = cache.get(key) or {}
        cid = info.get("id")
        subs = float(info.get("subs") or 0)
        if not cid:
            continue
        if subs and subs < 1_000_000:
            continue
        to_rss.append((row, info))

    print(f"checking RSS for {len(to_rss)} channels...", flush=True)
    verified = []
    seen_ids = set()
    for i, (row, info) in enumerate(to_rss, 1):
        cid = info["id"]
        if cid in seen_ids:
            dropped.append((row["handle"], row["category"], "dup-id", cid))
            continue
        ok, title = rss_ok(cid)
        time.sleep(0.18)
        if not ok:
            dropped.append((row["handle"], row["category"], title, cid))
            continue
        subs = float(info.get("subs") or 0)
        if not subs:
            # Drop unknown-sub channels unless RSS title matches and page resolved
            # a real name — still don't claim 1M+ without evidence.
            dropped.append((row["handle"], row["category"], "subs-unknown", cid))
            continue
        seen_ids.add(cid)
        verified.append(
            {
                "id": cid,
                "handle": row["handle"],
                "name": (info.get("name") or title or row["handle"]).strip(),
                "category": row["category"],
                "subs": int(subs) if subs >= 1 else subs,
                "subsText": info.get("subs_text"),
            }
        )
        if i % 20 == 0:
            print(f"  rss {i}/{len(to_rss)} kept={len(verified)}", flush=True)

    verified.sort(key=lambda c: (c["category"], -int(c["subs"]), c["name"].lower()))
    OUT_PATH.write_text(json.dumps(verified, indent=2) + "\n")
    drop_path = Path("/tmp/yt-channel-dropped.json")
    drop_path.write_text(json.dumps(dropped, indent=2))
    from collections import Counter

    print(f"VERIFIED {len(verified)} channels", flush=True)
    print(dict(Counter(c["category"] for c in verified)), flush=True)
    print(f"dropped {len(dropped)} -> {drop_path}", flush=True)
    print(f"wrote {OUT_PATH}", flush=True)


if __name__ == "__main__":
    main()
