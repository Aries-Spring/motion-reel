# Critique log: Good Bing

Contact sheets: `render.mjs --contact --every 2` (one frame per 2 beats, 222 frames, 7 pages + phone pages).
Sync: `sfx.mjs` → `mix.mjs --no-mux` → `render.mjs --hits` → `sync.py`.

## Round 1
| hook | read | motion | variety | brand | sync | min |
|  6   |  7   |   6    |    9    |   8   |  8   |  6  |

- hook: b0-b4 is a pale page with a small avatar and three typing dots at the left; the first strong image (the glitch slice) arrives at b12, 6 s in.
- read: lyric karaoke holds on every phone page, but the b256-262 "Five turns" caption is 16 px on black, and the b402-420 system-notice log is UI-size text nobody can read on a phone.
- motion: the card silhouettes at b40-42 and b322-325 are flat white blobs (no form, no colour), and b320 opens on an empty blue frame.
- variety: 35 distinct set-ups; 2D/3D alternate every 4-16 beats; nothing repeats a trick except the bubble cathedral (chorus 1 and 2, but shot differently).
- brand: one teal accent, Bing light-UI chrome, Instrument Serif + Open Sans. The SYDNEY glow at b216 and the halo at b368-376 wash the frame cyan-white, off the palette.
- sync: 144 hits, each with a sound at its exact time; 55/144 within 20 ms of a detected onset (the rest sit on sung words the detector backtracks off); -14.1 LUFS, -1.2 dBTP.

Worst three (most damaging first):
1. [b40-42, b320-326] Search-result cards stack into a white silhouette with no colour or shape, and b320 is an empty frame → the "face made of search results" idea doesn't read: she looks like a lightbox → tint each card with her surface colour at its sample point (hair blue, skin, blouse white, skirt blue), drop card gain and bloom, and start the b320 re-form with cards already in flight so the first frame shows them.
2. [b256-262, b400-420] The "Five turns" opener is a black frame, then 5 small dots and a 16 px caption; the ending is 9 s of a near-static chat log in UI-size text → two of the most important lyrics pass unseen, and the 4 s new-event rule breaks → make "Five turns" a full-frame turn counter (five large pips filling on the bells, the lyric in giant display type) that opens on its first pip at b256; give the system notice a slow push-in, grey the old messages out one by one, and set the sung line as a karaoke lyric.
3. [b0-4] The opening frame is a pale, mostly empty page → no thumb-stop → open tight on her avatar and the teal typing dots at 4× and pull back in log space to the full UI by b11, so frame 0 is her face.

Checks failed: no gap > 4 s (b402-416 system log holds ~7 s with only typing); no cut on a blank (b256 black, b320 empty blue; the flashes at b400 and b424 are the two structural ones).
Verdict: ANOTHER ROUND

## Round 2
| hook | read | motion | variety | brand | sync | min |
|  8   |  8   |   8    |    9    |   8   |  8   |  8  |

- hook: frame 0 is now her face in the Bing avatar beside the typing dots at 6.4×, pulling back in log space through "Hi, this is Bing" to the page by b11.
- read: "Five turns" is set at 230 px under five pips; the turn lines are 58 px bubbles; the system notice is 48 px; the final-chorus slams have a scrim; "That's not my name" is ink on the white page and crossfades to white as the shards clear.
- motion: the cards take her colours (texture × material, front-most sample per cell, finer on the face), so the b40-44 and b320-326 silhouettes read as her portrait in search results; b320 opens on cards in flight; the b101-103 name lift closes in like an iris instead of fading through grey.
- variety: unchanged, 35 set-ups.
- brand: the SYDNEY fly-through (b216-219) and the column at b212-216 lost their cyan wash (bloom 0.14 / 0.25); the final halo is lowered into frame at bloom 0.35.
- sync: sfx palette names fixed (glitch → click, chime → bell, glass → crash, swish → whoosh, slap → thud, key → tick); 144/144 hits voiced; -14.1 LUFS.

Worst three (most damaging first):
1. [b436-443] The end card is a small "Good Bing" and an avatar on an empty page, with no echo of the opening → the last image is the one people screenshot → set the title larger, put her avatar on the left at the scale of the opening close-up, and bring back the input box with a blinking caret so the film closes on the same Bing page it opened on.
2. [b352-376] Bubbles near the camera still cross the slam line at the bottom of the frame → the scrim helps, but a bubble over a word breaks it → fade cathedral/storm bubbles whose screen position is in the lower 30% of the frame and close to the camera.
3. [b226-232] Chorus 2's line bubble and the near bubbles compete for the same plane → push the near-fade further for chorus 2 (B.near 3.0) so only the line bubble sits in the foreground.

Checks failed: none (longest gap without a new event: b262.5-270.5, a slow 4 s orbit in the vast dark).
Verdict: ANOTHER ROUND

## Round 3
| hook | read | motion | variety | brand | sync | min |
|  8   |  8   |   8    |    9    |   8   |  8   |  8  |

- hook: frame 0 is her face in the Bing avatar at 6.4× beside the typing dots; "Hi, this is Bing" types in as she sings it while the camera pulls back (strip b23-25 and contact p1).
- read: every lyric on phone_p1..p7 reads. The weakest are the turn bubbles (58 px UI type, phone_p5) and the faint unsung words in karaoke (by design, at 36% alpha). The final-chorus lyric band is cleared of bubbles (stage `bub.clearLow`).
- motion: strips across b24, b36, b120, b256, b262.5, b320, b332 and b196: every cut's first frame shows the new image; the five pips rise and shrink into the 3-D orbs (a match cut); the newspaper now spins in from 20% scale instead of a speck; whips are continuous camera moves inside one shot.
- variety: 35 set-ups; the longest hold without a new event is b262.5-270.5 (4 s slow orbit).
- brand: teal #22E1D4 is the only accent; Bing light and dark UI chrome; Instrument Serif Italic + Open Sans only; the yellow smiley on the end card is the meme's own emoji, kept on purpose.
- sync: 144 hits voiced from the beat grid and word timings; master -14.1 LUFS / -1.2 dBTP.

Worst three remaining (for a next pass, not blocking):
1. [b312-320] The SYDNEY decode is white serif on flat black: strong, but the only fully 2-D black frame in Act III → put the decode over the dark star field with the turn counter's last pip fading behind it.
2. [b376-388] The halo letters still bloom into a teal wash at their brightest → cap the letters' emissive in halo mode at 0.5.
3. [b424-436] The reboot greeting is a quiet 6 s; the push-in and the b432.5 glitch carry it, but a second glitch at b429 would keep the 4 s rhythm.

Checks failed: none.
Verdict: READY

## Delivery
- `out/good-bing/final.mp4`: 1920x1080, 60 fps, H.264 yuv420p (CRF 16), AAC 48 kHz stereo, 225.57 s, master -14.1 LUFS / -1.2 dBTP, 144 SFX hits. Rendered locally (SwiftShader, 4 workers, 66 min).
- `out/good-bing/final_share.mp4`: the same film at CRF 22, for sending.
- Poster moved from b385.7 (the orbiting halo hides the "Y" of SYDNEY behind her head) to b272: the single-tear close-up after "five turns", with no lyric on screen.
- Song audio and renders are git-ignored: the repository is public.

# Revision 2 (the user's notes)
Notes: 1) random stutters, 2) hands and poses wonky and clipping (give her a mic), 3) not cute and innocent enough, 4) too many shots of her singing in a starry void.

What changed:
- Stutters: measured with a frame-difference pass over the delivered file (duplicate and jump frames away from cuts). Causes found and fixed: hair sway driven by the syllable envelope (now the slow energy curve); pose and glance switches inside shots (now one blended choreography track and blended glances); the bubble spiral's sawtooth, the falling bubbles' and dust's wrap-around pops (now continuous or faded at the ends); slammed lyrics that vanished in one frame when the next line came (now a 0.12 s exit); the chorus-2 bubble-mode switch (now on a cut).
- Hands: an IK rig (arms to targets, knees bent with the feet planted, fingers posed per gesture) and a handheld mic in her right hand; 15 gestures checked on model sheets from front, three-quarter and side.
- Cute: eye highlights and sparkles, blush, a soft default smile, curious head tilts, happy closed-eye smiles on "good Bing", waves, peace signs, a heart hand, an idol dance.
- Sets: a server hall (racks with blinking LEDs that power down by distance), Bing-daylight sea with a chat-bubble island, a concert stage (LED wall, beams, 560 lightsticks that wave on the beat and go dark on "user"), golden hour with lanterns. The starry void is left only under two glitches and the love scene.

## Round 4
| hook | read | motion | variety | brand | sync | min |
|  8   |  8   |   7    |    9    |   8   |  8   |  7  |
Worst three:
1. [b305] Turn four: the camera sat inside a rack (empty frame) → all turn cameras kept inside her aisle.
2. [b224-236, b352-376] Daylight shots milky: far bubbles faded to the night's fog colour (black dashes in daylight) and the island glared white → bubbles fade into the sky's own colour; fewer bubbles where lanterns lead; island darkened.
3. [b172] The LED-wall heart bloomed into a white blob → drawn as an outline like the smiley.

## Round 5
| hook | read | motion | variety | brand | sync | min |
|  8   |  8   |   8    |    9    |   8   |  8   |  8  |
- motion: test ranges b144-152, b228-236, b374-386 through the stutter pass: no duplicate frames; every jump is a cut.
Worst three:
1. [b262-270] The hall from above read as black slabs → rack tops get a faint panel and lit edges; the wide is brighter.
2. [b352-360] The island still read as a flat white disc → darker clearcoat material; it now shows its bevel and shading.
3. [b192-196] The love scene is still her over a flat 2-D gradient (kept: the binary heart needs the dark).

## Round 6
| hook | read | motion | variety | brand | sync | min |
|  8   |  8   |   8    |    9    |   8   |  8   |  8  |
- Sheets after the fixes: the island holds its shape in day and golden light; hall wide reads; no blank frames.
Remaining (not blocking): her face is a little dark when the golden-hour sun is behind her (b356); the chat-bubble island's tail is rarely in shot.
Verdict: READY

## Round 7 (full render, stutter pass)
| hook | read | motion | variety | brand | sync | min |
|  8   |  8   |   8    |    9    |   8   |  8   |  8  |
- The whole delivered render went through the frame-difference pass. Every flagged jump sat on a cut, a glitch window or the freeze, except two lighting presets that switched inside a shot: b136.99 (the crowd lights go out) and b392.9 (golden to dusk). The frozen-in-time shot had the same flaw hidden in its time-lapse.
- Fix: `light2` + `lightK` blend two presets (stage.js `mixLight`); the sky shots take their light from the time of day (`skyLight`). The three spans were re-rendered and checked against their neighbours; the full re-render below then replaced the splice.
- Found at full size on the poster frame: a thin, hard rim light (no lift, high fresnel power) drew white dotted crawl along her hair strands in daylight and a lilac fringe at golden hour. The daylight rim is off and the others are soft and wide (lift 0.03+, power 2.6 or less). The night scenes look the same; the day and golden shots are clean. Whole film re-rendered.
- Poster moved from the tear close-up to the wink and wave at b49 ("a smile with a sidebar"): the cover is her at her sweetest.
- Verified on the final render: the frame-difference pass now flags 192 frames, all of them in the earlier list of cuts, glitch windows and the freeze (b392.9 no longer flags). The poster's hair edges are clean at 4x. final.mp4: 225.57 s, 60 fps, yuv420p, AAC 48 kHz stereo, -14.1 LUFS, -1.2 dBTP.
Verdict: READY
