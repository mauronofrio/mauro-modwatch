"""Converte i font (TTF, licenza OFL) nel formato a pixel di ModWatch: assets/fonts/<id>.bin.

Ogni .bin è un pacchetto dei file da scrivere sull'orologio, uno dopo l'altro:
  1 byte lunghezza del nome, il nome, 4 byte lunghezza dei dati (little endian), i dati.
Dentro, per ogni grandezza h (altezza in pixel, come g.setFont("Vector", h)):
  mwfont.<h>   i caratteri, per colonne dall'alto in basso, bit consecutivi (g.setFontCustom)
  mwfont.<h>w  la larghezza di ogni carattere, un byte ciascuno
e mwfont.json ({id, name, sizes}). Tutte le grandezze: caratteri 32-255 (latin-1, con gli accenti); dalla 56 in su, dopo il 127, solo °.
assets/fonts/fonts.json elenca i font. Licenze e autori: assets/fonts/licenze/.

  python tools/fonts.py <cartella con i TTF>
I TTF vengono da github.com/google/fonts (ofl/...): non sono nel repository, i pacchetti sì.
"""
import json, struct, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

TEXT = [12, 14, 16, 18, 20, 22, 24, 26, 28, 30]
BIG = [34, 40, 48, 56, 64, 72]
FONTS = [
    # id, nome, file, peso (font variabili), soglia (più bassa = tratti più spessi)
    ("pixel", "Pixel", "PixelifySans[wght].ttf", 500, 128),
    ("tondo", "Arrotondato", "Nunito[wght].ttf", 700, 120),
    ("stretto", "Stretto", "BarlowCondensed-SemiBold.ttf", None, 120),
    ("leggibile", "Leggibile", "AtkinsonHyperlegible-Bold.ttf", None, 125),
]
ROOT = Path(__file__).resolve().parent.parent / "assets" / "fonts"


def fit_size(path, weight, h):
    """La grandezza TTF con le proporzioni di Vector (misurate sul firmware): cifre alte il 73% di h,
    linea di base al 78%. Così a parità di grandezza un font occupa lo stesso spazio di Vector."""
    best = None
    for s in range(4, 3 * h):
        f = ImageFont.truetype(str(path), s)
        if weight:
            f.set_variation_by_axes([weight])
        top, bottom = f.getbbox("8", anchor="ls")[1::2]
        if bottom - top > 0.73 * h + 0.5:
            break
        best = f
    return best, round(0.78 * h)


def glyph(font, ascent, h, ch, threshold):
    """Il carattere in una cella alta h: largo quanto il suo spazio, ma senza tagliare l'inchiostro."""
    left, _, right, _ = font.getbbox(ch, anchor="ls")
    shift = max(0, -left)
    w = max(1, round(font.getlength(ch)) + shift, right + shift)
    img = Image.new("L", (w + 4, h), 0)
    ImageDraw.Draw(img).text((shift, ascent), ch, font=font, fill=255, anchor="ls")
    img = img.crop((0, 0, w, h))
    return w, [[1 if img.getpixel((x, y)) >= threshold else 0 for y in range(h)] for x in range(w)]


def convert(src, fid, name, file, weight, threshold):
    files = {}
    for h in TEXT + BIG:
        font, ascent = fit_size(src / file, weight, h)
        bits, widths = [], []
        for c in range(32, 256):
            # Sempre 32-255, così ogni carattere ha la sua larghezza; nelle grandezze dell'ora (56 e oltre)
            # dopo il 127 c'è solo ° (gli altri larghi 0, non si disegnano): pesano la metà
            if h >= 56 and c > 127 and c != 176:
                widths.append(0)
                continue
            w, cols = glyph(font, ascent, h, chr(c), threshold)
            widths.append(min(w, 255))
            for col in cols:
                bits.extend(col)
        bits += [0] * (-len(bits) % 8)
        files[f"mwfont.{h}"] = bytes(int("".join(map(str, bits[i:i + 8])), 2) for i in range(0, len(bits), 8))
        files[f"mwfont.{h}w"] = bytes(widths)
    files["mwfont.json"] = json.dumps({"id": fid, "name": name, "sizes": TEXT + BIG}, separators=(",", ":")).encode()
    pack = b"".join(struct.pack("B", len(n)) + n.encode() + struct.pack("<I", len(d)) + d for n, d in files.items())
    (ROOT / f"{fid}.bin").write_bytes(pack)
    return len(pack)


if __name__ == "__main__":
    src = Path(sys.argv[1])
    ROOT.mkdir(parents=True, exist_ok=True)
    index = []
    for f in FONTS:
        size = convert(src, *f)
        index.append({"id": f[0], "name": f[1]})
        print(f[1], round(size / 1024), "KB")
    (ROOT / "fonts.json").write_text(json.dumps(index, indent=1), encoding="utf-8")
