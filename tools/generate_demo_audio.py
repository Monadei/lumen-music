"""Generate three original demo loops for the Astra web prototype.

No third-party audio is used. The tracks are simple synthesized sketches.
Run: python tools/generate_demo_audio.py
"""
from __future__ import annotations

import math
import random
import struct
import wave
from pathlib import Path

SR = 32_000
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "audio"


def midi(n: float) -> float:
    return 440.0 * 2 ** ((n - 69) / 12)


def clamp(x: float, lo: float = -1.0, hi: float = 1.0) -> float:
    return max(lo, min(hi, x))


def make_buffer(seconds: float) -> list[float]:
    return [0.0] * int(seconds * SR)


def add_sine(
    buf: list[float],
    start: float,
    dur: float,
    freq: float,
    amp: float,
    attack: float = 0.01,
    release: float = 0.2,
    decay: float = 0.0,
    detune: float = 0.0,
    harmonics: tuple[tuple[float, float], ...] = ((1.0, 1.0),),
) -> None:
    begin = max(0, int(start * SR))
    end = min(len(buf), int((start + dur) * SR))
    if begin >= end:
        return
    n = end - begin
    attack_n = max(1, int(attack * SR))
    release_n = max(1, int(release * SR))
    for i in range(n):
        t = i / SR
        env = min(1.0, i / attack_n)
        if i > n - release_n:
            env *= max(0.0, (n - i) / release_n)
        if decay:
            env *= math.exp(-t * decay)
        if env <= 0:
            continue
        left = 2 * math.pi * (freq + detune) * t
        right = 2 * math.pi * (freq - detune) * t
        s = 0.0
        for mult, weight in harmonics:
            s += weight * math.sin(left * mult)
            if detune:
                s += weight * math.sin(right * mult) * 0.55
        buf[begin + i] += s * amp * env / 1.55


def add_kick(buf: list[float], start: float, amp: float = 0.35) -> None:
    begin = max(0, int(start * SR))
    n = min(len(buf) - begin, int(0.42 * SR))
    phase = 0.0
    for i in range(n):
        t = i / SR
        freq = 44 + 90 * math.exp(-t * 28)
        phase += 2 * math.pi * freq / SR
        env = math.exp(-t * 9) * min(1.0, t * 160)
        click = math.exp(-t * 90) * 0.16
        buf[begin + i] += (math.sin(phase) * 0.9 + click) * env * amp


def add_hat(buf: list[float], start: float, amp: float = 0.045, rng: random.Random | None = None) -> None:
    rng = rng or random.Random(2)
    begin = max(0, int(start * SR))
    n = min(len(buf) - begin, int(0.11 * SR))
    previous = 0.0
    for i in range(n):
        white = rng.uniform(-1, 1)
        high = white - previous * 0.7
        previous = white
        env = math.exp(-i / (0.025 * SR))
        buf[begin + i] += high * env * amp


def add_snare(buf: list[float], start: float, amp: float = 0.12, rng: random.Random | None = None) -> None:
    rng = rng or random.Random(3)
    begin = max(0, int(start * SR))
    n = min(len(buf) - begin, int(0.28 * SR))
    for i in range(n):
        t = i / SR
        env = math.exp(-t * 18) * min(1.0, t * 200)
        noise = rng.uniform(-1, 1)
        tone = math.sin(2 * math.pi * 185 * t) * 0.35
        buf[begin + i] += (noise * 0.72 + tone) * env * amp


def add_noise_sweep(buf: list[float], start: float, dur: float, amp: float, rng: random.Random) -> None:
    begin = max(0, int(start * SR))
    n = min(len(buf) - begin, int(dur * SR))
    low = 0.0
    for i in range(n):
        p = i / max(1, n - 1)
        white = rng.uniform(-1, 1)
        low += (white - low) * (0.004 + p * 0.03)
        env = math.sin(math.pi * p) ** 2
        buf[begin + i] += (low - white * 0.12) * env * amp


def add_space_echo(buf: list[float], mix: float = 0.22) -> None:
    source = buf[:]
    taps = ((0.28, 0.56), (0.52, 0.34), (0.83, 0.2), (1.17, 0.1))
    for delay, gain in taps:
        offset = int(delay * SR)
        for i in range(offset, len(buf)):
            buf[i] += source[i - offset] * gain * mix


def normalise(buf: list[float], peak: float = 0.78) -> None:
    actual = max((abs(x) for x in buf), default=1.0)
    if actual <= 0:
        return
    scale = peak / actual
    for i, x in enumerate(buf):
        buf[i] = math.tanh(x * scale * 1.15) * 0.96


def write_wav(name: str, buf: list[float]) -> None:
    path = OUT / name
    OUT.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(SR)
        frames = bytearray()
        for sample in buf:
            frames += struct.pack("<h", int(clamp(sample) * 32767))
        wav.writeframes(frames)
    print(f"{name}: {path.stat().st_size / 1_048_576:.1f} MiB")


def night_transit() -> list[float]:
    seconds = 32
    buf = make_buffer(seconds)
    bpm = 100
    beat = 60 / bpm
    bars = int(seconds / (beat * 4)) + 1
    chords = [
        ("Cm9", [48, 51, 55, 58, 62]),
        ("Abmaj7", [44, 48, 51, 55, 60]),
        ("Ebadd9", [51, 55, 58, 63, 65]),
        ("Bb", [46, 50, 53, 58, 60]),
    ]
    rng = random.Random(9)

    for bar in range(bars):
        chord_name, notes = chords[bar % len(chords)]
        start = bar * beat * 4
        for idx, note in enumerate(notes):
            add_sine(
                buf, start, beat * 4 + 1.5, midi(note), 0.055 - idx * 0.003,
                attack=0.9, release=1.2, detune=0.55,
                harmonics=((1, 1), (2, 0.23), (3, 0.07)),
            )
        add_sine(buf, start, beat * 4, midi(notes[0] - 12), 0.12, attack=0.02, release=0.3,
                 decay=1.8, harmonics=((1, 1), (2, 0.2)))

        if start < seconds - 1:
            for b in range(4):
                add_kick(buf, start + b * beat, 0.32 if b in (0, 2) else 0.25)
                add_sine(buf, start + b * beat, beat * 0.85, midi(notes[0] - 12), 0.1,
                         attack=0.006, release=0.2, decay=2.8, harmonics=((1, 1), (2, 0.15)))

        for step in range(8):
            at = start + step * beat / 2
            if at >= seconds - 1:
                continue
            note = notes[(step * 2 + bar) % len(notes)] + 12
            arp_amp = 0.04 if step % 2 else 0.055
            add_sine(buf, at, beat * 0.65, midi(note), arp_amp, attack=0.01, release=0.28,
                     decay=3.0, detune=0.2, harmonics=((1, 1), (2, 0.37), (4, 0.08)))
            if step in (2, 6):
                add_hat(buf, at, 0.035, rng)

    add_noise_sweep(buf, 0.0, 7.0, 0.04, rng)
    add_space_echo(buf, 0.18)
    fade(buf, 1.2, 3.2)
    normalise(buf)
    return buf


def weightless() -> list[float]:
    seconds = 30
    buf = make_buffer(seconds)
    rng = random.Random(17)
    pads = [
        [50, 57, 62, 66, 69],
        [47, 54, 59, 62, 66],
        [43, 50, 55, 59, 62],
        [45, 52, 57, 61, 64],
    ]
    seg = 7.0
    for index, notes in enumerate(pads):
        start = index * seg
        for j, note in enumerate(notes):
            add_sine(
                buf, start - 0.4, seg + 2.2, midi(note), 0.07 - j * 0.005,
                attack=2.6, release=2.5, detune=0.85,
                harmonics=((1, 1), (2, 0.17), (3, 0.05)),
            )
        add_sine(buf, start - 0.4, seg + 2, midi(notes[0] - 12), 0.07, attack=1.5,
                 release=2.0, harmonics=((1, 1), (2, 0.1)))

    melody = [(74, 1.0), (78, 3.2), (76, 5.6), (71, 8.4), (74, 10.1), (81, 12.4),
              (78, 15.5), (76, 18.8), (71, 21.2), (69, 23.6), (74, 26.1), (78, 28.0)]
    for note, at in melody:
        add_sine(buf, at, 2.6, midi(note), 0.075, attack=0.02, release=1.8,
                 decay=1.2, detune=0.3,
                 harmonics=((1, 1), (2, 0.3), (3, 0.08), (4, 0.03)))
    add_noise_sweep(buf, 0, 12, 0.035, rng)
    add_noise_sweep(buf, 15, 11, 0.022, rng)

    for at in (3.5, 10.5, 17.5, 24.5):
        add_sine(buf, at, 1.6, 42, 0.11, attack=0.02, release=0.8,
                 decay=2.0, harmonics=((1, 1),))
    add_space_echo(buf, 0.3)
    fade(buf, 2.5, 3.0)
    normalise(buf, 0.72)
    return buf


def afterglow() -> list[float]:
    seconds = 31
    buf = make_buffer(seconds)
    bpm = 88
    beat = 60 / bpm
    bars = int(seconds / (beat * 4)) + 1
    chords = [
        [41, 57, 60, 64, 67],
        [40, 55, 59, 62, 66],
        [38, 53, 57, 60, 64],
        [36, 52, 55, 59, 62],
    ]
    rng = random.Random(31)
    for bar in range(bars):
        notes = chords[bar % len(chords)]
        start = bar * beat * 4
        for idx, note in enumerate(notes[1:]):
            add_sine(
                buf, start, beat * 4 + 0.9, midi(note), 0.052,
                attack=0.08, release=0.8, decay=0.28, detune=0.1,
                harmonics=((1, 1), (2, 0.18), (3, 0.07), (5, 0.02)),
            )
        add_sine(buf, start, beat * 4, midi(notes[0] - 12), 0.09, attack=0.04,
                 release=0.3, decay=1.1, harmonics=((1, 1), (2, 0.14)))
        if start < seconds - 1:
            for b in range(4):
                if b in (0, 2):
                    add_kick(buf, start + b * beat, 0.16)
                if b in (1, 3):
                    add_snare(buf, start + b * beat, 0.055, rng)
                add_hat(buf, start + b * beat + beat * 0.5, 0.022, rng)

    for beat_index in range(int(seconds / beat)):
        at = beat_index * beat
        if at > 0.8 and rng.random() < 0.35:
            note = [72, 74, 76, 79, 81][rng.randrange(5)]
            add_sine(buf, at, 1.5, midi(note), 0.026, attack=0.08, release=1.1,
                     decay=1.0, harmonics=((1, 1), (2, 0.12)))

    for _ in range(1600):
        at = rng.uniform(0, seconds - 0.05)
        idx = int(at * SR)
        buf[idx] += rng.uniform(-1, 1) * rng.uniform(0.0015, 0.006)
    add_space_echo(buf, 0.12)
    fade(buf, 1.0, 3.0)
    normalise(buf, 0.7)
    return buf


def fade(buf: list[float], fade_in: float, fade_out: float) -> None:
    n_in = int(fade_in * SR)
    n_out = int(fade_out * SR)
    for i in range(min(n_in, len(buf))):
        buf[i] *= i / n_in
    for i in range(min(n_out, len(buf))):
        buf[-1 - i] *= i / n_out


if __name__ == "__main__":
    write_wav("night-transit.wav", night_transit())
    write_wav("weightless.wav", weightless())
    write_wav("afterglow.wav", afterglow())
