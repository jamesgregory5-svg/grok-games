# Grok Games

A fan-made game hub by James. One download for [Tour Sim](games/tour-sim/), [City Sim](games/city-sim/), the [Link Player](games/feed/), [Messages](games/messages/), [Grok Casino](games/casino/), [Grok Blast](games/grok-blast/), [Grok Snake](games/grok-snake/), [2048](games/2048/), [MLB GM Mode](games/mlb-gm/), [Grok Life](games/grok-life/), [Grok Asylum](games/grok-asylum/), and any game added later.

This is not an official xAI or Grok product.

## Play

- **Download:** unzip the [latest release](https://github.com/jamesgregory5-svg/grok-games/releases) and open `index.html` in Chrome. It works from `file://` on Windows — no server required.
- **Online:** https://grok-games-hub.web.app/  
  Backups: https://grokgameshub.netlify.app/ (Netlify) and https://jamesgregory5-svg.github.io/grok-games/ (GitHub Pages).

On the online site, enter your name and a password (you still need the site password to register), or sign in if you already have an account. That account stays linked to this device. Activity on the site — including games you open, feed searches, and pasted links — is visible to the site owner. Account passwords are stored only by the sign-in service, never in the hub files or activity log. In the downloaded zip, opened as `file://`, enter the shared site password once on that copy; the zip does not upload activity.

Tour Sim in this hub is v1.15.1. In the downloaded zip, the Tour Sim tile opens the local copy again so career saves (stored in the browser for that folder) still show. Career mode opens on the save-slot list. Export / Import saves (a file or a code) on that screen moves careers between the zip and the online site. From the zip, Multiplayer opens the website and can bring those saves with you in the link. Online multiplayer: create or join a room with a short code, everyone plays the same course at the same time, and a live leaderboard tracks to-par and current hole; rejoin with the same code if you drop (needs the online site and a signed-in account). Also keeps the slower hole-intro flyover, a putting meter that speeds up with level, readable Modern Clean career panels, and the rebuilt Career Casino. The copy does not use a separate password gate. City Sim is v3.12.1 (traffic signals now sit on visible poles with housings instead of floating lamp orbs; v3.12 added a bigger map past the v3.11 Beltway, with ring streets and new Pier Reach, Oak Rise, and South Lawn areas, all chunk-culled; much more moving traffic on core streets, ring roads, and both directions of the Beltway, with turns, lights, and cheap instanced far-car meshes; original procedural cars with spinning, steering wheels, working lights, and smoother driving; plus a cleaner fading HUD, sharper roads, tidier buildings with windows and roofs, a smoother camera, cleaner muzzle/smoke/explosion effects, less leftover clutter, and pause/map/weapon menus in the title-screen type. The v3.11.1 barrier fix, v3.11 districts, and earlier lighting and weapons work remain; Calloway labels and K-9 dogs stay gone; cops, bikes, SWAT, and the helicopter still escalate with wanted level; you still start with bare hands; running people over does not damage the car; the player is invulnerable while in a car). Grok Casino combines Hold'em, blackjack, European roulette, and original slots on one play-money bankroll that starts at $1,000 — your highest bankroll is your score. Grok Blast is an original 8×8 gem puzzle: drag three pieces at a time, clear full rows and columns, and chain combos. Pieces do not rotate. Grok Snake is a classic snake game on a green checkered board, with apples, a gliding snake that takes smooth rounded turns, and walls that end the run. 2048 is the standard sliding-number puzzle, with your best score saved. MLB GM Mode is a fan-made franchise game (not affiliated with Major League Baseball): pick any of the 30 clubs, use current 40-man rosters and 2026 stats baked from the public MLB Stats API, make trades and free-agent moves, and try to win the World Series. Other clubs reject unfair trades and evaluate deals using age, projection, surplus value, years of control, and whether they are buying or selling. Free-agent asking prices follow the 2025–26 market (stars want long $25–40M+ deals; mid-tier $8–20M; role players $1–5M; older players take shorter guarantees). Lowballs are rejected, and other clubs make competing offers. Grok Life is an original, teen-appropriate life simulator: a random birth, yearly events with choices, school and work, family, houses, health, and a ribbon summary when the life ends. You can continue as a child and keep more than one save. It is not a copy of any commercial life game. Grok Asylum is an original first-person horror escape: get out of a darkened asylum, or last as long as you can in Survival. Fan-made, not a copy of another horror game.


Messages lets signed-in players text each other one-on-one on the online site. Tap **New message**, search for a player by name, and chat. New messages show up live, times are shown in US Eastern, Enter sends (Shift+Enter adds a line), and messages are plain text up to 1,000 characters. Conversations are stored in Firestore under `conversations/{uidA_uidB}/messages`; the security rules let only the two people in a conversation write to it, a sender can only post as themselves, and accounts blocked by the site owner cannot send. The owner account (admin UID) can read every conversation, read-only, from the **All chats** tab in Grok Boss; Messages tells players that chats can be viewed by the Grok Games admin. Messages needs the online site, so in the downloaded zip opened as `file://` the Messages tile opens the live version at https://grok-games-hub.web.app/games/messages/ (sign in there with your online account). The zip's Tour Sim and City Sim tiles also open their live web.app versions, so online features such as Tour Sim multiplayer work from the zip; the offline copies of both games are still inside the zip under `games/`.

The Link Player opens your [SafeShare dashboard](https://app.safeshare.tv/dashboard) in a new tab. Back or Esc returns to the launcher. It works from a downloaded zip opened as `file://`. The old Shorts doomscroll feed was removed in v1.19.9; its code is saved in [`archive/shorts-feed/`](archive/shorts-feed/) (not deployed) and as the git tag `shorts-feed-archive`. Grok Tycoon was removed in v1.19.19; its code is saved in [`archive/grok-tycoon/`](archive/grok-tycoon/) (not deployed) and as the git tag `tycoon-archive`. Netlify (https://grokgameshub.netlify.app/) and GitHub Pages (https://jamesgregory5-svg.github.io/grok-games/) remain available as backups.

The wordmark uses [Inter Tight](https://github.com/googlefonts/inter-tight) (SIL Open Font License 1.1).

## How to add a game

1. Create a folder `games/your-game/`.
2. Put a self-contained `index.html` in that folder, plus any assets the game needs. Use **relative links only**. Do not fetch local JSON files — that fails on `file://`.
3. At the top of the game's `<head>`, add the hub unlock check. On the online site, a browser that has not been unlocked yet is sent back to the launcher. From `file://` the check is skipped, because the browser cannot share localStorage across local files, and the launcher itself is still gated:

```html
<script src="../../auth.js"></script>
<script>GrokAuth.requireSession();</script>
```

4. Add one entry to the `GAMES` array in the root `index.html`:

```js
{
  id: "your-game",
  title: "Your Game",
  description: "One line about it.",
  href: "games/your-game/index.html",
  accent: "linear-gradient(160deg, #eee 0%, #999 100%)"
}
```

5. Commit the folder and the new array entry, then ship a new release zip so the one-download copy stays in sync with the site.

Auth lives in `auth.js`. On the live HTTPS site it uses Firebase Authentication for per-user accounts, with the shared site password required only to register, and a device lock so an account cannot be used on a second device. On `file://` it still verifies the shared password against a salted SHA-256 hash baked into that file. Account passwords are never written to the repo, to Firestore, or to the activity log. After a correct sign-in or unlock, a persistent session token (not the password) is stored in `localStorage`.
