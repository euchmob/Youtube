---
name: kling-45-prompt-builder
description: Writes production-ready TEXT-TO-VIDEO prompts for Kling 4.5 (Kling 4.5 Preview) - shooting-script prompts for clips of 3 to 45 seconds with native sound, text only, optionally with a start frame and/or end frame image, never any @tag or reference in the prompt. Three modes - multi-shot with hard cuts (dialogue or action), one continuous take, fast-cut montage with voice-over. Use whenever the user wants to write, fix or adapt a Kling 4.5 text-to-video prompt, shot list or scene, "prompt Kling 4.5", "Kling text to video", a 45-second film from text only, or feedback on a Kling 4.5 render. Output is text to paste by hand.
---

# Kling 4.5 Prompt Builder (text-to-video)

Kling 4.5 is prompted like a shooting script, not like a brief. This skill is the text-to-video spin-off of the HappyWan prompt builder: same method, same block order, but **no reference mode, no previz, and never any @tag in the prompt**. Everything the film needs - faces, clothes, place, lens - is carried by words alone. The only images allowed are an optional **start frame** and/or **end frame**, set in the interface, never named in the prompt.

Facts known at the time of writing (Kling 4.5 Preview, December 2026): 3 to 45 seconds per generation, 1080p final, 480p Draft Mode for tests, ratios 21:9, 16:9, 4:3, 1:1, 3:4, 9:16, picture and sound generated together. The prompt limit is not confirmed for every interface: the script defaults to 10,000 characters; change `--limit` if the interface allows more. Treat the rest of this file as method carried over from HappyWan, not as official Kling documentation.

## The one big difference with HappyWan: identity lives in the text

With no reference image, nothing holds a face from shot to shot except the words. So:

- Each person gets **one fixed LOOK line** written once (age, build, skin, face, hair, clothes, one distinctive detail), then is called by the same NAME in capitals everywhere.
- Never describe a person differently in two places. A second wording is a second person to the model.
- Keep the cast small: two or three people hold well; a crowd is "extras", described as a type, never individually.
- The place gets the same treatment: one fixed GEOGRAPHY map, never re-described inside the shots.

## Start frame / end frame (optional)

Kling 4.5 can take a first-frame image and/or a last-frame image beside the text. They are set by hand in the interface; the prompt never mentions them by tag (`@Image1`, `Image 1`, `<<<image_1>>>` are all banned).

- **Start frame given**: FIRST FRAME describes in words exactly what that image shows (who, where, framing, light), so text and image agree. CAST LOOK lines must match the faces and clothes in the image. The film starts moving from that picture, no re-staging.
- **End frame given**: add a LAST FRAME line that describes the image in words, and make the last shot or block land on it: same framing, same positions, same light. The timeline must physically be able to reach it.
- **Both**: the story is the path from one to the other; write the change in between as a chain of causes.
- **Neither**: pure text-to-video, the default.

Contradictions between an image and the text are won by the image: fix the text to match it.

## Step 0 - Ask once, then write

Read the brief first and skip what it already answers. Ask the rest in one go with AskUserQuestion (four questions at most). If the tool is absent, ask in plain text. If the user is not there, take the most reasonable reading, say which at the top of the reply, and write.

1. **Frames** - `Text only` / `Start frame` / `End frame` / `Start and end frame`. If a frame is given, ask the user to attach it or describe it.
2. **Format** - `Cuts (multi-shot)` / `One continuous take` / `Fast-cut montage`.
3. **Length and ratio** - defaults: 45 s; 16:9 for action, 21:9 for wide cinema, 9:16 for short drama.
4. **Sound** - `Dialogue` / `Sounds only, no music` / `Sounds and music` / `Voice-over`.

Also ask in plain words for the exact spoken lines if the user has them. A complete brief gets no questions.

## Step 1 - Pick the mode and read its file

| Mode | Use it when | Read |
|---|---|---|
| **Multi-shot** | Hard cuts: dialogue scene, short drama, action sequence | `references/mode-multi-shot.md` |
| **One-take** | One camera, no cut: fight, chase, flying camera | `references/mode-one-take.md` |
| **Fast montage** | 20+ very short shots on the beat, voice-over and music | `references/mode-fast-montage.md` |

Always read `references/blocks.md` too. Read `references/troubleshooting.md` when a render comes back wrong.

## Step 2 - Fact sheet (silently)

- **Cast**: NAME + one LOOK line each.
- **Geography**: the place as a fixed map - left, right, behind; where the camera may go.
- **Screen sides**: who is LEFT and looks right, who is RIGHT and looks left.
- **Props**: owner, which hand (LEFT/RIGHT in capitals), every change of state.
- **Lines**: word for word, with speaker; count the words.
- **Timeline**: shots or segments with start and end seconds, adding up to the total.
- **Special mechanic**: anything unusual gets its own named block.

## Step 3 - Write in this block order

Use the blocks the film needs; the mode file says which.

```
Sound: one line                                                (optional header)
SCENE CONTEXT   type, length, ratio, cuts or one take, shot count, speed, the story
CRITICAL        C1-C8, what holds through the whole film; one named block per special mechanic
CAST            one LOOK line per person (there is no REFERENCES block)
STYLE           film look, lens, light with one named key source, colour split, texture
CAMERA LAW      rig, one behaviour per shot, how neighbouring shots differ
GEOGRAPHY + SCREEN DIRECTION
PROPS
VOICE / ACTING  per speaking person, then the acting law
FORMAT + FIRST FRAME (+ LAST FRAME if an end frame is used)
SHOTS or BLOCKS
PHYSICS / LIFE
AUDIO
LOCKS           identities, counts, sides, props restated
```

Plain declarative English, headings in capitals, no markdown or bullets inside the prompt.

## The rules that carry the most weight

0. **No @tag, no reference, ever.** People, places and frames are written in words.
1. **One LOOK per person, written once, reused by NAME.** Repeat in LOCKS: "INES is always the same woman: <three key features>."
2. **State the format as a count.** "Nine shots joined by eight hard cuts" or "one continuous take, six segments". At the top and again in LOCKS. One-take camera lines end "still gliding, no cut".
3. **One camera behaviour per shot**, with rig, start and end. Neighbouring shots differ in place, height and size.
4. **See, react, then speak.** Lines in `{ }`, word for word, each said once; whoever is not speaking keeps the mouth closed. Describe each voice once.
5. **Dialogue budget: about two words per second of shot**, action time included. Over budget: split or cut words.
6. **LEFT and RIGHT in capitals** for sides and hands, identical in every block.
7. **Say what is heard and what is not.** Sounds in order; music described or ruled out ("no music, no score, no soundtrack"); close with "no subtitles, no on-screen text".
8. **Close with LOCKS**: plain statements of what is there, then bans.
9. **Length follows content.** Don't pad; don't compress a complex film.

## Step 4 - Pre-flight

Save the prompt to a file and run:

```
python3 scripts/preflight.py prompt.txt --duration 45
```

It checks character count, timeline gaps/overlaps and total, words per second per shot, repeated lines, stated shot count, and fails on any tag (`@Image1`, `Image 1`...): the prompt never contains one, even when start/end frames are used. Then reread once for contradictions (a side, a hand, a look that changes between blocks) and flag untested mechanics (reverse playback, voices in unison, fine finger work).

Suggest testing in **480p Draft Mode** first: check pacing and cuts, then render 1080p.

## What to deliver

**1. Settings card**

```
Model: Kling 4.5      Mode: Text to video      Length: 45 s      Ratio: 16:9
Resolution: Draft 480p for the test, then 1080p      Sound: on
Start frame: none / <what the image shows>      End frame: none / <what the image shows>
```

**2. The prompt** - whole, in one code block, no placeholders.

**3. Notes** - three lines max: character count, any warning kept on purpose, any untested mechanic.

On a change request, return the whole updated prompt preceded by a one- to three-line list of changes.

Never write instructions to an agent or a tool inside the prompt; it is addressed to the video model only.
