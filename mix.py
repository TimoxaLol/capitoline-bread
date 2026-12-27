#!/usr/bin/env python3
"""Deterministic voice (boosted) + procedural SFX mix for «Хлеб Капитолия». No music.

SFX are aligned to exact word timestamps from words_aligned.json and to the physical
bread-throw arcs in web/scene.js. Voice stays in the foreground; no ducking, no timing shift.
"""
import json, os, re, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
VOICE = os.path.join(HERE, 'voice_loud.wav')
W = json.load(open(os.path.join(HERE, 'words_aligned.json')))
DUR = 73.18


def t(word):
    for x in W:
        if x['w'].lower().startswith(word.lower()):
            return x['s']
    raise KeyError(word)


THROWS = [(1.95, 1.25), (3.05, 1.30), (22.35, 1.20), (23.70, 1.20), (25.10, 1.25),
          (37.80, 1.15), (39.60, 1.15), (41.20, 1.20)]
EVENTS = [('wind', 0.0, DUR, 0.022)]
for launch, flight in THROWS:
    EVENTS.append(('throw', launch, 0.85, 0.11))
    EVENTS.append(('land', launch + flight - 0.03, 0.55, 0.14))
EVENTS += [
    ('wood',   t('штурмовать') - 0.10, 1.30, 0.09),
    ('wood',   t('тарана') - 0.10,     1.30, 0.10),
    ('steps',  t('галлы') - 0.30,      1.80, 0.08),
    ('steps',  t('Осада') - 0.20,      1.80, 0.09),
    ('murmur', t('смеялись') - 0.10,   1.90, 0.09),
    ('clay',   t('вино') - 0.05,       0.65, 0.07),
    ('crackle', 32.40, 9.00, 0.038),
    ('crackle', 41.40, 5.50, 0.032),
    ('clay',   t('сделал') - 0.05,     0.65, 0.06),
    ('stone',  t('стен') - 0.25,       1.60, 0.08),
    ('steps',  t('У') - 0.30,          1.80, 0.07),
]


def run(cmd):
    return subprocess.check_output(cmd, stderr=subprocess.STDOUT, text=True)


def measure(path):
    out = run(['ffmpeg', '-hide_banner', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'])
    i = re.findall(r'I:\s*(-?[0-9.]+) LUFS', out)
    tp = re.findall(r'Peak:\s*(-?[0-9.]+) dBFS', out)
    return (float(i[-1]) if i else -16.0, float(tp[-1]) if tp else -1.0)


def main():
    inputs = ['-i', VOICE]
    parts = [f'[0:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:{DUR},asetpts=PTS-STARTPTS[v]']
    labels = ['[v]']
    for i, (name, start, dur, gain) in enumerate(EVENTS, 1):
        p = os.path.join(HERE, 'sfx', name + '.wav')
        inputs += ['-i', p]
        fade_out = max(0.05, min(0.6, dur * 0.2))
        parts.append(f'[{i}:a]aresample=48000,aformat=channel_layouts=stereo,'
                     f'atrim=0:{dur},asetpts=PTS-STARTPTS,'
                     f'afade=t=in:st=0:d={min(0.04, dur*0.2):.3f},'
                     f'afade=t=out:st={dur-fade_out:.3f}:d={fade_out:.3f},'
                     f'volume={gain}[s{i}]')
        delay = max(0, int(round(start * 1000)))
        parts.append(f'[s{i}]adelay={delay}|{delay}[d{i}]')
        labels.append(f'[d{i}]')
    parts.append(''.join(labels) + f'amix=inputs={len(labels)}:duration=first:'
                                   'dropout_transition=0:normalize=0,'
                                   f'atrim=0:{DUR},alimiter=limit=0.89:level=false[raw]')
    raw = os.path.join(HERE, 'mix_raw.wav')
    subprocess.run(['ffmpeg', '-y', '-v', 'error', *inputs,
                    '-filter_complex', ';'.join(parts), '-map', '[raw]',
                    '-c:a', 'pcm_s16le', raw], check=True)
    measured, peak = measure(raw)
    gain_db = -13.2 - measured
    final = os.path.join(HERE, 'mix.m4a')
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', raw,
                    '-af', f'volume={gain_db:.2f}dB,alimiter=limit=0.88:level=false',
                    '-t', str(DUR), '-c:a', 'aac', '-b:a', '192k', final], check=True)
    mi, mp = measure(final)
    print(f'raw I={measured:.2f} LUFS peak={peak:.2f} dBFS; gain={gain_db:+.2f} dB')
    print(f'final I={mi:.2f} LUFS peak={mp:.2f} dBFS; events={len(EVENTS)}; {final}')


if __name__ == '__main__':
    main()
