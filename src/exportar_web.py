"""Construye la app web en dist/ a partir de web/ (código) y data/temas/ (contenido).

Uso:
    python src/exportar_web.py              -> genera dist/
    python -m http.server 8000 -d dist      -> prueba en http://localhost:8000

GitHub Actions ejecuta este mismo script para publicar la app en GitHub Pages.
"""
import hashlib
import json
import re
import shutil
from pathlib import Path

from banco import DATA_DIR, cargar_tema

RAIZ = Path(__file__).resolve().parent.parent
WEB = RAIZ / "web"
DIST = RAIZ / "dist"
FICHEROS_TEMA = ["ley.md", "resumen.md", "cuestionario.json", "mapa_mental.mmd"]
EXT_AUDIO = {".mp3", ".m4a", ".ogg", ".wav"}


def titulos_articulos(ley: str) -> dict[int, str]:
    return {int(n): t.strip() for n, t in re.findall(r"^### Artículo (\d+)\.\s*(.*)$", ley, flags=re.M)}


def titulo_audio(nombre: str, titulos: dict[int, str]) -> str:
    m = re.match(r"art_(\d+)", nombre)
    if m:
        n = int(m.group(1))
        return f"Artículo {n}. {titulos.get(n, '')}".strip()
    return "Introducción" if nombre.startswith("intro") else nombre.replace("_", " ")


def exportar_tema(carpeta: Path, destino: Path) -> dict | None:
    cuestionario = carpeta / "cuestionario.json"
    if not cuestionario.exists():
        return None
    tema = cargar_tema(cuestionario)
    destino.mkdir(parents=True, exist_ok=True)
    partes = []
    for f in FICHEROS_TEMA:
        if (carpeta / f).exists():
            shutil.copy2(carpeta / f, destino / f)
            partes.append(f.split(".")[0])
    ley = (carpeta / "ley.md").read_text(encoding="utf-8") if (carpeta / "ley.md").exists() else ""
    titulos = titulos_articulos(ley)
    audios = []
    carpeta_audio = carpeta / "audio"
    if carpeta_audio.is_dir():
        (destino / "audio").mkdir(exist_ok=True)
        for a in sorted(p for p in carpeta_audio.iterdir() if p.suffix.lower() in EXT_AUDIO):
            shutil.copy2(a, destino / "audio" / a.name)
            audios.append({"fichero": f"audio/{a.name}", "titulo": titulo_audio(a.stem, titulos)})
    return {
        "id": carpeta.name,
        "nombre": tema.nombre,
        "preguntas": len(tema.preguntas),
        "partes": partes,
        "audios": audios,
    }


def main() -> None:
    if DIST.exists():
        shutil.rmtree(DIST)
    shutil.copytree(WEB, DIST)
    temas = []
    for carpeta in sorted(d for d in DATA_DIR.iterdir() if d.is_dir() and not d.name.startswith(("_", "00_"))):
        info = exportar_tema(carpeta, DIST / "temas" / carpeta.name)
        if info:
            temas.append(info)
            print(f"  {info['id']}: {info['preguntas']} preguntas, {len(info['audios'])} audios")
    (DIST / "temas" / "index.json").write_text(json.dumps({"temas": temas}, ensure_ascii=False, indent=1), encoding="utf-8")

    # Lista de ficheros para el modo sin conexión y versión de caché (cambia si cambia cualquier fichero)
    ficheros = sorted(p.relative_to(DIST).as_posix() for p in DIST.rglob("*") if p.is_file() and p.name != "sw.js")
    h = hashlib.sha256()
    for f in ficheros:
        h.update(f.encode())
        h.update((DIST / f).read_bytes())
    version = h.hexdigest()[:12]
    precache = [f for f in ficheros if not f.startswith("temas/") or "/audio/" not in f]
    sw = (DIST / "sw.js").read_text(encoding="utf-8")
    sw = sw.replace("__VERSION__", version).replace('"__PRECACHE__"', json.dumps(["./"] + precache))
    (DIST / "sw.js").write_text(sw, encoding="utf-8")
    print(f"App generada en {DIST} (versión {version}, {len(temas)} temas)")


if __name__ == "__main__":
    main()
