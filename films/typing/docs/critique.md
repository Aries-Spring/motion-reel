# Typing...: critique log

Scores 1-10 per the skill's review (hook, readability at phone size, motion, variety, brief accuracy, sync).
Sound sync is visual-to-vocal here: the audio is the supplied MP3, untouched, with no SFX.

## Round 0 (first stills, before any contact sheet)
Fixed on sight: empty-bubble wrap crash (S21); library messages covering her face; his face visible in the jar shot
(reframed), the sunshower (regenerated twice: opaque umbrella, then head turned away) and the warm bedroom (regenerated);
the office girl was sharp (blurred locally); bridge blown out by bloom; cathedral visible during "then nothing".

## Round 1 (full contact sheet, every 2 beats)
| hook | readability | motion | variety | brief | sync |
|---|---|---|---|---|---|
| 7 | 6 | 6 | 8 | 8 | 8 |

Worst three:
1. Bridge: his message bubble drew off its own texture (a 'them' bubble anchored at the right edge); the letter-figure
   read beige-grey instead of her butter-yellow, with no glow.
2. The hand-off from her white room to the night city (S36 -> S37) passed through a muddy grey frame.
3. S09 held 7 s with no visible event; "when you don't" had no beat of its own. Small type: "Not delivered".
Fixes: bubble anchor + softer glow; warmer letters and a lower bloom threshold; dusk navy before the city; a sunbeam
crossing his bed and a pulse of her bubble on "don't"; larger outro status.

## Round 2 (motion strips: intro, bridge, rise; 9:16 stills from the bridge to the end)
| hook | readability | motion | variety | brief | sync |
|---|---|---|---|---|---|
| 8 | 8 | 7 | 9 | 9 | 8 |

Worst three:
1. The "Good morning, love" bubble at the drop was unreadable at the bridge's camera distance (now 3x larger).
2. In 16:9 the hospital clock (6:12, the payoff of the frozen clock) sat above the frame (now: open on the clock in
   the white light, tilt down to the hands on "hand"). His message bubble clipped in 9:16 (centred).
3. Typing bubbles were sized for the whole sentence while still typing (now they grow letter by letter).
Motion stays a 7 by design in places: limited animation (held cels, blinks, slow 2-6 % moves) is the brief; the three
image-to-video hero shots (window seat, the jacket, the sunshower) and the 3-D bridge carry the real movement.

## Round 3 (the encoded final.mp4: 16 frames pulled from the file itself, plus the strips above)
| hook | readability | motion | variety | brief | sync |
|---|---|---|---|---|---|
| 8 | 8 | 8 | 9 | 9 | 9 |

Checked in the encoded file: the firefly-to-bubble opening types on the sung syllables; the clock reads 6:12 in her
room and in the hospital; the drop bubble is legible; the umbrella shot shows only backs; the settings hesitation
lands on "hesitate"; "Good morning, lo" stops with the voice and "Not delivered" follows; the end card sits in silence.
Audio: all 8,750 MP3 packets identical to the source; zero samples of offset at the first sung word.
Motion scored on quality (smooth eased moves, no judder, frame-blended hero clips at 60 fps); the limited animation
is deliberate. Remaining issues, for a next pass:
1. The letter-figure reads as speckle at mid distance; a denser atlas of real words (not single letters) would make
   "built from every word" literal.
2. The library rings are a little regular; vary radii and timing per bubble.
3. The office blur is an ellipse you can find if you look for it; a depth-based falloff would hide it.

## v2 (after the user's review: "glitches, the 3-D is wonky, it feels like a slideshow")
Glitches found and fixed:
- The phone in the thumbs shot was generated back-to-front (camera lenses on the "screen"); the UI was drawn on its
  back. Regenerated with the screen facing up, new glass mask and corner points.
- "Black flashes in the typing sequence": the day/night time-lapse outside her window (while she types "she sounds
  lovely") cycled four nights in two seconds. Now one slow dusk; the weather is masked to the glass, never over her.
- Typed bubbles grew leftward from the tail, so every letter shoved the sentence sideways (a shimmer on the text).
  They now grow to the right with the text anchored. His typing dots fade in and out instead of popping.
- 3-D bridge: no more dead stops between camera keys (one centripetal spline with a monotone time warp); her room is the
  same multiplane layers as the 2-D shot, reassembled in 3-D and drifting apart; her sentences orbit and fall into her;
  the letter figure has real relief from a depth map; LED racks, tube ribs, a glossy floor, clerestory light, data motes.
Depth and motion:
- 13 image-to-video clips now carry the film (his reach, the room, the library, the toast, his sleep, the close-up x3,
  3 am, the hands, her hands, the reach, plus the original three).
- Every other 2-D plate is a multiplane set (depth-sliced, background filled behind each layer) with a camera that
  breathes; light shafts, lens bokeh and depth-separated rain/snow/motes between the layers.
- The window seat pushes through the glass into the city flight; the night wipes down from the top in the final rise.

### v2 delivery checks
- Typing_v2_1080p60.mp4: 12,870 frames, 344.6 MiB, audio packets identical to the source MP3. The two ranges re-rendered
  after the full render (the push into the sun, motion blur on the hospital tilt) are spliced by exact frame ranges and
  verified against their renders (mean difference 0.24-0.42 levels; the first splice attempt was a silent no-op and
  was caught by this check).
- Typing_v2_short_9x16.mp4: 1080x1920, 90.8 s, audio sample-aligned to the song at 123.72 s (0 samples).
- Flash scan of both: no black or dark flash frames; the remaining flags are fast motion (the glass push, the
  hospital tilt, rising letters) and cuts.
- Playback: the first v2 film carried the MP3 stream-copied into MP4 (bit-exact, valid, accepted by YouTube), but many
  players (Apple's included) play MP3-in-MP4 silently. Re-delivered as Typing_v2_1080p60_aac.mp4: same picture, AAC
  320 kbps from the source MP3, 0 samples offset at 2, 100 and 199.5 s.

## v3 (after the user's second review)
- Phone close-ups: the toast, settings and sky shots showed his head behind the phone while we saw the screen (he'd be
  looking at its back). Each regenerated without his head: his own point of view. Her thumbs shot was already correct.
- The server cathedral read as CG and off-style. The bridge is now a hand-painted archive of shelves of glowing jars
  (her jar shelf, infinite) as multiplane layers; three.js keeps only the machine: her room as separating cards, his
  message, her sentences, and her body of letters, rendered transparent with a soft 2-D glow instead of CG bloom.
  Letters too small to read become soft warm points; words fade near the lens; dust is round.
- Her reach image had two arms merging into one hand: replaced by a clean cupped-hands pose (no AI clip); the final
  dissolve is seeded from it.
- The jacket AI clip read as AI video: replaced by the painted still with depth drift and rain.
Delivery: only the changed shots re-rendered (both formats), spliced by exact frame and verified against their renders;
AAC audio, 0 samples offset at three points in each file.

## v4 (third review: the phone screen on the phone's back; lyrics)
- Her texting shot: the generated image looked at the BACK of the phone (we faced her; her fingers wrapped over it),
  and the chat UI was drawn onto it. Replaced with her own point of view (screen toward us, thumb on it), a full chat
  layout (his photo of just the burnt toast, her reply popping in on "back", the input bar), one affine transform for
  the screen (the triangle-mesh warp left faint seams).
- Lyrics: all 53 lines on screen, every word on its aligned sung time, in the material of its scene (lib/lyrics.js):
  her texts as chat bubbles; dust-mote words in her sunbeams; ink; paper slips from the jar; cloud lettering; fog
  writing with drips on her window; constellation words at 3 am and in the final sky; rain on the office glass;
  snowfall words; soft grey in the hospital white; jar-light glow (with a soft scrim) in the bridge; sun-glinted gold
  in his world. Consecutive lines in one place alternate rows so each finishes before the next begins.
- Full re-render of both formats; frames complete (12,870 / 5,447); audio 0 samples offset at 3 points in each.
