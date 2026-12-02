# Judy's Pony World

A tiny, touch-first pony toy designed for a young child who is still learning to read.

## What it does

- Read-aloud voice for pre-readers: instructions, quest goals, counting, menu names and results are spoken (the 🔊 button repeats the last instruction; Quiet mode turns it off)
- Pony Park online play with friends: co-op missions, horse races, emotes, chat and voice (see Online play below)
- Six big pony faces to tap and switch horses
- One large animated pony on screen
- Four picture actions: apple, brush, ride, and dress up
- Trail Ride quest: help Bunny find carrots, swim out to rescue Mama Duck's ducklings, then open the island treasure. Tap anywhere (or on the minimap) to ride there; a pink arrow always points to the next goal
- Rodeo: pick any horse and a rider from the cast (dress riders in the Rider Closet), then try Barrel Racing, Trick Riding, Show Jumping, Calf Roping and Bronc Riding. Best scores and ribbons are saved
- My Ranch + barn: free roam with drawn farm animals, stalls with treats and grooming tools (Sparkle Spray makes a pony glitter for 15 minutes), and the Tack Room
- Star Run: tap to jump, tap again in the air to double-jump; jump the hay bales, grab the rainbow star magnet and lucky horseshoes
- Picture-only dress-up drawer with pony accessories
- Meadow, stable, and horse-show scenes
- Spoken pony names and actions using the browser's built-in speech
- Original music for every scene (meadow, bedtime lullaby, Trail Ride hoedown, Star Run, Pony Maze) plus sound effects for every action, all synthesized in the browser with no audio files
- Sound button (top right) cycles Music on → Sounds only → Quiet; the choice is remembered
- Progress saved automatically with localStorage
- Export/import backup hidden in grown-up settings
- No database, login, framework, or build step

## Online play (accounts, friends, Pony Park)

Files: `net.js` (network layer), `online.js` (sign-in, cloud save, friends, invites), `park.js` (Pony Park, missions, races, voice chat), `online.css`, `vendor/firebase.js` (Firebase JS SDK 13.4, bundled), `firebase-config.js`, `database.rules.json`.

- **Accounts:** name + 6-digit PIN with a big number pad. Under the hood it's a Firebase email/password account whose "email" is made from the name, so no real email is needed. Each player's ponies, stars, outfits and riders save to their account and load on any device. A device remembers recent players so kids just tap their name and type the PIN. The first player made on a device can keep that device's existing ponies and stars.
- **Daily star cap:** stars earned per day stop at the price of the cheapest bonus item (30 ★). The yellow bar under the star counter fills up; games stay unlimited.
- **Friends:** each player gets a 6-character friend code. Typing a friend's code makes you friends both ways. The 👫 button on the home screen shows who's online, with Join and Invite buttons.
- **Pony Park:** a shared map where friends ride around together. Pony Park opens wherever online friends already are. Ride into the race track's starting gate to join a race; with 2+ riders it starts by itself. The mission board has Together missions (Apple Picking, Lost Ducklings, Star Shower, Rainbow Gates, Treasure Hunt where big chests need two ponies) and Contests (Apple Grab, Star Catch, Rainbow Dash). The Rodeo sign starts a rodeo contest: everyone plays the same event and compares scores. Tap emotes or quick phrases, type chat (read aloud for pre-readers), or turn on the 🎤 for voice chat (WebRTC audio, peer to peer). The mission board starts co-op missions: Apple Picking, Lost Ducklings, Star Shower and Rainbow Gates. The race track starts a 4-lane horse race (empty lanes get computer ponies).

### Setup (one time)
1. In the Firebase console make a project, then enable **Authentication → Email/Password** and add `willardwonder.github.io` under **Authentication → Settings → Authorized domains**.
2. Create a **Realtime Database** (locked mode), open its **Rules** tab, paste in `database.rules.json` and publish.
3. Register a Web app and paste its `firebaseConfig` into `firebase-config.js`.

With `firebase-config.js` left as `null`, the game plays offline on one device as before.

Notes: progress is checked in the browser, so a determined grown-up with dev tools could cheat stars; the rules keep players' saves private and limit the park to friends. Voice chat uses free public STUN servers only, so a few strict networks (some school or work Wi-Fi) may not connect audio. A forgotten PIN can't be reset by email; delete the player in Firebase Authentication and make a new one.

## GitHub Pages

Upload `index.html`, `styles.css`, and `app.js` to the repository root. In GitHub, open Settings > Pages, choose **Deploy from a branch**, select the main branch and `/ (root)`, then save.

Progress stays on the same browser profile and device unless browser/site data is cleared. Use the grown-up gear to export a backup if desired.
