# Grok Games

A fan-made game hub by James. One download for [Tour Sim](games/tour-sim/), [City Sim](games/city-sim/), the [Link Player](games/feed/), [Messages](games/messages/), [Grok Casino](games/casino/), [Grok Blast](games/grok-blast/), [Grok Snake](games/grok-snake/), [2048](games/2048/), [MLB GM Mode](games/mlb-gm/), [Grok Life](games/grok-life/), [Grok Asylum](games/grok-asylum/), and any game added later.

This is not an official xAI or Grok product.

## Play

- **Download:** unzip the [latest release](https://github.com/jamesgregory5-svg/grok-games/releases) and open `index.html` in Chrome. It works from `file://` on Windows — no server required.
- **Online:** https://grok-games-hub.web.app/  
  Backups: https://grokgameshub.netlify.app/ (Netlify) and https://jamesgregory5-svg.github.io/grok-games/ (GitHub Pages).

On the online site, enter your name and a password (you still need the site password to register), or sign in if you already have an account. That account stays linked to this device. Activity on the site — including games you open, feed searches, and pasted links — is visible to the site owner. Account passwords are stored only by the sign-in service, never in the hub files or activity log. In the downloaded zip, opened as `file://`, enter the shared site password once on that copy; the zip does not upload activity.

Tour Sim in this hub is v1.15.0 (online multiplayer: create or join a room with a short code, everyone plays the same course at the same time, and a live leaderboard tracks to-par and current hole; rejoin with the same code if you drop; needs the online site; slower hole-intro flyover — about twice as long, still skippable; Career opens on the career menu instead of the casino; the putting meter stays at 1.7s for Reggie–Medium and speeds up with level, capped at 1.55× / about 1.10s so it stays well below the full-swing meter; career and event panels — rival chirp, forecast, and similar dark cards — now have readable body text on the Modern Clean cream background; the putt and full-swing power meters stay visible after a stroke and fade out smoothly over about a second, then fade back in at the next address, instead of disappearing; keeps the v1.14.7 cleanup and polish: a slimmer shot panel for club, distance and wind; sharper fairway and green edges, warmer bunkers, clearer water and cleaner tree lines; smoother ball-flight camera and blends between shots; improved trails, splashes and sand puffs without flicker; career, course select and setup/settings in the same Modern Clean style as the title and casino lobby; fewer popups between holes, and how-to-hit tips stay off. Career Casino remains a rebuilt Modern Clean lobby — blackjack with dealer stands-on-17, split and double; European roulette with a spinning wheel and a full betting board; Tour Reels slots with five paylines; and Over/Under 7 — all paid from career prize money, with bet presets, a 15% / $500,000 cap, and no way to go negative; also warm fieldstone Hogan, Nelson and Sarazen bridges at Augusta, with Sarazen spanning the 15th pond; starting a new round no longer freezes on hole 1 at address; works from a downloaded zip opened as file://; chip shots and club recommendations use your actual career distances, including gear upgrades; safer graphics: post-processing and instancing are try/caught, Auto starts at Medium, shader or context-loss failures drop to Low instead of a blank screen; graphics presets Low/Medium/High/Ultra/Auto, performance LOD and instancing, visual upgrades, FPS counter; original ball camera, no broadcast cameras; new Modern Clean title screen; career casino now loads; stock driver about 260 yd total, fully maxed career bag about 330 yd; St Andrews double-green pins stay on the correct lobe, with the flag, cup, capture point, aim line and minimap sharing one position; Pebble 18 no longer plants a cypress in the driving line; bridges restored; cup physics, shared putt-pace meter, tree collisions, career stability, a growing pro shop and estate, and a career casino). The copy does not use a separate password gate. City Sim is v3.12.1 (traffic signals now sit on visible poles with housings instead of floating lamp orbs; v3.12 added a bigger map past the v3.11 Beltway, with ring streets and new Pier Reach, Oak Rise, and South Lawn areas, all chunk-culled; much more moving traffic on core streets, ring roads, and both directions of the Beltway, with turns, lights, and cheap instanced far-car meshes; original procedural cars with spinning, steering wheels, working lights, and smoother driving; plus a cleaner fading HUD, sharper roads, tidier buildings with windows and roofs, a smoother camera, cleaner muzzle/smoke/explosion effects, less leftover clutter, and pause/map/weapon menus in the title-screen type. The v3.11.1 barrier fix, v3.11 districts, and earlier lighting and weapons work remain; Calloway labels and K-9 dogs stay gone; cops, bikes, SWAT, and the helicopter still escalate with wanted level; you still start with bare hands; running people over does not damage the car; the player is invulnerable while in a car). Grok Casino combines Hold'em, blackjack, European roulette, and original slots on one play-money bankroll that starts at $1,000 — your highest bankroll is your score. Grok Blast is an original 8×8 gem puzzle: drag three pieces at a time, clear full rows and columns, and chain combos. Pieces do not rotate. Grok Snake is a classic snake game on a green checkered board, with apples, a gliding snake that takes smooth rounded turns, and walls that end the run. 2048 is the standard sliding-number puzzle, with your best score saved. MLB GM Mode is a fan-made franchise game (not affiliated with Major League Baseball): pick any of the 30 clubs, use current 40-man rosters and 2026 stats baked from the public MLB Stats API, make trades and free-agent moves, and try to win the World Series. Other clubs reject unfair trades and evaluate deals using age, projection, surplus value, years of control, and whether they are buying or selling. Free-agent asking prices follow the 2025–26 market (stars want long $25–40M+ deals; mid-tier $8–20M; role players $1–5M; older players take shorter guarantees). Lowballs are rejected, and other clubs make competing offers. Grok Life is an original, teen-appropriate life simulator: a random birth, yearly events with choices, school and work, family, houses, health, and a ribbon summary when the life ends. You can continue as a child and keep more than one save. It is not a copy of any commercial life game. Grok Asylum is an original first-person horror escape: get out of a darkened asylum, or last as long as you can in Survival. Fan-made, not a copy of another horror game.


Messages lets signed-in players text each other one-on-one on the online site. Tap **New message**, search for a player by name, and chat. New messages show up live, times are shown in US Eastern, Enter sends (Shift+Enter adds a line), and messages are plain text up to 1,000 characters. Conversations are stored in Firestore under `conversations/{uidA_uidB}/messages`; the security rules let only the two people in a conversation read or write it, a sender can only post as themselves, and accounts blocked by the site owner cannot send. Messages needs the online site; it does not work from the downloaded zip opened as `file://`.

The Link Player opens [SafeShare](https://safeshare.tv/) in a new tab. Back or Esc returns to the launcher. It works from a downloaded zip opened as `file://`. The old Shorts doomscroll feed was removed in v1.19.9; its code is saved in [`archive/shorts-feed/`](archive/shorts-feed/) (not deployed) and as the git tag `shorts-feed-archive`. Grok Tycoon was removed in v1.19.19; its code is saved in [`archive/grok-tycoon/`](archive/grok-tycoon/) (not deployed) and as the git tag `tycoon-archive`. Netlify (https://grokgameshub.netlify.app/) and GitHub Pages (https://jamesgregory5-svg.github.io/grok-games/) remain available as backups.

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
