# Dragonhold

A **simple single-player** castle game: D&D for a mixed-age table (about 6–14). Inspired by Kingshot’s build → gather → recruit → quest loop.

Dragonhold was called **Little Keep** until December 2026. The repository, the app's slug, scheme and bundle IDs, and the save key (`little-keep-save-v1`) still use the old name on purpose, so installed copies and saved games keep working.

## For a mixed-age table

- Short sessions, offline, no chat / no multiplayer
- Party of a knight, a wood elf, a fairy, and an elf cleric
- Trolls and ogres to shoo — never slay
- Soft colors, big buttons, clear star goals

## Play

```bash
npm install
npx expo start
```

Use Expo Go on a phone, or press `w` for web.

Checks: `npm run lint`, `npm run test`, `npm run typecheck`, `npm run doctor`.

## Loop

1. **Camp** — Start on the middle tile of a 3×3 map, ringed by pine forest
2. **Gather** — Chop wood, find gold mines, and pick up the coins that shooed trolls leave behind
3. **Build** — Stand on a square and it fills with wood and coins from your back and the Storage Hall. Upgrade the hut, plant four towers, and raise the walls
4. **Defend** — Hold the walls when troll hordes come
5. **Friends and quests** — Recruit Pip, Mira, Blink, and Nana, and send the party on quests through 16 chapters

See `GAME_DESIGN.md` for the full design notes.
