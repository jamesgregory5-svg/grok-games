# Grok Games

A fan-made game hub by James. One download for [Tour Sim](games/tour-sim/), [City Sim](games/city-sim/), the [Link Player](games/feed/), [Messages](games/messages/), [Grok Casino](games/casino/), [Grok Blast](games/grok-blast/), [Grok Snake](games/grok-snake/), [2048](games/2048/), [MLB GM Mode](games/mlb-gm/), [Grok Life](games/grok-life/), [Grok Asylum](games/grok-asylum/), and any game added later.

This is not an official xAI or Grok product.

## Play

- **Download:** unzip the [latest release](https://github.com/jamesgregory5-svg/grok-games/releases) and open `index.html` in Chrome. It works from `file://` on Windows — no server required.
- **Online:** https://grok-games-hub.web.app/  
  Backups: https://grokgameshub.netlify.app/ (Netlify) and https://jamesgregory5-svg.github.io/grok-games/ (GitHub Pages).

On the online site, the first visit is sign-up: enter a unique name and a password to create an account, or sign in if you already have one. That account stays linked to this device and stays signed in after you close the browser. Activity on the site — including games you open, feed searches, and pasted links — is visible to the site owner. On the live site, your account name and the game or page you are on are also shown in the owner's Who's online list, and the owner can send you an alert that appears on your screen. Account passwords are stored only by the sign-in service, never in the hub files or activity log. In the downloaded zip, opened as `file://`, the games open without a site password and the zip does not upload activity; sign in on the live site for Messages, multiplayer, and other online features.

Tour Sim in this hub is v1.15.2. In the downloaded zip, the Tour Sim tile opens the local copy again so career saves (stored in the browser for that folder) still show. Career mode opens on the save-slot list. Export / Import saves (a file or a code) on that screen moves careers between the zip and the online site. From the zip, Multiplayer opens the website and can bring those saves with you in the link. Online multiplayer: create or join a room with a short code, everyone plays the same course at the same time, and a live leaderboard tracks to-par and current hole; rejoin with the same code if you drop (needs the online site and a signed-in account). The putting power meter is gone; pace is shown by the aim line as you tap to start and tap to stroke. Also keeps the slower hole-intro flyover, readable Modern Clean career panels, and the rebuilt Career Casino. The copy does not use a separate password gate. City Sim is v3.14.1, a 1v1 duel game (v3.14.1 fixes crashes when shooting or hitting someone and recovers by itself from glitches or graphics resets). The title screen asks Online or Offline. Online (signed in on the site) lists everyone currently in City Sim; click a name to challenge them to best of 1, 3 or 5, and they can accept or decline. Offline is a duel against one CPU. Before every round a pre-round page shows the weapon wheel, a character picker, a short message box (quick taunts or typed text) and a READY button; the round loads when both players are ready. The wheel's weapon stays with you all round with unlimited ammo, a green zone wall starts closing after one minute, both health bars and the round score sit at the top, and the pink arrow points at the opponent. Online wins and losses are saved, with a leaderboard in the Online lobby. The four new cars (GT coupe, muscle car, SUV, supercar) are the drivable cars. There are no pedestrians, traffic, police or other CPUs. You never die in a car (it can explode and throw you out unharmed); no K-9, no doors or interiors, no Calloway labels. Online duels use the Firebase Realtime Database (`database.rules.json`): presence, invites and matches are readable only by signed-in players, match data only by the two players in it (and the admin UID). Grok Casino combines Hold'em, blackjack, European roulette, and original slots on one play-money bankroll that starts at $1,000 — your highest bankroll is your score. Grok Blast is an original 8×8 gem puzzle: drag three pieces at a time, clear full rows and columns, and chain combos. Pieces do not rotate. Grok Snake is a classic snake game on a green checkered board, with apples, a gliding snake that takes smooth rounded turns, and walls that end the run. 2048 is the standard sliding-number puzzle, with your best score saved. MLB GM Mode is a fan-made franchise game (not affiliated with Major League Baseball): pick any of the 30 clubs, use current 40-man rosters and 2026 stats baked from the public MLB Stats API, make trades and free-agent moves, and try to win the World Series. Other clubs reject unfair trades and evaluate deals using age, projection, surplus value, years of control, and whether they are buying or selling. Free-agent asking prices follow the 2025–26 market (stars want long $25–40M+ deals; mid-tier $8–20M; role players $1–5M; older players take shorter guarantees). Lowballs are rejected, and other clubs make competing offers. Grok Life is an original, teen-appropriate life simulator: a random birth, yearly events with choices, school and work, family, houses, health, and a ribbon summary when the life ends. You can continue as a child and keep more than one save. It is not a copy of any commercial life game. Grok Asylum is an original first-person horror escape: get out of a darkened asylum, or last as long as you can in Survival. Fan-made, not a copy of another horror game.


Messages lets signed-in players text each other one-on-one on the online site. Tap **New message**, search for a player by name, and chat. New messages show up live, times are shown in US Eastern, Enter sends (Shift+Enter adds a line), and messages are plain text up to 1,000 characters. Conversations are stored in Firestore under `conversations/{uidA_uidB}/messages`; the security rules let only the two people in a conversation write to it, a sender can only post as themselves, and accounts blocked by the site owner cannot send. Grok Boss also has a live **Who's online** tab (account names and the game or page each person is on, via Realtime Database presence and `onDisconnect`) and a button on each row to send that person an alert. The owner account (admin UID) can read every conversation, read-only, from the **All chats** tab in Grok Boss; Messages tells players that chats can be viewed by the Grok Games admin. Messages needs the online site, so in the downloaded zip opened as `file://` the Messages tile opens the live version at https://grok-games-hub.web.app/games/messages/ (sign in there with your online account). The zip's Tour Sim and City Sim tiles also open their live web.app versions, so online features such as Tour Sim multiplayer work from the zip; the offline copies of both games are still inside the zip under `games/`.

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

Auth lives in `auth.js`. On the live HTTPS site it uses Firebase Authentication for per-user accounts: the first visit creates a unique name and password, later visits sign in, and a device lock keeps an account on one device. There is no shared site password. On `file://` the launcher is not password-gated (game pages already skip the online session check). Account passwords are never written to the repo, to Firestore, or to the activity log. After a correct sign-in, a persistent session token (not the password) is stored in `localStorage`.
