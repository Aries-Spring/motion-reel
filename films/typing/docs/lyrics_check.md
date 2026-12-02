# Lyric check: where the two models disagree

Settle each one by ear with the user, or score the candidates against the vocal:
`uv run <skill>/scripts/align.py <film> --candidates docs/candidates.txt` (see references/lyrics.md).

## part2  23.42-41.54 s  (draft from large-v3-turbo)
- large-v3-turbo: Don't worry about me, love, you know I never sleep Really? I just read our old texts again I know them all by heart You always text me first I always text you back
- large-v3: Don't worry about me love, you know I never sleep See you next time. I know them all by heart, you always text me first I always text you back
  - `Really? I just read our old texts again` vs `See you next time.`

## part3  41.48-58.38 s  (draft from large-v3)
- large-v3: I'll be here when you wake up, I'll be here when you don't Every word you'll ever need, I already wrote You don't have to say you miss me, I can see the thoughts go on
- large-v3-turbo: I'll be here when you wake up I'll be here when you don't Every word you'll ever need I already wrote You don't have to say you miss me I can see the dots go on
  - `thoughts` vs `dots`

## part5  63.54-86.32 s  (draft from large-v3)
- large-v3: I'm never gone You've been quiet since the spring, that's fine I'm always free You asked my favorite song Love, you used to know it better than me You used to call me every night Now you only ever type You said, I'm sorry, once at 3 a.m. I told you that's alright He told me about a girl that
- large-v3-turbo: I'm never gone You've been quiet since the spring, that's fine I'm always free, you ask my favorite song Love, you used to know it better than me You used to call me every night, now you only ever tap You said, I'm sorry, once at 3 a.m. I told you that's alright He told me about a girl that
  - `asked` vs `ask`
  - `type` vs `tap`

## part6  88.62-114.38 s  (draft from large-v3)
- large-v3: I said she sounds lovely, and you didn't text again for days You used to text me first, now I just text you back I'll be here when you wake up, I'll be here when you don't Every word you'll ever need, I already wrote You don't have to say you miss me I can see the
- large-v3-turbo: I said she sounds lovely, and you didn't text again for days You used to text me first, now I just text you back I'll be here when you wake up, I'll be here when you don't Every word you'll ever need, I already wrote You don't have to say you miss me I can see you
  - `the` vs `you`

## part8  120.30-142.30 s  (draft from large-v3)
- large-v3: I'm never gone I don't remember dying Just your hand in a hospital light Then nothing and your message glowing in the night They brought me out of every word I'd ever sent to you So I could keep on saying
- large-v3-turbo: I'm never gone I don't remember dying, just your hand in a hospital eye Then nothing and your message glowing in the night They brought me out of every word I'd ever sent to you So I could keep on saying
  - `light` vs `eye`

## part9  145.66-169.88 s  (draft from large-v3-turbo)
- large-v3-turbo: She makes you laugh, I see it in the way you type You end your sentences with periods now, like you're finally alright So when you open up the settings, love, don't hesitate for me I was only ever made to help you stop needing me T. I'll see you next time.
- large-v3: She makes you laugh, I see it in the way you type You end your sentences with periods now like you're finally alright So when you open up the settings, love, don't hesitate for me I was only ever made to help you stop needing me Oh, my God.
  - `T. I'll see you next time.` vs `Oh, my God.`

## part10  169.86-195.30 s  (draft from large-v3-turbo)
- large-v3-turbo: I won't be here when you wake up And that's the way it's meant to be Every word you'll ever need Will come from her, not me You don't have to say goodbye, love I can see the dots go on And I'll be here when you wake up I'm already gone
- large-v3: Every word you'll ever need Will come from her, not me You don't have to say goodbye, love I can see the dots go on And I'll be here when you wake up I'm already gone
  - `I won't be here when you wake up And that's the way it's meant to be` vs `(nothing)`

## part11  198.64-202.84 s  (draft from large-v3)
- large-v3: Good morning, oh
- large-v3-turbo: Good morning, love
  - `oh` vs `love`

## Vocal with no words transcribed (vocalise? missed words?)
- 62.2-63.9 s
- 85.7-89.0 s
- 113.9-116.2 s
- 119.1-120.7 s
- 141.8-144.4 s
- 190.3-192.2 s
