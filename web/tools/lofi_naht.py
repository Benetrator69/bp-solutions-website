"""Teil B: Pegel an der Nahtstelle (Ende -> Anfang) einer Schleife, verglichen mit Blockgrenzen im Inneren.
Aufruf: web/tools/.venv/bin/python web/tools/lofi_naht.py web/public/lofi/lofi-*.m4a
Je Datei: Länge, Einbruch an der Naht und größter Einbruch an 5 inneren Stellen (dB). ok, wenn Naht <= innen + 1 dB."""
import subprocess, sys
import numpy as np

SR, WIN, AROUND = 44100, 0.05, 2.0

def pcm(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(raw, dtype='<f4').reshape(-1, 2)
    # ffmpeg hängt die AAC-Polsterung (10-20 ms Stille) an; gemessen wird die vom Container erklärte Länge.
    dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path],
                               capture_output=True, check=True, text=True).stdout)
    return x[:round(dur * SR)]

def dip(seg):
    w = int(WIN * SR); k = len(seg) // w
    rms = 20 * np.log10(np.sqrt((seg[:k * w].reshape(k, w, 2) ** 2).mean(axis=(1, 2))) + 1e-9)
    mid = rms[k // 2 - 4:k // 2 + 4]
    return float(np.median(rms) - mid.min())

def main(paths):
    bad = 0
    for p in paths:
        x = pcm(p); n = int(AROUND * SR)
        seam = dip(np.concatenate([x[-n:], x[:n]]))
        inner = max(dip(x[c - n:c + n]) for c in (len(x) * f // 6 for f in range(1, 6)))
        ok = seam <= inner + 1.0
        bad += not ok
        print(f"{'ok  ' if ok else 'FAIL'} {p}: {len(x) / SR:.2f} s, Naht {seam:.2f} dB, innen max {inner:.2f} dB")
    return 1 if bad else 0

if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
