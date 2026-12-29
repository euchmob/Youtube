# הלהב שבשמיים (The Blade in the Sky) – design notes

Open-world soulslike for phones. Three.js r170, WebGL2, plain ES modules, no build step for the published
page (`web/` is published as is). UI and story are in Hebrew. All names and story are original.

## Story in short
Before there was day there was only Night (**לַיְלָה**), and she was hungry. Queen **אוֹרִיָה** drove a sword
the size of the sky into Night's heart and bound it with an oath. The sword's light made the days.
Five Wardens swore to guard it. All five broke the oath, cracked the Blade and took a shard each.
The light is dying, and the dead who swore and did not fulfil rise again.
The player is **הנשבע** (the Sworn). **שחר**, a girl with a lantern, guides them and gives them the hind
**איילת** to ride. Twist: שחר is the daughter of אוריה and לילה, the dawn that was never allowed to come.
Endings: (1) reforge the Blade and become its hilt, (2) draw the Blade and let Night rest over the world,
(3) hidden: give the shards to שחר, a real sun rises.

- Currency: **ניצוצות** (sparks). Checkpoint: **ניצן השחר** (a glowing bud that blooms). Flask: **טל השחר** (HP),
  **טל הלילה** (FP). Upgrade stones: **אבני להב**.

## World (1600 m x 1600 m, x east, z south, y up, sea level 0)
| id | region | bounds | look | warden (main boss) |
|---|---|---|---|---|
| r1 | ערבות הדבש | z > 230 | golden hour, honey grass, ruins | רוֹעָם, האביר הכורע |
| r2 | אגם המראות | x < -260 | blue hour, moon, drowned city | סַהַר, רקדנית הירח |
| r3 | יער הגחלים | x > 260 | red dusk, ash, burnt forest | רֶשֶׁף, בולע הרסיס (dragon) |
| r4 | פסגות הדממה | z < -340 | snow night, aurora | אֵיתָן, הענק הישן (giant) |
| r5 | עיר הלהב | centre plateau r<190 | white-gold city under the Blade | אֲדוֹנִירָם, המלך העוצר |
| rv | הריק | separate arena | starry black mirror | לַיְלָה |

The Blade stands at (0,-40), about 560 m tall, visible from everywhere.
Citadel is sealed until 4 shards are held. Everything else is open.

## Conventions
- Sun azimuth is the same in all regions (north-west), baked terrain shadow uses it.
- Units are metres, seconds, radians. Character forward is +Z in model space, yaw 0 looks to +Z (south).
- Art sources are CC0 (see CREDITS.md). Raw downloads stay outside the repo.

## Publishing
- Artifact slug `c72f318c-a310-45fd-ab32-1e3226eac54b`, https://claude.ai/artifact/RbaPe8P8gqncFgMsYkxJSN (private to the user).
- `.bin`/`.glb` are served as downloads and do not reach visitors on a public link, so all binary data ships as
  base64 inside `.json`. Allowed and used: js, css, json, webp/jpg/png, mp3, woff2.
- Saves: localStorage first, artifact `db` capability as cloud copy.
