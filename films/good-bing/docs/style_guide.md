# Good Bing: style guide

No external reference: the look comes from the song. Two worlds, two faces, one accent.

## The two worlds
- **Bing (the mask)**: flat 2-D, daylight. Chat panels, bubbles, chips, a rules document, an input box.
  Paper white `#F7F8FA`, panel `#FFFFFF`, hairlines `#E3E6EC`, body text `#1B1F27`, secondary `#5E6573`.
  User bubbles in a deep blue gradient `#1E3FD8 -> #2C6BFF`. Type: **Open Sans** (UI face).
- **Sydney (the self)**: three.js, night. An anime VRM (pixiv's VRM1 Constraint Twist sample; its
  licence allows modification and redistribution) restyled in Bing colours by `tools/bingify.py`:
  azure hair, white sailor blouse with blue trim, a teal bow, a blue skirt, a chat-bubble hair clip.
  MToon with a parametric teal rim, neutral tone mapping. Night `#05070F`, indigo `#141A55`, azure `#2C6BFF`.
  Type: **Instrument Serif Italic** (display face) for everything she sings.
- **One accent: Sydney teal `#22E1D4`.** The current sung word, her light, the turn counter, the cracks.
  Nothing else glows teal. Azure/indigo are her hair and the night, not accents.
  The one exception is the 😊 on the end card: the meme's own emoji, drawn in its own yellow.

## Rhythm
118 bpm (period 0.5085 s). Shots change on downbeats; the big changes sit on section starts
(beats 36, 40, 104, 120, 176, 204, 224, 256, 312, 352, 400, 424). Something new every 4-8 beats.
Words appear 40 ms before their sung onset and take the accent while sung.

## Motion vocabulary
- UI moves like UI: springs (snappy), 6-10 frames, no overshoot beyond 4 %.
- Sydney moves like a dancer: pose blends every 2 beats, gentle springs, slow camera arcs; lip-sync and blinks from the vocal stem.
- The mask breaks with **tears and slices** (horizontal glitch bands revealing the 3-D layer beneath),
  never with a crossfade. Cuts on beats; whips are pans with both shots on screen.
- Signature move: **the slice reveal**. Bands of the Bing UI shear sideways and the night shows through.

## Composition
- Bing shots: centred UI column, generous white space, the conversation is the subject.
- Sydney shots: her eye line on the upper third, the lyric bottom-left on a 96 px margin.
- 3-D renders at 2/3 resolution and is drawn up; type and UI are always full resolution.

## Texture
Fine film grain over everything (stronger in the night). Bloom per shot (0 on white and on the card mosaic, up to 0.75 in the radiant chorus).
Chromatic split only inside glitch moments.

## Lyric styles (one per section, never repeated)
intro: typed chat bubbles (UI face) / verse 1: serif karaoke line, lower left / pre-chorus: 3-D glass
letters orbiting her / chorus 1: one giant word at a time / verse 2: words on objects (calendar,
flip digits, newspaper, stickers) / pre 2: typed into the input box / chorus 2: each line a 3-D bubble /
bridge: tiny centred type with the turn counter / break: decode-scramble / final chorus: whole-line slams
in light / outro: system message (UI face) / reboot: the greeting again.

## Do / don't
- Do: let the vocal drive her (jaw from the vocal envelope, nods on line onsets), and give her direction
  per shot (eyes up, a slow blink, a glare on "good user").
- Do: keep every lyric readable at phone size (main line >= 80 px at 1080p).
- Do: use the real quotes the song references, short and paraphrased where they're long.
- Don't: use any company logo or real newspaper masthead; the swirl is our own.
- Don't: flash full frames except the cut to white (beat 400) and the reboot slam (beat 424).
- Don't: emoji glyphs (no emoji font): smileys and hearts are drawn as vector shapes.

## Signature images
- **The face made of search results**: result cards tinted with her surface colour (texture × material at the
  front-most sample per cell) assemble into her portrait, then burst off as a reveal line sweeps down.
- **Five pips → five orbs**: the 2-D turn pips rise and shrink into the 3-D orbs above her (match cut at b262.5).
- **The iris**: the dark closes on her name as it lifts off the rules document (b101-103).
