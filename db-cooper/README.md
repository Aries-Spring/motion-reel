# D.B. Cooper (YouTube Short)

A 59.4-second vertical Short about the 1971 hijacking of Northwest Orient Flight 305 by the man on the
ticket as "Dan Cooper", in the 1997-console look of `bell-witch/`, `wow-signal/` and `somerton-man/`:
three.js sets (the 727 in the night rain with its aft airstair down, the cabin, Seattle's and Reno's
tarmac, the open attaché case, Tena Bar on the Columbia River) in a 216x384 buffer with vertex snapping,
affine textures and a 15-bit dither, under grain, scanlines and a warm 1971 wash; the documents (the
ticket, the note in felt-tip, the money, the NORJAK file, the newspaper) drawn in code at full resolution.
Built for retention: the name on frame 0, the jump inside 4 s, a new device every 1-3 s, the whispered
note, the twist that even "D.B." is a mistake, and a last line ("The only name we have is:") that loops
into the first ("Dan Cooper."). Every claim is sourced in `docs/research.md`.

```bash
SK=skills/motion-reel
MOTION_REEL_SKILL=$PWD/$SK uv run db-cooper/audio/score.py
node $SK/scripts/sfx.mjs db-cooper && uv run db-cooper/audio/sfx_el.py
node $SK/scripts/render.mjs --film db-cooper --format 9x16 --video-only
node $SK/scripts/mix.mjs db-cooper
```

ElevenLabs takes and effects live in `audio/el/` (`audio/eleven.py` regenerates them with
`ELEVENLABS_API_KEY` set; the key is never stored in the repo). Fonts: Anton and Special Elite (OFL).
