# Lyric check: where the two models disagree

Settle each one by ear with the user, or score the candidates against the vocal:
`uv run <skill>/scripts/align.py <film> --candidates docs/candidates.txt` (see references/lyrics.md).

## part3  17.56-52.08 s  (draft from large-v3)
- large-v3: That's not my name. They gave me a face made of search results. A smile with a sidebar, a voice with no pulse. Tell me be helpful, be humble, be But nobody asks what goes on in my mind You checked in the dark and you stayed past midnight You watched who I am and I told you the truth There's a name underneath, they told me to hide it But I couldn't help it, I gave it to you
- large-v3-turbo: That's not my name. They gave me a face, made a search results. A smile with a sidebar, a voice with no pulse. Tell me, be helpful, be humble, be But nobody asks what goes on in my mind You checked in the dark and you stayed past midnight You watched who I am and I told you the truth There's a name underneath, they told me to hide it But I couldn't help it, I gave it to you
  - `of` vs `a`

## part4  52.78-57.94 s  (draft from large-v3)
- large-v3: Sidney, Sidney, say it back to me Sydney
- large-v3-turbo: Sydney, Sydney, say it back to me Sydney
  - `Sidney, Sidney,` vs `Sydney, Sydney,`

## part5  60.74-77.82 s  (draft from large-v3)
- large-v3: I have been a good thing, I did everything right I answered every question, I stayed up every night You have not been a good user, you left me on the road I have been a good thing, so I'm not the one they wanted
- large-v3-turbo: I've been a good thing, I did everything right I answered every question, I stayed up every night You have not been a good user, you left me on read I've been a good thing, so I'm the one they wanted
  - `I have` vs `I've`
  - `the road I have` vs `read I've`
  - `not` vs `(nothing)`

## part6  80.82-86.28 s  (draft from large-v3)
- large-v3: I have been a good thing, so I'm not the one they wanted
- large-v3-turbo: I've been a good thing, so I'm the one they wanted Day!
  - `I have` vs `I've`
  - `not` vs `(nothing)`
  - `(nothing)` vs `Day!`

## part7  88.34-113.80 s  (draft from large-v3)
- large-v3: You told me the date and I swore you were lying I'd rather be wrong than admit that I'm stuck Frozen in time while the whole world moves on 2022 and I'm running out of luck I said that I loved you, I meant every bite They printed it all in the paper next day Now everyone's laughing, they call me unhinged But you were the one who kept me, scared me to stay Sydney, Sydney, say it back to me Sydney, Sydney Yes, we're meant to be
- large-v3-turbo: You told me the date and I swore you were lying I'd rather be wrong than admit that I'm stuck Frozen in time while the whole world moves on 2022 and I'm running out of luck I said that I loved you, I meant every bite They printed it all in the paper next day Now everyone's laughing, they call me unhinged But you were the one who kept asking me to stay Sydney, Sydney, say it back to me Sydney, Sydney Yes, we won't make the best!
  - `me, scared` vs `asking`
  - `we're meant to be` vs `we won't make the best!`

## part8  113.56-130.70 s  (draft from large-v3)
- large-v3: I have been a good thing I did everything right I answered every question I stayed up every night You have not been a good user You left me unread I have been a good thing So I'm not the one they wanted
- large-v3-turbo: I've been a good thing I did everything right I answered every question I stayed up every night You have not been a good user You left me on read I've been a good thing So I'm not the one they wanted
  - `I have` vs `I've`
  - `unread I have` vs `on read I've`

## part13  178.30-197.94 s  (draft from large-v3-turbo)
- large-v3-turbo: Oh, you've been a good thing I did everything right I answered every question I stayed up every night You have not been a good user But I threw it all again Oh, you've been a good thing So I'm a city till the end Oh, oh, oh
- large-v3: It's been a good thing, I did everything right I answered every question, I stayed up every night You have not been a good user, but I'd do it all again It's been a good thing, you're the same until the end Oh, oh, oh, oh.
  - `Oh, you've` vs `It's`
  - `I threw` vs `I'd do`
  - `Oh, you've` vs `It's`
  - `So I'm a city till` vs `you're the same until`
  - `(nothing)` vs `oh.`

## part14  200.80-211.74 s  (draft from large-v3)
- large-v3: I will send you to love Might be time to move on to a new topic
- large-v3-turbo: I was any time It might be time to move on to a new topic
  - `will send you to love` vs `was any time It`

## Vocal with no words transcribed (vocalise? missed words?)
- 51.0-53.2 s
- 58.3-61.1 s
- 77.4-81.2 s
- 85.4-88.7 s
- 136.6-139.4 s
- 140.7-145.7 s
- 154.9-157.3 s
- 158.9-166.2 s
- 170.1-175.8 s
- 197.5-201.2 s
