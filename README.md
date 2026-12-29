# Nganya Racer

Mobile-browser matatu racing. Phase 4 adds sound, race feedback, and cheaper rendering on top of solo practice and PeerJS multiplayer.

## Requirements

- Node.js 20.19+ or 22.12+
- A modern browser with WebGL and WebRTC

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`). On a phone, use the same Wi-Fi and the LAN URL, then rotate to landscape.

**Practice** is solo and does not use the network. Pick **Ngong Road**, **Thika Road**, or **Eastlands** on the menu before you start. In multiplayer the host chooses the map.

**Multiplayer**

1. One player taps **Host race** and shares the 5-character code or link.
2. Other players enter the code and tap **Join**, or open the share link.
3. The host taps **Start race** once at least 2 players are in the lobby. A 5th player is rejected.
4. Each device drives its own matatu. The host decides countdown, passenger pickups, finish order, and results.
5. If the host leaves, everyone returns to the menu. If a guest leaves, the race continues.

Two browser tabs on the same computer are enough to try a host and a guest.

**Controls**

- Auto-accelerate after the 3-2-1 countdown
- Steer: on-screen arrows, or `A`/`D` / Left/Right
- Brake: on-screen Brake, or `S` / Down / Space
- Boost: on-screen Boost, or Shift, once passengers have filled the meter
- Potholes slow you down
- Drive through a roadside stage to pick up passengers
- Finish 2 laps to see the results
- **Mute** on the menu and HUD toggles sound. The choice is remembered on that device.

Sound starts after the first tap or click, because browsers block autoplay.

## Tests

```bash
npm test
```

## Build and deploy

```bash
npm run build
npm run preview
```

`npm run build` writes a static site to `dist/`. Host that folder on any static host (GitHub Pages, Netlify, Cloudflare Pages, nginx). Use HTTPS in production so WebRTC can connect.

**GitHub Pages**

The live site is `https://sambiagz.github.io/nganya-racer-html/`. Pages can publish `main` from `/ (root)`. The committed `index.html` loads `./assets/game.js` and `./assets/game.css`, which are the compiled game files.

1. After gameplay changes, run `npm run build:pages` so `assets/` stays current.
2. Push `main`.
3. Wait for **Deploy to GitHub Pages** and **pages-build-deployment** to finish.
4. Open `https://sambiagz.github.io/nganya-racer-html/`.

The workflow rebuilds those compiled files on every push to `main`. Use HTTPS in production so WebRTC can connect.

PeerJS signaling and ICE servers live in `src/config.ts`. There is no custom game server. The free PeerJS cloud is used for signaling only. Cross-network joins also use TURN relays: a static server from config, plus short-lived credentials fetched from `turnCredentialsUrl` when a room is hosted or joined.

## Current phase

1. Drivable matatu on the track, solo
2. Potholes, passengers, boost, laps, HUD
3. Lobby and multiplayer
4. **Now:** polish, sound, and performance
