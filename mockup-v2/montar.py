"""Prepara as artes: fotos viram fotos.js (o navegador exige pra aplicar filtro sem servidor), recortes perdem o verde.
Uso: py montar.py"""
import base64, io, pathlib, sys
from PIL import Image, ImageChops, ImageFilter
AQUI = pathlib.Path(__file__).parent
FONTE = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else AQUI.parent / "arte-fonte"

def ultima(nome):
    return max((p for p in FONTE.glob(f"{nome}-v*.*")), key=lambda p: int(p.stem.rsplit("-v", 1)[1]))

def recorta(m):
    r, g, b = m.convert("RGB").split()
    maior = ImageChops.lighter(r, b)
    verde = ImageChops.subtract(g, maior)                       # quanto o verde passa das outras cores
    alfa = verde.point(lambda v: 255 - min(255, max(0, (v - 12) * 3)))
    alfa = alfa.filter(ImageFilter.MinFilter(3))
    return Image.merge("RGBA", (r, ImageChops.darker(g, maior), b, alfa))

linhas = []
for n in ["praia", "por-do-sol", "noite", "retrato", "viagem", "espelho", "festa", "gato", "flores"]:
    m = Image.open(ultima(n)).convert("RGB")
    w, h = m.size
    L, A = (w, w * 3 // 4) if w * 3 <= h * 4 else (h * 4 // 3, h)
    m = m.crop(((w - L) // 2, (h - A) // 2, (w + L) // 2, (h + A) // 2)).resize((1280, 960), Image.LANCZOS)
    f = io.BytesIO(); m.save(f, "JPEG", quality=84)
    linhas.append(f'"{n}":"data:image/jpeg;base64,{base64.b64encode(f.getvalue()).decode()}"')
(AQUI / "fotos.js").write_text("const FOTOS={" + ",\n".join(linhas) + "};\n", encoding="utf-8")

c = recorta(Image.open(ultima("camera"))); c = c.crop(c.getchannel("A").point(lambda v: 255 * (v > 40)).getbbox())
c.thumbnail((900, 900)); c.save(AQUI / "img/camera.webp", quality=90)
a = recorta(Image.open(ultima("adesivos"))); w, h = a.size
COL = [0, 411, 812, 1254]  # cortes medidos na folha v1: os óculos passam do terço
for i, n in enumerate("cereja laco estrela coracao globo margarida borboleta sol oculos".split()):
    x, y = i % 3, i // 3
    p = a.crop((COL[x] * w // 1254, y * h // 3, COL[x + 1] * w // 1254, (y + 1) * h // 3))
    p = p.crop(p.getchannel("A").point(lambda v: 255 * (v > 40)).getbbox()); p.thumbnail((260, 260)); p.save(AQUI / f"img/{n}.webp", quality=90)
print("ok")

# Versão de um arquivo só (abre em qualquer lugar, sem as pastas do lado)
import re
def dado(m):
    return "data:image/webp;base64," + base64.b64encode((AQUI / "img" / f"{m}.webp").read_bytes()).decode()
le = lambda n: (AQUI / n).read_text(encoding="utf-8")
h = le("index.html").replace('<link rel="stylesheet" href="estilo.css">', "<style>" + le("estilo.css") + "</style>")
imgs = "const IMG={" + ",".join(f'"{p.stem}":"{dado(p.stem)}"' for p in (AQUI / "img").glob("*.webp")) + "};"
js = le("app.js").replace('"img/"+f.slice(1)+".webp"', "IMG[f.slice(1)]")
js = re.sub(r"img/\$\{(n|y\[2\])\}\.webp", r"${IMG[\1]}", js)
assert "img/" not in js
for m in ("camera", "borboleta"):
    h = h.replace(f'src="img/{m}.webp"', f'src="{dado(m)}"')
for a, t in [("fotos.js", le("fotos.js")), ("filtros.js", le("filtros.js")), ("app.js", imgs + js)]:
    h = h.replace(f'<script src="{a}"></script>', "<script>" + t + "</script>")
(AQUI.parent / "Raissa-mockup-v2.html").write_text(h, encoding="utf-8")
print("arquivo único:", len(h) // 1024, "KB")
