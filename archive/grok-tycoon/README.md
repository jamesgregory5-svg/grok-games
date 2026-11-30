# Grok Tycoon (archived)

Grok Tycoon was removed from the Grok Games launcher in hub v1.19.19. It is an original business game (v1.11 in this copy): pick a founder background and a company type, then run a weekly loop of prices, staff, stock, marketing, loans, and expansion in the city of Harborline.

The game files are kept here, unchanged, and the exact last working hub version is also saved as the git tag **`tycoon-archive`** (hub v1.19.18, commit `d8a4884`).

This folder is not deployed: `firebase.json` ignores `archive/**`, the Netlify deploy deletes `archive/` before uploading, and the download zip leaves it out.

## What is here

| Archived path | Original path | What it is |
| --- | --- | --- |
| `index.html` | `games/grok-tycoon/index.html` | The full Grok Tycoon game (auth check + simulation) |

## How to restore

Easiest: bring back the tagged copy of the game folder.

```sh
git checkout tycoon-archive -- games/grok-tycoon
```

Or copy from this folder:

```sh
mkdir -p games/grok-tycoon
cp archive/grok-tycoon/index.html games/grok-tycoon/
```

Then add the launcher tile back to the `GAMES` array in `index.html`:

```js
{
  id: "grok-tycoon",
  title: "Grok Tycoon",
  description: "Start a business in Harborline. Hire, price, expand, and try to last — or go public.",
  href: "games/grok-tycoon/index.html",
  accent: "linear-gradient(160deg, #f7f1e4 0%, #c4a36a 48%, #1f4d3a 100%)"
}
```

Commit and push. Firebase and GitHub Pages redeploy on push to main.
