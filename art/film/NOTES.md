# Film figures

All heroes (15 looks each), monsters, helpers and the last cookie are real 3D figures in the look of an animated film: fur, big eyes that sit in the head, eyelids, brows, elbows and knees. They are sculpted by code (`art/sculpt.mjs`, `art/body.mjs`, `art/heroes`, `art/mobs`, `art/units`), not drawn beforehand, so they can be seen from every side and move smoothly at every speed.

- Bake: `cd art && node all.mjs [part of a name]` writes `docs/assets`. One figure: `node one.mjs heroes/foxy.mjs out.bin`.
- Look at figures: `node film/look.cjs out.png "foxy,foxy:LRL"`. Look at movement: `node film/move.cjs out.png hero|mob "ids" …` (see the first lines of each file).
- Menu pictures, icons, the picture of the link: `node film/pics.cjs [heroes|mobs|cookie|brand] [part of a name]`, then `PORT=8130 node brand.mjs`. All need a web server in the root of the repository on port 8130.
- Afterwards always: `node tests/models.mjs`, `node tests/build.mjs`.

## Movement (`docs/js/view/anim.js`, `docs/js/gfx/limbs.js`)
- Poses say where a hand or a foot should be (`pose.reach`), the elbows and knees follow by themselves.
- Ears, tails, capes and hats swing after the head on springs (`feel`).
- A blow is shown in the time of whoever is looking (`rhythm`), so it can be read at x3 too.
- An eyelid turns around the middle of its eye. `meta.lid` of a model: how far until the eye is shut, which way the eye looks, how far until the lid can be seen. `lid()` in `sculpt.mjs` writes it and puts the bones of eye and lid in the middle of the ball.
