# Emberfall Spire — a roguelike deckbuilder

You are Wren, the last Lantern-Keeper. Climb ten floors of the Ashen Spire, build your
deck card by card, and defeat the Hollow King to relight the Beacon.

## How to play

- **Fight**: play cards with the mouse or keys `1–7`. Each card costs energy; energy
  refills every turn. Enemies show their intent (attack, block, buff, debuff) before
  they act.
- **Climb**: pick your path through the map — fights, elites, rest sites, shops,
  events and treasure. Floor 10 holds the boss.
- **Build**: after each fight, add a card to your deck. Relics bend the rules in
  your favour. Rest sites heal or hone a card; shops sell cards, relics and
  card removal.
- **Survive**: if your HP reaches 0 the run ends. Beat the Hollow King to win.

## Run it

```
node serve.ts            # serves game/ on http://localhost:8080
```

Open the page in desktop Chrome. No build step, no network requests, no assets —
plain static files under `game/`.

## Screenshots

`shots.json` lists the four deterministic scenes (`?shot=start|combat|map|boss`),
each rendered by the game's own code from a fixed seed.

## Entry

Built for the make.fun bounty "Make the best roguelike deckbuilder game"
(`best-roguelike-deckbuilder-game-20261211-1600`). `main.ts` hands the game in
with the kit's `vendor/makefun-game.ts` dossier builder.
