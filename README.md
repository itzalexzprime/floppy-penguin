# Floppy Penguin

A 2D browser game. You are a penguin on its belly: charge, hop, and slide up an Antarctic mountain. Single-player and 2 to 4 player co-op, on desktop and phone.

## Play

- Hold the mouse or your finger and aim at where you want to go, then release to jump. The longer you hold, the harder you jump.
- Keyboard: hold Space, steer with the arrow keys or A and D, release to jump.
- Press again in the air for a second, smaller jump.
- Your climb autosaves where you last stood. Use Continue on the menu to pick it back up. Starting a new climb asks you to tap twice before it wipes the save.
- Both modes show a dotted aim arc. Normal has checkpoints. Hardcore has no checkpoints, with tighter gaps and slipperier ice.
- Finish Normal to unlock 2 hats. Finish Hardcore to unlock the hats and 3 skins.
- Co-op: create a room, share the 4-letter code, pick the mode, and optionally switch on Funny mode Ropy, where everyone is tied together.

## Develop

```
npm install
npm run dev          # game on http://localhost:5173/floppy-penguin/
npm run worker:dev   # co-op rooms on http://127.0.0.1:8787
npm test
npm run build
```

## Deploy

The game is static and deploys to GitHub Pages from `.github/workflows/pages.yml`.
Co-op rooms run on a Cloudflare Worker with one Durable Object per room:

```
npx wrangler login
npm run worker:deploy
```

Put the Worker URL in `.env.production` as `VITE_ROOMS_URL=https://...workers.dev` and push.

## Notes

- No accounts. The username, unlocks and best times live in `localStorage` on your device.
- All art is drawn in code and all sound is synthesized with Web Audio.
