# Typing...: how it was made

## Deliverables (out/typing/, rendered locally)
- `final.mp4`: 1920x1080, 60 fps, H.264 (CRF 16), 214.5 s. Audio: the supplied MP3, stream-copied bit for bit (no
  re-encode, no mastering, no SFX). The song is 209.96 s; the picture holds black in silence after it, then a small
  end card ("Typing..." / "written and animated by Claude").
- `final_9x16.mp4`: 1080x1920, the bridge downbeat (123.72 s) to the end. Audio: the same song from 123.72 s,
  AAC 320 kbps (a sample-accurate cut; an MP3 stream can only be cut on its 24 ms frames).
- `thumbnail.png`: 1280x720.

## Pipeline
1. Beat grid (84.13 bpm) from the track; sections measured from the separated stems, not the sheet's stage directions.
2. Lyrics: the user's sheet, force-aligned word by word to the Demucs vocal stem (MMS_FA). Every typed bubble types
   on the sung syllables; "Good morning, lo" stops where the voice stops.
3. Art (RunPod public endpoints, $2.84 of the $9.09 budget, see runpod_spend.md):
   - character exploration on Z-Image Turbo, the character sheet on Nano Banana 2,
   - every plate and placement on Seedream 4.0 (one model, one look), with the character sheet as reference,
   - three image-to-video hero shots on Wan 2.2 (the window seat, the jacket, the sunshower).
4. Local prep, no paid GPU (tools/prep.py): clocks repainted to 6:12, blink patches (eyes only), the seasons as masked
   window layers over one unchanging room, phone-glass masks so UI sits under real fingers, depth-sliced city layers,
   her standing cut-out for the letter figure.
5. The film (film.js, lib/kit.js, sets/bridge.js) is a pure function of time rendered frame-exact in headless
   Chromium: 2.5-D camera on painted plates, held-cel blinks, letters in the dust, typed bubbles, and a three.js
   bridge (her room as a card in the void, a cathedral of racks and jars, her made of ~20k glyph points).

## Rules kept
- His face never seen (three generations were rejected or reframed for showing it).
- The girl at work is only a soft warm blur; in verse 3 only her back.
- No literal death imagery: white light, a clock, two hands.
- On-screen lyrics only as her chat bubbles, 8 in the film.
- The twist is never shown before the bridge downbeat; the clues are in frame and never pointed at.
