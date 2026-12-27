#!/usr/bin/env python3
"""Align the exact narration transcript to Whisper token timings (monotonic DP)."""
import json
import re
import unicodedata

SCRIPT = """<breath>Осаждённые римляне выбрасывали хлеб врагу, хотя еды у них почти не осталось.<short pause>Дело в том, что галлы осадили Капитолий и решили не штурмовать, а ждать.<short pause>Голод должен был сломать римлян быстрее любого тарана.<short pause>Римляне понимали: если враг узнает, что запасы на исходе, он пойдёт на приступ.<short pause><whispering>И тогда они сделали странное: начали выбрасывать буханки хлеба за стены.<short pause><chuckles>Солдаты смеялись: «Мы выбрасываем последний хлеб?»<short pause>«Может, ещё и вино выльем?»<long pause>Но через день галлы увидели свежие буханки прямо у своих ног.<short pause>Потом ещё.<short pause>Потом ещё.<short pause><chuckle>Они решили: у римлян столько еды, что они швыряют её врагу.<short pause>Осада потеряла смысл.<short pause><whispering>И вот здесь самое странное: хлеб был последним.<short pause>Римляне выбрасывали не излишки, а остатки.<short pause><chuckles>Это как если бы ты показал пустой холодильник, но сделал вид, что у тебя банкет.<long pause>Галлы думали, что хлеб говорит о запасах.<short pause><whispering>А хлеб говорил о страхе.<short pause>Римляне не кормили врага — они кормили его сомнением.<long pause>У стен лежала буханка хлеба, а в городе — пустой амбар."""


def norm(s):
    s = s.lower().replace('ё', 'е')
    return ''.join(c for c in s if c.isalpha() or c.isdigit())


def main():
    d = json.load(open('whisper_out.json'))
    # token stream with char-level millisecond times
    chars, times = [], []
    for seg in d['transcription']:
        for tok in seg['tokens']:
            t = tok['text'].strip()
            if not t or t.startswith('[_') or t.endswith('_]'):
                continue
            a = tok['offsets']['from'] / 1000.0
            b = tok['offsets']['to'] / 1000.0
            ct = norm(t)
            if not ct:
                continue
            for i, ch in enumerate(ct):
                chars.append(ch)
                frac = (i + 0.5) / len(ct)
                times.append(a + (b - a) * frac)

    # exact transcript as [word, char_start, char_end]
    clean = re.sub(r'<[^>]+>', ' ', SCRIPT)
    words, cs = [], 0
    for m in re.finditer(r'[^\s]+', clean):
        n = norm(m.group())
        words.append((m.group(), cs, cs + len(n)))
        cs += len(n)
    target = ''.join(chars[i] for i in range(len(chars)))  # not used except length
    T = ''.join(norm(w[0]) for w in words)
    N, M = len(T), len(chars)
    print('target chars', N, 'whisper chars', M, 'words', len(words))

    # Monotonic alignment DP: match +2, mismatch -1, gap -1.2
    match, mismatch, gap = 2.0, -1.0, -1.2
    prev = [(-1e9, 0) for _ in range(M + 1)]  # (score, src_char_index or -1 for gap in T)
    prev[0] = (0.0, -1)
    back = []
    for i in range(1, N + 1):
        cur = [(-1e9, 0) for _ in range(M + 1)]
        row = [0] * (M + 1)
        cur[0] = (prev[0][0] + gap, -1)
        row[0] = 1
        tc = T[i - 1]
        for j in range(1, M + 1):
            best, src = prev[j][0] + gap, -1  # gap in target
            if cur[j - 1][0] + gap > best:
                best, src = cur[j - 1][0] + gap, -2  # gap in whisper
            s = prev[j - 1][0] + (match if tc == chars[j - 1] else mismatch)
            if s > best:
                best, src = s, j - 1
            cur[j] = (best, src)
            row[j] = 1 if src == -1 else (2 if src == -2 else 3)
        back.append(row)
        prev = cur

    # traceback
    i, j = N, M
    align = {}  # target char index -> whisper char index
    while i > 0 or j > 0:
        if i == 0:
            j -= 1
            continue
        op = back[i - 1][j]
        if op == 3:
            align[i - 1] = j - 1
            i -= 1; j -= 1
        elif op == 1:
            i -= 1
        else:
            j -= 1

    out = []
    for wd, a, b in words:
        idx = [align[k] for k in range(a, b) if k in align]
        if idx:
            s = times[min(idx)]
            e = times[max(idx)] + 0.08
            # extend to cover all aligned chars
            e = max(e, times[max(idx)] + 0.06)
        else:
            s = e = (out[-1]['e'] if out else 0.0)
        out.append({'w': wd, 's': round(s, 3), 'e': round(e, 3)})

    # monotonically enforce non-overlap and sane duration
    for k in range(1, len(out)):
        if out[k]['s'] < out[k - 1]['e'] - 0.02:
            out[k]['s'] = out[k - 1]['e']
        if out[k]['e'] < out[k]['s'] + 0.04:
            out[k]['e'] = out[k]['s'] + 0.06
    print('first', out[:5])
    print('last', out[-5:])
    print('span', out[0]['s'], out[-1]['e'])
    json.dump(out, open('words_aligned.json', 'w'), ensure_ascii=False)

    # captions: 2–4 words per card, max ~34 chars, aligned to word times
    caps = []
    cur = []
    for x in out:
        cur.append(x)
        txt = ' '.join(y['w'] for y in cur)
        if len(cur) >= 3 and len(txt) >= 20 or len(cur) >= 4 or len(txt) >= 34:
            caps.append({'start': round(cur[0]['s'] * 30), 'end': round(cur[-1]['e'] * 30),
                         'text': txt.replace('«', '«').replace('»', '»')})
            cur = []
    if cur:
        caps.append({'start': round(cur[0]['s'] * 30), 'end': round(cur[-1]['e'] * 30),
                     'text': ' '.join(y['w'] for y in cur)})
    for k in range(1, len(caps)):
        if caps[k]['start'] < caps[k - 1]['end'] + 2:
            caps[k]['start'] = caps[k - 1]['end'] + 2
        if caps[k]['end'] <= caps[k]['start']:
            caps[k]['end'] = caps[k]['start'] + 6
    with open('web/words.js', 'w') as f:
        f.write('export const WORDS = ' + json.dumps(out, ensure_ascii=False) + ';\n')
    with open('web/captions.js', 'w') as f:
        f.write('export const CAPS = ' + json.dumps(caps, ensure_ascii=False) + ';\n')
    print('captions', len(caps))


if __name__ == '__main__':
    main()
