# Foxy in seven styles

Style test for "The Last Cookie" (the game itself is on the branch `claude/upbeat-wozniak-l80qmj`, folder `docs/`).
One hero, Foxy the archer, drawn in seven looks and placed in the real 3D world of the game, so that one look can be chosen for all heroes, mobs and the cookie.

1 comic, 2 anime, 3 storybook, 4 paper cut-out, 5 pixel art, 6 animated film, 7 realistic.

- `draw/` styles 1 to 5. `fox2d.js` is one hand-made puppet (shapes in code), `styles.js` says how each style paints it, `frames.cjs` writes the 30 animation frames.
- `blender/` styles 6 and 7. `fox3d.py` builds the fox in Blender (as a Python module, `pip install bpy scikit-image scipy pillow`) with hair strands, and renders it from 8 directions. `batch2.sh` renders all sprites.
- `page/` the page that shows them. `js/lab.js` replaces only the last step of the game's `Show.hero` (drawing the clay model) with a sprite: solid middle, blended edge, shadow from the sun, light of the world.
- `atlas.py` packs frames into one picture per style, `pack.py` collects the page together with the game's own code and models, `shot.cjs`, `near.cjs`, `sheet.cjs` take pictures.

The scripts hold the absolute folder names of the machine they were made on.
