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

This repo is a Vite app, so Pages must publish the built `dist/` folder, not the source `index.html`. If Pages serves the source file, the browser requests `/src/main.ts` and gets a 404.

1. Push `main`.
2. In the GitHub repo, open **Settings → Pages**.
3. Set **Source** to **GitHub Actions**.
4. Wait for the **Deploy to GitHub Pages** workflow to finish.
5. Open `https://sambiagz.github.io/nganya-racer-html/`.

The workflow builds the game and deploys `dist/` on every push to `main`.

PeerJS signaling and ICE servers live in `src/config.ts`. There is no custom game server. The free PeerJS cloud is used for signaling only.

## Current phase

1. Drivable matatu on the track, solo
2. Potholes, passengers, boost, laps, HUD
3. Lobby and multiplayer
4. **Now:** polish, sound, and performance
