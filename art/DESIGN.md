# The Last Cookie 2 – how the new game works

Everything here is decided. Sources of models live in `art/` (not shipped), the game in `next/` until it replaces `docs/`.

## Modes
- **Endless** is the main button. Beside it **1v1**. **Levels** unlock heroes. Upgrades, Album, Settings around them.
- Always landscape. If the phone is upright the whole game is turned 90 degrees.
- 6 worlds x 4 levels, 3 heat grades each. Skilled player without upgrades: world 1 yes, world 2 hard.

## Heroes
20 heroes. Each has a tree: base, then left/right three times = 14 nodes, 8 final forms. A node always adds a new trick AND new parts on the model.
Path strings: '', 'L', 'R', 'LL' ... 'RRR'. Damage kinds: sharp, smash, fire, ice, shock, poison, magic. Weak x1.75, resist x0.35.
A second copy of the same hero costs 30% more each time. Deck of 6.
In Endless mobs adapt every 5 waves to the kind of damage used most.

## Mobs
About 48, every one has its own trick. Traits: armor, fly, hidden, bubble, ghost, regen, swarm, revive, steady (cannot be slowed), split, heal, thief.
The wave preview shows traits and which heroes answer them.

## Meta
Chips after every run. Crumbs for every hero that fought. Bakery: per hero 5 permanent perks, 14 general upgrades. Saved in localStorage + IndexedDB + artifact db + game server, with a backup code. Old save key `the-last-cookie` is migrated.

## 1v1
Same map, same waves, same seed. Send mobs to the other side for gold (raises income). Last cookie standing wins. Trophies, leagues, table. Invite link, quick match, labelled bots.
Server: Higgsfield site `the-last-cookie` (free), one Durable Object class `Room`, D1 for players.

## Look
Clay models from signed distance fields, baked to small binary files, painted from a palette table, real light, soft shadow, surface patterns that appear when you come close. No outlines.
Camera: one finger turns, pinch zooms, two fingers move, double tap flies in.
