#!/usr/bin/env python3
"""Deterministic procedural SFX (no music): ancient stone, bread, wind, fire, footsteps."""
import os
import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 48000
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sfx')
os.makedirs(OUT, exist_ok=True)
R = np.random.default_rng(390)


def save(name, x):
    x = np.clip(x, -0.98, 0.98)
    wavfile.write(os.path.join(OUT, name + '.wav'), SR, (x * 32767).astype(np.int16))


def noise(n):
    return R.standard_normal(n)


def bp(x, lo, hi, order=3):
    sos = signal.butter(order, [lo / (SR / 2), min(0.99, hi / (SR / 2))], btype='band', output='sos')
    return signal.sosfilt(sos, x)


def lp(x, hz, order=3):
    return signal.sosfilt(signal.butter(order, hz / (SR / 2), btype='low', output='sos'), x)


def env(n, a=0.01, d=0.10, sustain=0.6, r=0.20):
    e = np.ones(n)
    na, nd, nr = int(a * SR), int(d * SR), int(r * SR)
    e[:na] = np.linspace(0, 1, na)
    e[na:na + nd] = np.linspace(1, sustain, nd)
    e[max(0, n - nr):] *= np.linspace(1, 0, min(nr, n))
    return e


# 1) low wind + distant camp ambience (continuous, very quiet)
n = int(73.3 * SR)
t = np.arange(n) / SR
w = bp(noise(n), 60, 420, 2) * (0.55 + 0.35 * np.sin(2 * np.pi * 0.07 * t) + 0.20 * np.sin(2 * np.pi * 0.13 * t + 1.1))
w += bp(noise(n), 900, 2600, 2) * 0.06 * (0.5 + 0.5 * np.sin(2 * np.pi * 0.045 * t))
save('wind', w * env(n, 0.6, 0, 1, 1.2) * 0.35)

# 2) bread whoosh when thrown over the parapet
n = int(0.85 * SR); t = np.arange(n) / SR
sw = bp(noise(n), 180, 1400, 2) * np.sin(np.pi * t / 0.85) ** 1.4
sw += np.sin(2 * np.pi * (95 - 45 * t) * t) * np.exp(-t * 7) * 0.25
save('throw', sw * 0.55)

# 3) soft doughy loaf landing + a few crumbs
n = int(0.55 * SR); t = np.arange(n) / SR
th = lp(noise(n), 260, 3) * np.exp(-t * 18) * 1.4
th += np.sin(2 * np.pi * (78 * np.exp(-t * 6)) * t) * np.exp(-t * 14) * 0.55
for k in range(7):
    st = int((0.025 + k * 0.032 + R.random() * 0.02) * SR)
    m = min(int(0.035 * SR), n - st)
    if m > 0:
        th[st:st + m] += bp(noise(m), 1200, 4200) * np.exp(-np.arange(m) / (0.008 * SR)) * 0.10
save('land', th * 0.55)

# 4) gravel footsteps
n = int(1.8 * SR)
st = np.zeros(n)
for k in range(6):
    p = int((0.05 + k * 0.29 + R.random() * 0.04) * SR)
    m = min(int(0.22 * SR), n - p)
    tt = np.arange(m) / SR
    step = bp(noise(m), 180, 2400) * np.exp(-tt * 22)
    step += lp(noise(m), 160) * np.exp(-tt * 30) * 0.8
    st[p:p + m] += step * (0.75 + 0.25 * R.random())
save('steps', st * 0.42)

# 5) clay amphora clink
n = int(0.65 * SR); t = np.arange(n) / SR
cl = np.zeros(n)
for f, amp, dec in [(780, 0.6, 12), (1340, 0.35, 16), (2210, 0.16, 22)]:
    cl += np.sin(2 * np.pi * f * t) * np.exp(-t * dec) * amp
cl += bp(noise(n), 1600, 5200) * np.exp(-t * 60) * 0.35
save('clay', cl * 0.30)

# 6) campfire crackle
n = int(9.0 * SR)
cr = bp(noise(n), 120, 900) * 0.12
for k in range(160):
    p = int(R.random() * (n - 2000))
    m = int((0.008 + R.random() * 0.025) * SR)
    cr[p:p + m] += bp(noise(m), 900, 4800) * np.exp(-np.arange(m) / (0.004 * SR)) * (0.10 + R.random() * 0.28)
save('crackle', cr * env(n, 0.2, 0, 1, 0.3))

# 7) wooden ram / siege timber creak
n = int(1.3 * SR); t = np.arange(n) / SR
wd = bp(noise(n), 90, 620) * env(n, 0.08, 0.2, 0.5, 0.4)
wd += np.sin(2 * np.pi * (62 + 18 * np.sin(2 * np.pi * 1.3 * t)) * t) * env(n, 0.05, 0.3, 0.3, 0.5) * 0.22
save('wood', wd * 0.45)

# 8) heavy stone gate / masonry rumble
n = int(1.6 * SR); t = np.arange(n) / SR
st2 = lp(noise(n), 190) * env(n, 0.12, 0.3, 0.5, 0.6)
st2 += bp(noise(n), 220, 900) * env(n, 0.12, 0.4, 0.4, 0.6) * 0.35
save('stone', st2 * 0.50)

# 9) muffled soldiers' laughter / murmur (voice-like formant bursts, not words)
n = int(1.9 * SR); t = np.arange(n) / SR
murm = bp(noise(n), 220, 1100) * (0.5 + 0.5 * np.sin(2 * np.pi * 5.2 * t))
murm += bp(noise(n), 700, 2200) * np.maximum(0, np.sin(2 * np.pi * 3.1 * t)) * 0.35
save('murmur', murm * env(n, 0.12, 0.2, 0.7, 0.4) * 0.28)

print('wrote', sorted(os.listdir(OUT)))
