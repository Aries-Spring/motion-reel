# /// script
# requires-python = ">=3.10"
# dependencies = ["librosa>=0.10", "numpy", "scipy", "soundfile"]
# ///
"""D.B. COOPER (YouTube Short): score, voice edit and beat grid.

    MOTION_REEL_SKILL=<skill> uv run db-cooper/audio/score.py

100 BPM, 99 beats = 59.4 s, E minor. A 1971 thriller bed: Rhodes, a pedal bass that becomes a groove,
brushes and hats, brass-ish stabs, under the drone of a 727 cabin. The narration (ElevenLabs "Brian",
take dA, force-aligned, tightened 6% with ffmpeg atempo) and the note (take dN, whispered) are cut
into phrases, and each phrase's speech onset is placed after the one before (a set gap, rounded up to
the next quarter beat). The last line ("The only name we have is:") runs into the first ("Dan
Cooper."), so the Short loops.

Reads   audio/el/dA.mp3 + dA.fa.json, dN.mp3 + dN.fa.json, audio/el/sfx_*.mp3 (beds)
Writes  audio/music.wav, audio/vo.wav, beats.json, vo.json
"""
import json
import math
import os
import subprocess
import sys
from pathlib import Path

import librosa
import numpy as np
import soundfile as sf
from scipy import signal


def _skill_dir():
    if os.environ.get("MOTION_REEL_SKILL"):
        return Path(os.environ["MOTION_REEL_SKILL"])
    found = sorted((Path.home() / ".claude/plugins").glob("**/skills/motion-reel/scripts/dsp.py"))
    if found:
        return found[-1].parent.parent
    sys.exit("set MOTION_REEL_SKILL to the folder that holds the motion-reel SKILL.md")


sys.path.insert(0, str(_skill_dir() / "scripts"))
from dsp import *  # noqa: E402,F403

HERE = Path(__file__).resolve().parent
FILM = HERE.parent
EL = HERE / "el"
BPM = 100
BEAT = 60 / BPM
NBEATS = 99
DUR = NBEATS * BEAT
N = int(SR * DUR)
TEMPO = {"dA": 1.06, "dN": 1.0}      # atempo per take (pitch kept)
GAP_SCALE = 0.93
seed(1971)


def T(b):
    return b * BEAT


_cache = {}


def load(name):
    """A take (or a bed) as mono float at SR; takes are time-tightened with ffmpeg atempo first."""
    if name not in _cache:
        src = EL / f"{name}.mp3"
        k = TEMPO.get(name, 1.0)
        if k != 1.0:
            tmp = HERE / f"_{name}_atempo.wav"
            if not tmp.exists() or tmp.stat().st_mtime < src.stat().st_mtime:
                subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-filter:a", f"atempo={k}", "-ar", str(SR), "-ac", "1", str(tmp)], check=True)
            src = tmp
        y, _ = librosa.load(src, sr=SR, mono=True)
        _cache[name] = y.astype(np.float64)
    return _cache[name].copy()


def words_of(take):
    """Spoken words with times (forced alignment), scaled to the tightened take."""
    k = TEMPO.get(take, 1.0)
    fa = json.loads((EL / f"{take}.fa.json").read_text())["words"]
    return [(w["text"], w["start"] / k, w["end"] / k) for w in fa if w["text"].strip()]


# ---------------------------------------------------------------- the voice edit
# (id, take, first word, last word, gap before (s), quantize onset to this many beats (0 = no), kind)
S, F = 0.25, 0          # a sentence starts on a quarter beat; a fragment just follows
PHRASES = [
    ("P1", "dA", 0, 1, 0, S, "narr"),          # Dan Cooper.
    ("P2", "dA", 2, 3, .30, S, "narr"),        # One-way ticket.
    ("P3", "dA", 8, 9, .25, S, "narr"),        # nineteen seventy-one.  ("The day before Thanksgiving," is on screen)
    ("P4", "dA", 10, 17, .45, S, "narr"),      # That night, he jumps out of a jet...
    ("P4b", "dA", 18, 21, .30, F, "narr"),     # and is never found.
    ("P5", "dA", 22, 31, .45, S, "narr"),      # Right after takeoff, he hands the flight attendant a note.
    ("N1", "dN", 0, 0, .40, S, "note"),        # Miss...
    ("N2", "dN", 1, 14, .35, F, "note"),       # I have a bomb in my briefcase, and want you to sit by me.
    ("P6", "dA", 32, 33, .35, S, "narr"),      # Red cylinders.
    ("P7", "dA", 34, 34, .22, F, "narr"),      # Wires.
    ("P8", "dA", 35, 36, .22, F, "narr"),      # A battery.
    ("P9", "dA", 37, 42, .35, S, "narr"),      # He wants two hundred thousand dollars.
    ("P10", "dA", 43, 45, .20, F, "narr"),     # And four parachutes.
    ("P11", "dA", 46, 56, .35, S, "narr"),     # In Seattle, he gets it all, and lets the passengers go.
    ("P12", "dA", 58, 61, .35, S, "narr"),     # back into the night.
    ("P14", "dA", 65, 70, .45, S, "narr"),     # At eight-thirteen, the tail jolts upward.
    ("P15", "dA", 71, 72, .45, S, "narr"),     # He's jumped.
    ("P16", "dA", 73, 75, .20, S, "narr"),     # Into freezing darkness...
    ("P16b", "dA", 76, 77, .20, F, "narr"),    # in loafers.
    ("P17", "dA", 78, 82, .45, S, "narr"),     # The jet lands in Reno,
    ("P18", "dA", 83, 85, .12, F, "narr"),     # stairs still down.
    ("P19", "dA", 86, 87, .25, F, "narr"),     # Cabin empty.
    ("P20", "dA", 89, 90, .45, S, "narr"),     # nineteen eighty.
    ("P21", "dA", 91, 100, .25, S, "narr"),    # An eight-year-old digging by the Columbia River finds rotting twenties.
    ("P22", "dA", 101, 103, .30, S, "narr"),   # Fifty-eight hundred dollars.
    ("P23", "dA", 104, 107, .20, S, "narr"),   # The serial numbers match.
    ("P24", "dA", 108, 113, .30, S, "narr"),   # The rest has never been found.
    ("P25", "dA", 114, 121, .45, S, "narr"),   # In twenty sixteen, the FBI stopped actively investigating.
    ("P26", "dA", 122, 130, .30, S, "narr"),   # It's still the only unsolved airline hijacking on record.
    ("P27", "dA", 131, 136, .45, S, "narr"),   # Even D.B. was a reporter's mistake.
    ("P28", "dA", 137, 142, .25, S, "narr"),   # The only name we have is:
]


def rms_db(y, hop):
    rms = librosa.feature.rms(y=y, frame_length=hop * 4, hop_length=hop, center=True)[0]
    return 20 * np.log10(rms + 1e-9) - 20 * np.log10(rms.max() + 1e-9)


def compress(x, thresh_db=-20, ratio=3.5, attack=0.003, release=0.08, makeup_db=5):
    e = env_follow(x, attack, release)
    over = np.maximum(20 * np.log10(e + 1e-9) - thresh_db, 0)
    return x * 10 ** ((-over * (1 - 1 / ratio) + makeup_db) / 20)


def narr_chain(x):
    x = filt(x, "highpass", 80, 2)
    x = peq(x, 160, 1.5, 0.8)       # chest
    x = peq(x, 380, -2.5, 1.0)      # less boxy
    x = peq(x, 3200, 3.0, 0.9)      # presence: Shorts are watched on phone speakers
    x = peq(x, 8000, 1.5, 0.7)      # air
    x = np.tanh(1.2 * x) / np.tanh(1.2)
    return compress(x)


def note_chain(x):
    """The note, whispered close: thinner, a touch of cabin, more presence."""
    x = filt(x, "highpass", 180, 2)
    x = peq(x, 2500, 4.0, 0.8)
    x = peq(x, 6500, 2.0, 0.7)
    return compress(x, thresh_db=-24, ratio=3, makeup_db=6)


def build_vo():
    takes = {k: load(k) for k in TEMPO}
    Ws = {k: words_of(k) for k in TEMPO}
    hop = int(SR * 0.005)
    dbs = {k: rms_db(y, hop) for k, y in takes.items()}
    narr, note = np.zeros(N + SR * 4), np.zeros(N + SR * 4)
    placed, wout = [], []
    end = 0.0

    for pid, take, i, j, gap, q, kind in PHRASES:
        y, W, db = takes[take], Ws[take], dbs[take]

        def quiet(t0, t1):
            """The quietest 5 ms frame between two times: where a phrase can be cut cleanly."""
            f0, f1 = int(max(0, t0) / 0.005), int(min(len(y) / SR, t1) / 0.005)
            if f1 <= f0 + 1:
                return (t0 + t1) / 2
            return (f0 + int(np.argmin(db[f0:f1]))) * 0.005

        a = quiet(W[i - 1][2] - 0.05, W[i][1] + 0.06) if i > 0 else 0.0
        b = quiet(W[j][2] - 0.04, W[j + 1][1] + 0.06) if j + 1 < len(W) else len(y) / SR
        i0, i1 = int(a / 0.005), int(b / 0.005)
        thr = -44 if kind == "note" else -38
        loud = np.nonzero(db[i0:i1] > thr)[0]
        if not len(loud):
            sys.exit(f"{pid}: no speech between {a:.3f} and {b:.3f}")
        on = a + loud[0] * 0.005 - 0.008
        off = a + loud[-1] * 0.005 + 0.03
        a = max(a, on - 0.02)
        on = max(on, W[i][1] - 0.04)    # the word, not the breath before it, goes on the grid
        if pid == "P1":
            target = 0.04                                   # the hook speaks on frame 2
        else:
            target = end + gap * GAP_SCALE
            if q:
                target = math.ceil(target / BEAT / q - 1e-9) * q * BEAT
        shift = target - on
        seg = y[int(a * SR):int(b * SR)].copy()
        fi, fo = int(0.005 * SR), int(0.04 * SR)
        seg[:fi] *= np.linspace(0, 1, fi)
        seg[-fo:] *= np.linspace(1, 0, fo)
        s = int(round((a + shift) * SR))
        dst = note if kind == "note" else narr
        e = min(len(dst), s + len(seg))
        dst[s:e] += seg[:e - s]
        placed.append((pid, on + shift, off + shift, kind))
        end = W[j][2] + shift           # chain from the aligned end of the last word (RMS tails run long)
        for k in range(i, j + 1):
            wout.append({"p": pid, "w": W[k][0], "t0": round(W[k][1] + shift, 3), "t1": round(W[k][2] + shift, 3)})
    print("VO edit:")
    for (p0, a0, b0, _), (_, a1, _, _) in zip(placed, placed[1:] + [("", DUR + 0.04, 0, "")]):
        gap = a1 - b0
        print(f"  {p0:4s} {a0:7.3f}-{b0:7.3f}  (b{a0 / BEAT:6.2f})  gap {gap * 1000:+6.0f} ms" + ("  OVERLAP" if gap < -0.03 else ""))
    if placed[-1][2] > DUR - 0.2:
        sys.exit(f"the last phrase ends at {placed[-1][2]:.2f} s: no breath before the loop")
    nm = narr_chain(narr) + 0.9 * note_chain(note)
    room = reverb_ir(0.6, 0.12, seed_=11)
    vo = np.stack([nm, nm]) + 0.05 * np.stack([signal.fftconvolve(nm, room[c])[: len(nm)] for c in range(2)])
    vo = vo[:, :N]
    vo /= np.abs(vo).max() + 1e-9
    vo *= 0.75
    phrases = [{"id": p, "t0": round(a, 3), "t1": round(b, 3), "kind": k, "beat": round(a / BEAT, 3)} for p, a, b, k in placed]
    return vo, phrases, wout


# ---------------------------------------------------------------- instruments

def rhodes(note, length=1.6, bright=1.0):
    """Electric piano: FM tine (1:1, decaying index) + a bell partial, slow tremolo."""
    f = hz(note)
    n = int(length * SR)
    t = tvec(n)
    idx = bright * (1.8 * np.exp(-t / 0.12) + 0.35)
    x = np.sin(2 * np.pi * f * t + idx * np.sin(2 * np.pi * f * t))
    x += 0.18 * np.sin(2 * np.pi * f * 7.0 * t) * np.exp(-t / 0.03)
    x *= np.exp(-t / (length * 0.5)) * (1 - np.exp(-t / 0.002)) * np.clip((length - t) / 0.06, 0, 1)
    return x * (0.85 + 0.15 * np.sin(2 * np.pi * 4.5 * t))


def ep_chord(notes, length, bright=1.0, strum=0.012):
    n = int((length + strum * len(notes)) * SR)
    out = np.zeros(n)
    for k, nt in enumerate(notes):
        x = rhodes(nt, length, bright)
        s = int(k * strum * SR)
        out[s:s + len(x)] += x
    return out / len(notes) ** 0.6


def stab(notes=("E3", "B3", "D4", "G4"), length=0.5):
    """A brass-ish stab: saws through a snapping filter."""
    n = int(length * SR)
    t = tvec(n)
    x = sum(saw(hz(nt) * d, n, rng.uniform()) for nt in notes for d in (1.0, 1.006)) / (2 * len(notes))
    x = sweep_filter(x, 300 + 3200 * np.exp(-t / 0.08), "lowpass", 1.2)
    return np.tanh(2 * x) * np.exp(-t / (length * 0.45)) * (1 - np.exp(-t / 0.004))


def hit(length=2.2, notes=("E2", "B2", "E3", "G3")):
    n = int(length * SR)
    t = tvec(n)
    sub = sub_drop(length, 85, 30)
    crack = filt(rng.standard_normal(n), "bandpass", [300, 5000]) * np.exp(-t / 0.05)
    st = sum(saw(hz(nt), n, rng.uniform()) for nt in notes) / len(notes)
    st = sweep_filter(st, 150 + 2200 * np.exp(-t / 0.22), "lowpass", 1.1) * np.exp(-t / 0.7)
    return np.tanh(1.5 * (sub * 0.9 + crack * 0.5 + st * 0.7))


def tick(hi=True):
    n = int(0.04 * SR)
    t = tvec(n)
    f = 3000 if hi else 2200
    return filt(rng.standard_normal(n), "bandpass", [f * 0.7, f * 1.3]) * np.exp(-t / 0.004)


def heartbeat():
    def thump(f0, dur, k):
        n = int(dur * SR)
        t = tvec(n)
        f = f0 + 45 * np.exp(-t / 0.018)
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / k) * (1 - np.exp(-t / 0.002))
    out = np.zeros(int(0.7 * SR))
    a, b = thump(56, 0.4, 0.07), thump(47, 0.45, 0.09) * 0.75
    out[:len(a)] += a
    s = int(0.21 * SR)
    out[s:s + len(b)] += b
    return filt(np.tanh(1.5 * out), "lowpass", 200, 2)


def tremolo_strings(notes, length, rate=7.5, cutoff=(1200, 3200)):
    x = pad_chord(notes, length, cutoff, attack=0.3, release=0.4, voices=4, detune=0.08)
    t = tvec(x.shape[1])
    return x * (0.55 + 0.45 * np.abs(np.sin(np.pi * rate * t)))


def engine_drone(length):
    """The 727 heard from inside: low saws beating, filtered."""
    n = int(length * SR)
    x = sum(saw(f, n, rng.uniform()) for f in (41.2, 41.6, 82.6, 123.9))
    x = filt(x, "lowpass", 220, 2) + 0.25 * filt(rng.standard_normal(n), "bandpass", [300, 1400])
    return x * adsr(n, 0.4, 0.3, 0.9, 0.5)


def bed(name, b0, b1, gain, fade=1.0, lp=None, hp=None):
    x = load(f"sfx_{name}")
    n = int(T(b1 - b0) * SR)
    x = np.tile(x, int(np.ceil(n / len(x))) + 1)[:n]
    if lp:
        x = filt(x, "lowpass", lp, 2)
    if hp:
        x = filt(x, "highpass", hp, 2)
    k = int(fade * SR)
    x[:k] *= np.linspace(0, 1, k)
    x[-k:] *= np.linspace(1, 0, k)
    return x * gain


# E minor: i9 - VImaj7 - iv9 - V7(b9)
CH = {"Em9": ["E3", "G3", "B3", "D4", "F#4"], "Cmaj7": ["C3", "G3", "B3", "E4"], "Am9": ["A2", "E3", "G3", "C4", "B3"],
      "B7b9": ["B2", "D#3", "A3", "C4", "F#4"]}
PROG = ["Em9", "Cmaj7", "Am9", "B7b9"]
ROOT = {"Em9": "E", "Cmaj7": "C", "Am9": "A", "B7b9": "B"}
BASSLINE = [0, None, 0, 12, None, 7, 10, 0]      # eighths, semitones above the root (None = rest)


def main():
    bass, drums, keys_, fx, amb, mel = (Bus(DUR, BPM) for _ in range(6))
    vo, phrases, words = build_vo()

    def wt(pid, k=0):
        return [w for w in words if w["p"] == pid][k]["t0"] / BEAT

    def ph(pid):
        return next(p for p in phrases if p["id"] == pid)["beat"]

    def groove(b0, b1, gain=1.0, hats=True, snare=True, kicks=True):
        for b in np.arange(math.ceil(b0 * 2) / 2, b1, 0.5):
            bar, pos = int(b // 4), b % 4
            ch = PROG[bar % 4]
            r = midi(ROOT[ch] + "2")
            step = int(round(pos * 2)) % 8
            iv = BASSLINE[step]
            if iv is not None:
                bass.add(bass_note(note_name(r + iv), BEAT * 0.45, 700), b, 0.55 * gain)
            if kicks and step in (0, 3, 5):
                drums.add(kick(), b, 0.7 * gain)
            if snare and step in (2, 6):
                drums.add(clap(True), b, 0.42 * gain, pan=0.05)
            if hats:
                drums.add(hat(False), b, 0.12 * gain, pan=0.25)
                drums.add(hat(False), b + 0.25, 0.07 * gain, pan=0.25)
            if step == 0:
                keys_.add(ep_chord(CH[ch], T(3.6), 0.8), b, 0.22 * gain, pan=-0.1)
                keys_.add(ep_chord(CH[ch][1:], T(0.4), 1.2), b + 2.5, 0.12 * gain, pan=0.2)

    def pulse(b0, b1, note="E2", gain=0.5):
        for b in np.arange(math.ceil(b0 * 2) / 2, b1, 0.5):
            bass.add(bass_note(note, BEAT * 0.4, 380), b, gain * (1.0 if int(b * 2) % 2 == 0 else 0.6))

    end_b = ph("P28")

    # ---- beds: the cabin (inside), the gale (outside, the jump), the river (1980), the crackle (always)
    amb.add(bed("crackle", 0, 99, 0.06, fade=0.02), 0)
    c0, c1 = ph("P5") - 0.25, ph("P12")
    amb.add(bed("cabin", c0, c1, 0.30, fade=0.8, lp=6000), c0)
    amb.add(engine_drone(T(c1 - c0)), c0, 0.10)
    amb.add(bed("gale", ph("P4") - 0.25, ph("P5"), 0.38, fade=0.4), ph("P4") - 0.25)
    amb.add(bed("gale", ph("P15") - 0.5, ph("P17"), 0.45, fade=0.3), ph("P15") - 0.5)
    amb.add(bed("river", ph("P20"), ph("P22") + 4, 0.35, fade=0.8, lp=7000), ph("P20"))

    # ---- 0: HOOK. A hit, an Em9 on the Rhodes held under "Dan Cooper"
    fx.add(hit(2.8), 0, 0.7)
    keys_.add(ep_chord(CH["Em9"], T(3.2), 1.0), 0.02, 0.3)
    # ---- the ticket: ticks like a departures board, a falling three-note motif
    f0 = ph("P4")
    for b in np.arange(1.75, f0 - 0.25, 0.5):
        drums.add(tick(int(b * 2) % 2 == 0), b, 0.10)
    for nt, b in [("B4", 1.75), ("G4", 2.25), ("E4", 2.75), ("B4", 3.75), ("A4", 4.25), ("F#4", 4.75), ("D#4", 5.5)]:
        mel.add(rhodes(nt, 1.4), b, 0.16, pan=0.2)
    bass.add(bass_note("E1", T(f0 - 1.75), 300), 1.75, 0.45)
    fx.add(riser(T(2.4)), f0 - 2.4, 0.18)
    # ---- the flash-forward: the jump, the gale, a hit on "never found"
    fx.add(hit(2.2), f0, 0.5)
    fx.add(whoosh(1.4, 300, 3200, peak=0.3), wt("P4", 3) - 0.3, 0.25)       # jumps
    keys_.add(tremolo_strings(["E4", "F4", "B4"], T(ph("P5") - f0)), f0 + 0.25, 0.16)
    fx.add(hit(2.6), wt("P4b", 3), 0.6)                                    # found
    # ---- the cabin: a pedal pulse; the note: down to tremolo strings and a heartbeat on "bomb"
    pulse(ph("P5"), ph("N1") - 0.25, gain=0.42)
    keys_.add(ep_chord(CH["Em9"], T(3), 0.6), ph("P5"), 0.18)
    fx.add(sub_drop(1.0, 70, 35), wt("P5", 9), 0.35)                       # note
    keys_.add(tremolo_strings(["B3", "C4", "F#4"], T(ph("P6") - ph("N1") + 0.5), rate=6), ph("N1") - 0.25, 0.2)
    amb.add(harmonium(["E1", "B1"], T(ph("P6") - ph("N1")), 500), ph("N1"), 0.3)
    bomb = wt("N2", 3)
    for k in range(4):
        drums.add(heartbeat(), bomb + k * 1.25, 0.55)
    # ---- the briefcase: three stabs
    for pid, k, nts in [("P6", 0, ("E3", "B3", "D4", "G4")), ("P7", 0, ("F3", "B3", "D4", "G#4")), ("P8", 1, ("E3", "Bb3", "D4", "G4"))]:
        b = wt(pid, k)
        fx.add(stab(nts, 0.6), b, 0.32)
        fx.add(sub_drop(0.7, 70, 35), b, 0.3)
    # ---- the demands + Seattle: the groove
    g0 = ph("P9")
    groove(g0, ph("P12") + 0.5, gain=0.9)
    fx.add(crash(2.0), g0, 0.12)
    fx.add(hit(1.8), wt("P9", 5), 0.35)                                    # dollars
    fx.add(riser(T(2.2)), ph("P12") - 1.6, 0.2)
    # ---- back into the night: the takeoff swell
    keys_.add(pad_chord(["E3", "B3", "D4", "G4"], T(ph("P14") - ph("P12")), (500, 3000), attack=0.4), ph("P12"), 0.22)
    # ---- 8:13: the groove stops; ticks; the tail jolts
    for b in np.arange(ph("P14"), ph("P15") - 0.5, 0.5):
        drums.add(tick(int(b * 2) % 2 == 0), b, 0.13)
    amb.add(harmonium(["E1", "F1"], T(ph("P15") - ph("P14")), 600), ph("P14"), 0.3)
    jolt = wt("P14", 4)
    fx.add(hit(2.0, ("E2", "F2", "B2")), jolt, 0.55)
    # ---- the jump: a big hit, then the gale and a low cluster
    fx.add(hit(3.0), wt("P15", 1), 0.75)
    fx.add(crash(2.6), wt("P15", 1), 0.18)
    keys_.add(tremolo_strings(["E3", "F3", "B3", "C4"], T(ph("P17") - ph("P16")), rate=9, cutoff=(800, 2200)), ph("P16"), 0.18)
    # ---- Reno: sparse Rhodes, one low note on "empty", then silence
    for b, ch in [(ph("P17"), "Am9"), (ph("P18") + 0.5, "B7b9")]:
        keys_.add(ep_chord(CH[ch], T(2.2), 0.7), b, 0.2)
    empty = wt("P19", 1)
    bass.add(bass_note("E1", T(2.5), 260), empty, 0.55)
    fx.add(sub_drop(1.4, 60, 28), empty, 0.35)
    # ---- 1980: a picked guitar line by the river
    p20 = ph("P20")
    fx.add(hit(1.8), p20, 0.35)
    arp = ["E3", "B3", "G4", "B3", "D4", "B3", "G4", "F#4", "C3", "G3", "E4", "G3", "B3", "G3", "E4", "D4"]
    for k, b in enumerate(np.arange(p20 + 0.5, wt("P22", 0) - 0.25, 0.5)):
        mel.add(ks_pluck(hz(arp[k % 16]), 1.2, bright=0.45, buzz=0.0), b, 0.16, pan=-0.25 + 0.5 * (k % 2))
    bass.add(bass_note("E1", T(4), 300), p20 + 0.5, 0.3)
    bass.add(bass_note("C2", T(4), 300), p20 + 4.5, 0.3)
    # ---- $5,800 / the serial numbers match: the groove comes back, lighter; a hit on "match"
    groove(wt("P22", 0), ph("P24") - 0.25, gain=0.7, snare=False)
    fx.add(hit(2.4), wt("P23", 3), 0.55)
    # ---- the rest has never been found: drop to a pad
    keys_.add(pad_chord(["E3", "G3", "B3", "F#4"], T(ph("P25") - ph("P24") + 0.5), (1600, 500), attack=0.2), ph("P24"), 0.2)
    fx.add(sub_drop(1.2, 60, 30), wt("P24", 5), 0.3)
    # ---- 2016: ticks like a typewriter, the stamp's hit on "investigating"
    for b in np.arange(ph("P25"), wt("P25", 7), 0.25):
        drums.add(tick(True), b, 0.07)
    fx.add(hit(2.0), wt("P25", 7), 0.5)
    # ---- the only unsolved: everything back, rising
    groove(ph("P26"), ph("P27") + 4, gain=1.0)
    fx.add(riser(T(3.5)), wt("P26", 8) - 3.5, 0.22)
    fx.add(hit(2.2), wt("P26", 8), 0.5)                                    # record
    fx.add(crash(2.0), wt("P26", 8), 0.12)
    # ---- D.B.: a stab on "mistake"; then the name: thin out and breathe into the loop's hit
    fx.add(stab(("E3", "G3", "C4", "F#4"), 0.7), wt("P27", 5), 0.35)
    pulse(end_b, 98.5, gain=0.35)
    keys_.add(ep_chord(CH["B7b9"], T(2.5), 0.9), end_b, 0.22)
    fx.add(riser(T(2.4)), 99 - 2.4, 0.2)

    # ---- mix
    ir = reverb_ir(2.2, 0.7, seed_=9)
    wet_src = keys_.x * 0.5 + mel.x * 0.5 + fx.x * 0.25 + drums.x * 0.08
    wet = np.stack([signal.fftconvolve(wet_src[c], ir[c])[: wet_src.shape[1]] for c in range(2)])
    bedm = bass.x * 0.95 + drums.x * 0.8 + keys_.x * 0.85 + fx.x * 0.8 + amb.x * 0.8 + mel.x * 0.85 + wet * 0.4
    bedm = np.stack([filt(ch, "highpass", 28) for ch in bedm])[:, :N]
    g = np.ones(N)

    def gate(b0, b1, floor=0.0, ramp=0.03):
        a, b = int(T(b0) * SR), int(T(b1) * SR)
        r = int(ramp * SR)
        g[a:b] = np.minimum(g[a:b], floor)
        g[max(0, a - r):a] = np.minimum(g[max(0, a - r):a], np.linspace(1, floor, len(g[max(0, a - r):a])))
        g[b:b + r] = np.minimum(g[b:b + r], np.linspace(floor, 1, len(g[b:b + r])))
    gate(98.4, 99.0, 0.25, 0.3)                   # a breath before the loop's hit
    bedm = bedm * g
    bedm /= np.abs(bedm).max() + 1e-9
    bedm *= 0.6
    sf.write(HERE / "music.wav", bedm.T, SR, subtype="PCM_24")
    sf.write(HERE / "vo.wav", vo.T, SR, subtype="PCM_24")
    sec = lambda a, b: [round(a, 3), round(b, 3)]
    grid = {"bpm": BPM, "period": BEAT, "offset": 0.0, "designed_bpm": BPM,
            "beats": [round(T(b), 5) for b in range(NBEATS + 1)],
            "downbeats": [round(T(b), 5) for b in range(0, NBEATS + 1, 4)],
            "sections": {"hook": sec(0, ph("P2")), "ticket": sec(ph("P2"), ph("P4")), "flashforward": sec(ph("P4"), ph("P5")),
                         "cabin": sec(ph("P5"), ph("N1")), "note": sec(ph("N1"), ph("P6")), "briefcase": sec(ph("P6"), ph("P9")),
                         "demands": sec(ph("P9"), ph("P11")), "seattle": sec(ph("P11"), ph("P12")), "takeoff": sec(ph("P12"), ph("P14")),
                         "813": sec(ph("P14"), ph("P15")), "jump": sec(ph("P15"), ph("P17")), "reno": sec(ph("P17"), ph("P20")),
                         "river": sec(ph("P20"), ph("P22")), "money": sec(ph("P22"), ph("P24")), "rest": sec(ph("P24"), ph("P25")),
                         "fbi": sec(ph("P25"), ph("P26")), "unsolved": sec(ph("P26"), ph("P27")), "db": sec(ph("P27"), ph("P28")),
                         "name": sec(ph("P28"), 99)},
            "source": "db-cooper/audio/score.py (designed grid)"}
    (FILM / "beats.json").write_text(json.dumps(grid, indent=1))
    (FILM / "vo.json").write_text(json.dumps({"phrases": phrases, "words": words}, indent=1))
    print(f"music.wav + vo.wav ({DUR:.1f} s), beats.json, vo.json ({len(phrases)} phrases, {len(words)} words)")


if __name__ == "__main__":
    main()
