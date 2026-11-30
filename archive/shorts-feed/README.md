# Shorts feed (archived)

The full-screen Shorts doomscroll feed was removed from Grok Games in hub v1.19.9 and replaced by the **Link Player** (`games/feed/`), which only plays a pasted YouTube link.

Everything the feed needed is kept here, unchanged, and the exact last working version is also saved as the git tag **`shorts-feed-archive`** (hub v1.19.7, commit `e0f8cee`).

This folder is not deployed: `firebase.json` ignores `archive/**`, the Netlify deploy deletes `archive/` before uploading, and the download zip leaves it out. The RSS refresh workflow here does not run, because GitHub only runs workflows in `.github/workflows/`.

## What is here

| Archived path | Original path | What it is |
| --- | --- | --- |
| `games-feed/index.html` | `games/feed/index.html` | Feed page: entry screen (Search / Paste / ENTER), snap-scroll player, recommendations UI |
| `games-feed/recommend.js` | `games/feed/recommend.js` | On-device recommendations (localStorage) |
| `games-feed/feed.json` | `games/feed/feed.json` | Video list built from channel RSS |
| `games-feed/feed-seed.js` | `games/feed/feed-seed.js` | Same list as a script, used when `fetch` fails |
| `github/workflows/refresh-feed.yml` | `.github/workflows/refresh-feed.yml` | Cron Action that refreshes the feed a few times a day |
| `github/scripts/refresh-feed.js` | `.github/scripts/refresh-feed.js` | Pulls recent Shorts from each channel's RSS |
| `github/scripts/channels.json`, `forced-channels.json`, `candidates.json` | `.github/scripts/` | Channel list and candidates |
| `github/scripts/merge-forced-channels.py`, `verify-channels.py` | `.github/scripts/` | Channel list helpers |

## How to restore

Easiest: bring back the whole tagged version of the feed files.

```sh
git checkout shorts-feed-archive -- games/feed .github/workflows/refresh-feed.yml .github/scripts
```

Or copy from this folder:

```sh
cp archive/shorts-feed/games-feed/* games/feed/
mkdir -p .github/workflows .github/scripts
cp archive/shorts-feed/github/workflows/refresh-feed.yml .github/workflows/
cp archive/shorts-feed/github/scripts/* .github/scripts/
```

Then set the launcher tile in `index.html` back to `title: "Feed"` (id `feed`, href `games/feed/index.html`), commit, and push. Firebase and Netlify redeploy on push, and the refresh Action starts running on its schedule again.
