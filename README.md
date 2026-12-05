# Farkle: Tavern Dice

A family-friendly 3D Farkle for a TV and phones. One screen hosts the table and shows a QR code. Everyone else scans it, makes a character, and plays from their phone.

## Run it

    node server.js        # http://localhost:3000

No dependencies, no build step. Needs Node 18 or newer.

## Deploy on Render

1. Push this repo to GitHub.
2. On render.com choose **New > Blueprint** (or **New > Web Service**) and pick the repo.
3. Blueprint reads `render.yaml`. For a manual web service use runtime Node, build command empty, start command `node server.js`.
4. Open the Render URL on the TV, press **Host a table**, and scan the QR code with phones.

The free plan sleeps after idle time, so open the page a minute before game night. The server keeps no data. Gold and custom dice are saved on each player's own device.

## Layout

- `server.js`: static file server plus a small WebSocket relay (rooms by code).
- `public/index.html`: the built game. `public/room.js`: browser side of the relay.
- `game-src/`: game source. After editing run `python3 build/build.py` to rebuild `public/index.html`.
- `test/`: `npm test` for the server, and `node test/logic.test.js` for scoring.

Three.js loads from a CDN, so players need internet access.

## Shake to roll

On a phone, the cup also responds to real shaking (accelerometer). Shake to rattle the dice on the TV, stop to throw. A harder shake makes a bigger, wilder throw (cosmetic only: the dice results are always fair or follow the dice you own). iPhones ask for motion permission once; holding the cup on screen always works as a fallback, and there is a link to switch the sensor off.
