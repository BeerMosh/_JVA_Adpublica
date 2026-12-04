"""Genera mapa_mental.html (abrir con el navegador) a partir de mapa_mental.mmd de cada tema."""
from pathlib import Path

from banco import DATA_DIR

PLANTILLA = """<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Mapa mental - {titulo}</title>
<style>body{{font-family:sans-serif;margin:16px;background:#fff}} .mermaid{{overflow:auto}}</style>
</head><body>
<h2>{titulo}</h2>
<pre class="mermaid">
{mmd}
</pre>
<script type="module">
import mermaid from "https://cdn.jsdelivr.net/npm/mermaid@11.4.1/dist/mermaid.esm.min.mjs";
mermaid.initialize({{ startOnLoad: true }});
</script>
</body></html>
"""


def main() -> None:
    for mmd in sorted(DATA_DIR.glob("[!_]*/mapa_mental.mmd")):
        html = mmd.with_suffix(".html")
        html.write_text(PLANTILLA.format(titulo=mmd.parent.name, mmd=mmd.read_text(encoding="utf-8")), encoding="utf-8")
        print("Generado:", html)


if __name__ == "__main__":
    main()
