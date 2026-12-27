#!/usr/bin/env python3
"""Fail if any QA preview frame is black or visually flat."""
import glob
import numpy as np
from PIL import Image

bad = []
for f in sorted(glob.glob('preview/f*.png')):
    a = np.asarray(Image.open(f).convert('RGB')).astype(float)[:1500]
    m, s = a.mean(), a.std()
    if m < 8 or s < 12:
        bad.append((f, round(m, 1), round(s, 1)))
print('BLACK/DULL:', bad)
assert not bad
