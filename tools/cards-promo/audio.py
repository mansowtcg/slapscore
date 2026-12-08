# Música original y efectos para el vídeo promo de las cartas (todo sintetizado aquí, sin muestras de nadie).
# 120 BPM, la menor (Am F C G), 33 s. Los efectos llegan de promo.js (window.SFX) para ir clavados con la imagen.
import json, sys
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile

SR = 48000
BEAT = 0.5; BAR = 2.0
DUR = float(sys.argv[2]) if len(sys.argv) > 2 else 33.0
SFX = json.load(open(sys.argv[1]))
OUT = sys.argv[3] if len(sys.argv) > 3 else 'audio.wav'
N = int((DUR + 3) * SR)
rng = np.random.default_rng(11)

def mtof(m): return 440.0 * 2 ** ((m - 69) / 12)
def lp(x, f, order=2): return sosfilt(butter(order, min(f, SR / 2 - 100), 'low', fs=SR, output='sos'), x)
def hp(x, f, order=2): return sosfilt(butter(order, f, 'high', fs=SR, output='sos'), x)
def bp(x, lo, hi, order=2): return sosfilt(butter(order, [lo, min(hi, SR / 2 - 100)], 'band', fs=SR, output='sos'), x)
def secs(d): return int(d * SR)
def tt(n): return np.arange(n) / SR

TBL = 4096
def saw_table(nh):
    ph = np.arange(TBL) / TBL; w = np.zeros(TBL)
    for k in range(1, nh + 1): w += np.sin(2 * np.pi * k * ph) / k
    return np.append(w * (2 / np.pi), 0)
SAWS = [(250, saw_table(80)), (700, saw_table(28)), (1600, saw_table(12)), (1e9, saw_table(5))]
def saw(f, n, ph0=0.0):
    tab = next(tb for lim, tb in SAWS if f < lim); tab[-1] = tab[0]
    ph = (ph0 + np.arange(n) * f / SR) % 1.0
    return np.interp(ph * TBL, np.arange(TBL + 1), tab)
def sine(f, n, ph0=0.0): return np.sin(2 * np.pi * (ph0 + np.cumsum(np.broadcast_to(f, (n,)) / SR)))

class Bus:
    def __init__(self): self.L = np.zeros(N); self.R = np.zeros(N)
    def add(self, t, x, gain=1.0, pan=0.0, right=None):
        i = secs(t); xl = x; xr = x if right is None else right
        if i >= N: return
        n = min(len(xl), N - i)
        gl = gain * np.sqrt(0.5 * (1 - pan)) * np.sqrt(2); gr = gain * np.sqrt(0.5 * (1 + pan)) * np.sqrt(2)
        self.L[i:i + n] += xl[:n] * gl; self.R[i:i + n] += xr[:n] * gr
    def arr(self): return np.stack([self.L, self.R])

def env(n, a, d, s=0.0, r=0.0, hold=None):
    """ataque, caída hasta s, se mantiene hasta hold (s) y suelta en r"""
    e = np.zeros(n); t = tt(n)
    hold = hold if hold is not None else n / SR
    e = np.where(t < a, t / max(a, 1e-4), s + (1 - s) * np.exp(-(t - a) / max(d, 1e-4)))
    if r > 0: e = e * np.where(t > hold, np.exp(-(t - hold) / r), 1)
    return e

# ---------- instrumentos ----------
def kick():
    n = secs(0.5); t = tt(n)
    f = 46 + 110 * np.exp(-t / 0.035); x = sine(f, n) * np.exp(-t / 0.28)
    click = hp(rng.standard_normal(n), 2000) * np.exp(-t / 0.004) * 0.25
    return np.tanh(1.6 * (x + click)) * 0.9
def clap():
    n = secs(0.35); t = tt(n); nz = rng.standard_normal(n)
    e = np.zeros(n)
    for k, d in enumerate([0, 0.011, 0.022]): e += np.where(t >= d, np.exp(-(t - d) / 0.008), 0) * (0.8 if k < 2 else 1)
    e += np.where(t >= 0.022, np.exp(-(t - 0.022) / 0.11), 0) * 0.55
    return bp(nz, 900, 3200) * e * 1.4
def hat(open_=False):
    n = secs(0.35 if open_ else 0.08); t = tt(n)
    return hp(rng.standard_normal(n), 7500) * np.exp(-t / (0.16 if open_ else 0.028))
def crash():
    n = secs(2.4); t = tt(n)
    return hp(rng.standard_normal(n), 3500) * np.exp(-t / 0.9) * (1 - np.exp(-t / 0.004))
def snare():
    n = secs(0.25); t = tt(n)
    return (bp(rng.standard_normal(n), 1200, 6000) * np.exp(-t / 0.07) + sine(190 + 60 * np.exp(-t / 0.02), n) * np.exp(-t / 0.05) * 0.6)
def pad_note(m, dur, cut):
    n = secs(dur + 0.8); L = np.zeros(n); R = np.zeros(n)
    for det, pan in [(-0.11, -0.8), (0.0, 0.0), (0.12, 0.8)]:
        v = saw(mtof(m + det), n, rng.random())
        L += v * (1 - pan) * 0.5; R += v * (1 + pan) * 0.5
    e = env(n, 0.18, 0.6, 0.75, 0.35, hold=dur)
    return lp(L * e, cut, 2), lp(R * e, cut, 2)
def bass_note(m, dur):
    n = secs(dur + 0.05); t = tt(n); f = mtof(m)
    x = 0.6 * saw(f, n) + 0.8 * sine(f, n)
    return lp(x, 520, 2) * env(n, 0.004, 0.14, 0.55, 0.03, hold=dur * 0.85)
def pluck(m, cut=3600):
    n = secs(0.32); f = mtof(m)
    x = saw(f, n) + 0.4 * saw(f * 1.005, n, 0.3)
    return lp(x, cut, 2) * env(n, 0.002, 0.11)

# ---------- música ----------
CH = [('Am', [57, 60, 64, 69], 45), ('F', [53, 57, 60, 65], 41), ('C', [55, 60, 64, 67], 48), ('G', [55, 59, 62, 67], 43)]
drums, bass, pad, arp, fx = Bus(), Bus(), Bus(), Bus(), Bus()
bars = int(np.ceil(DUR / BAR))
END_MUSIC = 31.0                      # golpe final; luego solo el acorde
def section(t):
    if t < 4: return 'intro'
    if t < 10: return 'a'
    if t < 19: return 'b'
    if t < 24: return 'break'
    if t < END_MUSIC: return 'c'
    return 'end'
kicks = []
for b in range(bars):
    t0 = b * BAR; name, notes, root = CH[b % 4]
    # pad: un acorde por compás (en el intro, el filtro se va abriendo)
    for j in range(2):
        tc = t0 + j * BAR / 2
        if tc >= DUR: break
        sec = section(tc)
        if sec == 'end': continue
        cut = {'intro': 350 + 2100 * (tc / 4) ** 1.6, 'break': 1300}.get(sec, 2600)
        for m in notes:
            l, r = pad_note(m, BAR / 2, cut); pad.add(tc, l, 0.055, 0, right=r)
    for k in range(4):
        tb = t0 + k * BEAT
        if tb >= END_MUSIC: break
        sec = section(tb)
        if sec in ('a', 'b', 'c'):
            drums.add(tb, kick(), 0.85); kicks.append(tb)
            if k in (1, 3): drums.add(tb, clap(), 0.32, 0.05)
            drums.add(tb + BEAT / 2, hat(), 0.11, 0.25)
            if sec in ('b', 'c'):
                drums.add(tb + BEAT / 4, hat(), 0.05, -0.3); drums.add(tb + 3 * BEAT / 4, hat(), 0.05, -0.3)
                if k % 2 == 1: drums.add(tb + BEAT / 2, hat(True), 0.06, 0.3)
        # bajo: corcheas a contratiempo (y en el puente, notas largas)
        if sec in ('a', 'b', 'c'):
            bass.add(tb + BEAT / 2, bass_note(root, BEAT / 2), 0.5)
            if k == 0: bass.add(tb, bass_note(root - 12, BEAT / 2), 0.35)
        elif sec == 'break' and k == 0:
            bass.add(tb, bass_note(root, BAR * 0.95), 0.32)
        # arpegio a semicorcheas
        if sec in ('b', 'break', 'c'):
            pat = [0, 1, 2, 3, 2, 1, 3, 2]
            for s in range(4):
                ts = tb + s * BEAT / 4
                if ts >= END_MUSIC: break
                m = notes[pat[(k * 4 + s) % 8]] + 12
                arp.add(ts, pluck(m, 2200 if sec == 'break' else 3800), 0.05 if sec == 'break' else 0.065, 0.35 if s % 2 else -0.35)
# platillos al empezar cada parte y golpe final
for tc, g in [(4.0, 0.22), (10.0, 0.2), (16.0, 0.2), (24.0, 0.24), (27.0, 0.22), (END_MUSIC, 0.26)]: drums.add(tc, crash(), g, 0.1)
drums.add(END_MUSIC, kick(), 1.0); kicks.append(END_MUSIC)
# redobles antes de entrar
for a, b_ in [(3.0, 4.0), (23.0, 24.0)]:
    t = a; k = 0
    while t < b_ - 0.01:
        step = 0.25 if t < a + 0.5 else 0.125 if t < a + 0.75 else 0.0625
        drums.add(t, snare(), 0.08 + 0.22 * (t - a) / (b_ - a), 0); t += step
# acorde final que se queda sonando
for m in CH[0][1]:
    l, r = pad_note(m, 1.4, 2400); pad.add(END_MUSIC, l, 0.06, 0, right=r)
bass.add(END_MUSIC, bass_note(45, 1.2), 0.4)
# subidas de ruido antes de los cambios
def riser(d):
    n = secs(d); t = tt(n); nz = rng.standard_normal(n); out = np.zeros(n)
    bands = [(300, 700), (700, 1600), (1600, 3500), (3500, 8000), (8000, 16000)]
    pos = (t / d) ** 1.3 * (len(bands) - 1)
    for i, (lo, hi) in enumerate(bands): out += bp(nz, lo, hi) * np.clip(1 - abs(pos - i), 0, 1)
    return out * (t / d) ** 2
fx.add(2.0, riser(2.0), 0.22); fx.add(22.0, riser(2.0), 0.2)

# compresión lateral: el bombo «empuja» el bajo y los pads
side = np.ones(N); t_all = tt(N)
for k in kicks:
    i = secs(k); n = min(secs(0.35), N - i)
    if n > 0: side[i:i + n] = np.minimum(side[i:i + n], 1 - 0.65 * np.exp(-tt(n) / 0.11))
for bus in (bass, pad, arp): bus.L *= side; bus.R *= side

# ---------- efectos ----------
def whoosh(d=0.55):
    n = secs(d); t = tt(n); nz = rng.standard_normal(n); out = np.zeros(n)
    bands = [(250, 600), (600, 1300), (1300, 2800), (2800, 6000), (6000, 12000)]
    pos = np.sin(np.pi * t / d) * (len(bands) - 1)
    for i, (lo, hi) in enumerate(bands): out += bp(nz, lo, hi) * np.clip(1 - abs(pos - i), 0, 1)
    return out * np.sin(np.pi * t / d) ** 2 * 0.9
def impact(big=True):
    n = secs(1.4 if big else 0.6); t = tt(n)
    boom = sine(42 + 90 * np.exp(-t / 0.05), n) * np.exp(-t / (0.5 if big else 0.22))
    crack = lp(rng.standard_normal(n), 3000) * np.exp(-t / 0.05) * 0.7
    return np.tanh(1.4 * (boom + crack))
def thud():
    n = secs(0.4); t = tt(n)
    return sine(55 + 70 * np.exp(-t / 0.03), n) * np.exp(-t / 0.16) + bp(rng.standard_normal(n), 800, 2500) * np.exp(-t / 0.02) * 0.4
def stamp():
    n = secs(0.35); t = tt(n)
    return thud()[:n] * 0.8 + bp(rng.standard_normal(n), 1800, 5000) * np.exp(-t / 0.03) * 0.7
def pop():
    n = secs(0.12); t = tt(n)
    return sine(380 + 700 * (1 - np.exp(-t / 0.018)), n) * np.exp(-t / 0.045) + hp(rng.standard_normal(n), 3000) * np.exp(-t / 0.003) * 0.3
def tick():
    n = secs(0.05); t = tt(n)
    return bp(rng.standard_normal(n), 2500, 7000) * np.exp(-t / 0.006) + sine(2200, n) * np.exp(-t / 0.01) * 0.3
def ting(f0=1760.0):
    n = secs(1.6); t = tt(n); x = np.zeros(n)
    for r, d, a in [(1, 1.1, 1), (2.76, 0.55, 0.5), (5.4, 0.28, 0.25), (8.93, 0.14, 0.12)]: x += sine(f0 * r * (1 + 0.002 * np.sin(2 * np.pi * 5 * t)), n) * np.exp(-t / d) * a
    return x * (1 - np.exp(-t / 0.002)) * 0.5
def sparkle():
    n = secs(2.0); L = np.zeros(n); R = np.zeros(n)
    for k in range(16):
        s0 = secs(rng.random() * 1.6); f = rng.choice([2093, 2349, 2637, 3136, 3520, 4186]) * (1 + 0.01 * rng.standard_normal())
        x = ting(f)[: n - s0] * (0.25 + 0.25 * rng.random()); p = rng.uniform(-0.9, 0.9)
        L[s0:s0 + len(x)] += x * (1 - p) / 2; R[s0:s0 + len(x)] += x * (1 + p) / 2
    return L, R
def flutter():
    n = secs(0.75); t = tt(n); f = 38 - 26 * t / 0.75
    am = np.abs(np.sin(2 * np.pi * np.cumsum(f) / SR)) ** 3
    return bp(rng.standard_normal(n), 700, 4000) * am * np.exp(-t / 0.35) * 1.2
def scan():
    n = secs(2.1); t = tt(n)
    tone = lp(saw_sweep(n), 2200) * (0.6 + 0.4 * np.sin(2 * np.pi * 12 * t)) * 0.35
    blips = np.zeros(n)
    for k in range(int(2.0 / 0.125)):
        s0 = secs(k * 0.125); m = secs(0.03); f = rng.choice([1568, 1760, 2093, 2349, 2637])
        blips[s0:s0 + m] += sine(f, m) * np.exp(-tt(m) / 0.012) * 0.25
    hiss = bp(rng.standard_normal(n), 3000, 8000) * 0.05
    e = np.minimum(1, t / 0.08) * np.minimum(1, (2.1 - t) / 0.15)
    return (tone + blips + hiss) * e
def saw_sweep(n):
    t = tt(n); f = 260 * (3.4) ** (t / (n / SR))
    ph = np.cumsum(f) / SR % 1.0
    return np.interp(ph * TBL, np.arange(TBL + 1), SAWS[1][1])
def lift():
    n = secs(0.5); t = tt(n)
    return sine(220 * 4 ** (t / 0.5), n) * np.sin(np.pi * t / 0.5) ** 2 * 0.6 + ting(2637)[:n] * 0.3
SYN = {'whoosh': whoosh, 'impact': lambda: impact(True), 'hit': lambda: impact(False), 'thud': thud, 'stamp': stamp, 'pop': pop, 'tick': tick, 'ting': ting, 'flutter': flutter, 'scan': scan, 'lift': lift}
for t0, kind, g, pan in SFX:
    if kind == 'sparkle': l, r = sparkle(); fx.add(t0, l, 0.55 * g, 0, right=r)
    else: fx.add(t0, SYN[kind](), {'impact': 0.55, 'hit': 0.45, 'whoosh': 0.32, 'thud': 0.5, 'stamp': 0.45, 'pop': 0.32, 'tick': 0.25, 'ting': 0.3, 'flutter': 0.3, 'scan': 0.4, 'lift': 0.35}[kind] * g, pan)

# ---------- mezcla ----------
def reverb(x, secs_=1.6, wet=0.2):
    n = int(secs_ * SR); t = tt(n)
    ir = np.stack([lp(rng.standard_normal(n), 6000) * np.exp(-t / (secs_ / 5)) for _ in range(2)]); ir /= np.sqrt((ir ** 2).sum(axis=1, keepdims=True))
    return np.stack([fftconvolve(x[i], ir[i])[: x.shape[1]] for i in range(2)]) * wet
music = drums.arr() * 1.0 + bass.arr() * 1.0 + pad.arr() * 1.0 + arp.arr() * 1.0
music += reverb(pad.arr() + arp.arr() + 0.5 * drums.arr(), 1.8, 0.28)
sfx = fx.arr(); sfx += reverb(sfx, 1.2, 0.22)
mix = music * 0.8 + sfx * 1.0
mix = np.stack([hp(mix[0], 25), hp(mix[1], 25)])
mix = mix[:, : secs(DUR)]
# final: se apaga con la imagen
t = tt(mix.shape[1]); mix *= np.clip((DUR - t) / 1.0, 0, 1) ** 1.5
ref = np.percentile(np.abs(mix), 99.95); mix = mix / ref * 0.92
mix = np.tanh(1.25 * mix) / np.tanh(1.25)
mix = mix / np.max(np.abs(mix)) * 0.89
wavfile.write(OUT, SR, (mix.T * 32767).astype(np.int16))
print('ok', OUT, mix.shape[1] / SR, 's, rms dB', round(20 * np.log10(np.sqrt((mix ** 2).mean())), 1))
