#!/usr/bin/env node
/**
 * Pull recent YouTube Shorts from public channel RSS feeds and write
 * games/feed/feed.json plus games/feed/feed-seed.js.
 * No API key. Pace requests so YouTube does not throttle the job.
 */
"use strict";

const fs = require("fs");
const https = require("https");
const path = require("path");

const ROOT = path.resolve(__dirname, "../..");
const CHANNELS_PATH = path.join(__dirname, "channels.json");
const FEED_JSON = path.join(ROOT, "games/feed/feed.json");
const FEED_SEED = path.join(ROOT, "games/feed/feed-seed.js");

const UA = "GrokGamesFeed/1.19.3 (https://github.com/jamesgregory5-svg/grok-games)";
const PER_CHANNEL_CAP = 5;
const FEED_CAP = 500;
const BATCH_SIZE = 6;
const BATCH_PAUSE_MS = 450;
const ITEM_PAUSE_MS = 80;

const TITLE_BLOCK = /\b(nsfw|explicit|onlyfans|porn|xxx|sex tape|nude|naked|erotic|stripper|drug deal|cocaine|meth|fentanyl|draftkings|fanduel|prizepicks|sportsbook)\b/i;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function fetchText(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        headers: { "User-Agent": UA, Accept: "application/atom+xml,application/xml,text/xml,*/*" },
        timeout: 20000
      },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          const next = res.headers.location.startsWith("http")
            ? res.headers.location
            : new URL(res.headers.location, url).href;
          return fetchText(next).then(resolve, reject);
        }
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          const body = Buffer.concat(chunks).toString("utf8");
          if (res.statusCode !== 200) {
            return reject(new Error(url + " " + res.statusCode));
          }
          resolve(body);
        });
      }
    );
    req.on("error", reject);
    req.on("timeout", () => {
      req.destroy();
      reject(new Error("timeout " + url));
    });
  });
}

function decodeEnt(s) {
  return String(s || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)));
}

function parseEntries(xml) {
  const entries = [];
  const parts = xml.split(/<entry>/).slice(1);
  for (const part of parts) {
    const id = (part.match(/<yt:videoId>([^<]+)<\/yt:videoId>/) || [])[1];
    const title = decodeEnt((part.match(/<title>([^<]+)<\/title>/) || [])[1] || "");
    const channel = decodeEnt((part.match(/<author>\s*<name>([^<]+)<\/name>/) || [])[1] || "");
    const published = (part.match(/<published>([^<]+)<\/published>/) || [])[1] || "";
    const href =
      (part.match(/<link[^>]*rel="alternate"[^>]*href="([^"]+)"/) ||
        part.match(/<link[^>]*href="([^"]+)"/) ||
        [])[1] || "";
    if (id) entries.push({ id, title, channel, published, href });
  }
  return entries;
}

function isShort(entry) {
  return /\/shorts\//i.test(entry.href || "");
}

async function fetchChannel(ch) {
  const url = "https://www.youtube.com/feeds/videos.xml?channel_id=" + encodeURIComponent(ch.id);
  try {
    const xml = await fetchText(url);
    const entries = parseEntries(xml).filter(isShort);
    const videos = [];
    for (const e of entries) {
      if (!e.id || !e.title || TITLE_BLOCK.test(e.title)) continue;
      videos.push({
        id: e.id,
        title: e.title.trim(),
        channel: (e.channel || ch.name || ch.handle).trim(),
        channelId: ch.id,
        category: ch.category,
        published: e.published
      });
      if (videos.length >= PER_CHANNEL_CAP) break;
    }
    return { ok: true, videos };
  } catch (err) {
    return { ok: false, error: String(err.message || err), videos: [] };
  }
}

async function main() {
  if (!fs.existsSync(CHANNELS_PATH)) {
    throw new Error("Missing " + CHANNELS_PATH + " — run verify-channels.py first");
  }
  const channels = JSON.parse(fs.readFileSync(CHANNELS_PATH, "utf8"));
  const videos = [];
  const seen = new Set();
  let failed = 0;
  let used = 0;

  for (let i = 0; i < channels.length; i += BATCH_SIZE) {
    const batch = channels.slice(i, i + BATCH_SIZE);
    for (const ch of batch) {
      const result = await fetchChannel(ch);
      if (!result.ok) {
        failed += 1;
        process.stderr.write("rss fail " + ch.handle + " " + ch.id + " " + result.error + "\n");
      } else if (result.videos.length) {
        used += 1;
        for (const v of result.videos) {
          if (seen.has(v.id)) continue;
          seen.add(v.id);
          videos.push(v);
        }
      }
      await sleep(ITEM_PAUSE_MS);
    }
    if (i + BATCH_SIZE < channels.length) await sleep(BATCH_PAUSE_MS);
    if ((i / BATCH_SIZE) % 5 === 4 || i + BATCH_SIZE >= channels.length) {
      process.stderr.write(
        "progress " + Math.min(i + BATCH_SIZE, channels.length) + "/" + channels.length +
          " videos=" + videos.length + " failed=" + failed + "\n"
      );
    }
  }

  videos.sort((a, b) => Date.parse(b.published || 0) - Date.parse(a.published || 0));

  // Keep category breadth: take newest overall, but cap any one category at 35%.
  const picked = [];
  const catCounts = {};
  const maxPerCat = Math.max(40, Math.floor(FEED_CAP * 0.35));
  for (const v of videos) {
    const c = v.category || "other";
    catCounts[c] = catCounts[c] || 0;
    if (catCounts[c] >= maxPerCat) continue;
    catCounts[c] += 1;
    picked.push(v);
    if (picked.length >= FEED_CAP) break;
  }

  const feed = {
    updated: new Date().toISOString(),
    channelCount: channels.length,
    channelsUsed: used,
    videos: picked
  };

  fs.mkdirSync(path.dirname(FEED_JSON), { recursive: true });
  fs.writeFileSync(FEED_JSON, JSON.stringify(feed, null, 2) + "\n");
  fs.writeFileSync(
    FEED_SEED,
    "window.FEED_SEED = " + JSON.stringify(feed) + ";\n"
  );
  console.log(
    "Wrote " +
      picked.length +
      " shorts from " +
      used +
      "/" +
      channels.length +
      " channels (" +
      failed +
      " RSS failures dropped this run). " +
      FEED_JSON
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
