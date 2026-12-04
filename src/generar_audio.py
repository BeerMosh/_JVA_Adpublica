"""Genera el audio tipo audiolibro (MP3) de la ley de cada tema, un fichero por artículo.

Uso (en el PC, una sola vez):  pip install edge-tts
Después:                        python src\\generar_audio.py            (todos los temas)
                                python src\\generar_audio.py 01_lcsp   (solo los temas que empiecen así)

Motores de voz, por orden de preferencia:
  1. OpenAI (la voz más natural). Se usa si existe la variable de entorno OPENAI_API_KEY.
     De pago por uso (céntimos por tema). La clave NUNCA se escribe en el código.
  2. edge-tts: voces neuronales de Microsoft, gratis (pip install edge-tts).
  3. pyttsx3: la voz de Windows, sin Internet, genera WAV (pip install pyttsx3).
Para forzar uno:  python src\\generar_audio.py --motor edge   (openai | edge | pyttsx3)
Con --rehacer vuelve a generar los audios que ya existen.
"""
import asyncio
import json
import os
import re
import sys
import urllib.request

from banco import DATA_DIR

VOZ = "es-ES-AlvaroNeural"   # otras: es-ES-ElviraNeural, es-ES-XimenaNeural
VELOCIDAD = "-5%"            # un poco más lento que lo normal para estudiar

OPENAI_MODELO = "gpt-4o-mini-tts"
OPENAI_VOZ = "coral"         # otras: alloy, ash, ballad, echo, fable, nova, onyx, sage, shimmer
OPENAI_INSTRUCCIONES = ("Habla en español de España, con tono claro y pausado de profesor que lee una ley "
                        "para que un opositor la memorice. Haz una pequeña pausa entre apartados.")
OPENAI_MAX = 3500            # caracteres por petición (el límite de la API es 4096)

ABREVIATURAS = {
    r"\bart\.": "artículo", r"\barts\.": "artículos", r"\bn\.º": "número",
    r"1\.º": "primero", r"2\.º": "segundo", r"3\.º": "tercero", r"4\.º": "cuarto", r"5\.º": "quinto",
    r"1\.ª": "primera", r"2\.ª": "segunda", r"3\.ª": "tercera",
    r"\bCPV\b": "C P V", r"\bTFUE\b": "Tratado de Funcionamiento de la Unión Europea",
    r"por 100\b": "por ciento",
}


def texto_para_voz(texto: str) -> str:
    texto = re.sub(r"^#+\s*", "", texto, flags=re.M)
    texto = texto.replace("«", "").replace("»", "")
    for patron, sustituto in ABREVIATURAS.items():
        texto = re.sub(patron, sustituto, texto)
    texto = re.sub(r"(\d{1,3})\.(\d{3})\.(\d{3})", r"\1\2\3", texto)  # 5.404.000 -> 5404000
    texto = re.sub(r"(\d{1,3})\.(\d{3})\b", r"\1\2", texto)            # 140.000 -> 140000
    texto = re.sub(r"^([a-z])\)", r"Letra \1.", texto, flags=re.M)
    return texto


def trocear_por_articulo(ley: str) -> list[tuple[str, str]]:
    """Devuelve [(nombre_fichero, texto)]: una introducción y luego un trozo por artículo."""
    ley = ley[ley.find("# TÍTULO"):] if "# TÍTULO" in ley else ley
    partes = re.split(r"(?=^### Artículo )", ley, flags=re.M)
    trozos = []
    for i, parte in enumerate(partes):
        m = re.match(r"### Artículo (\d+)", parte)
        nombre = f"art_{int(m.group(1)):03d}" if m else f"intro_{i:02d}"
        trozos.append((nombre, texto_para_voz(parte).strip()))
    return [t for t in trozos if t[1]]


async def generar_edge(texto: str, destino) -> None:
    import edge_tts
    await edge_tts.Communicate(texto, VOZ, rate=VELOCIDAD).save(str(destino))


def trocear_texto(texto: str, maximo: int) -> list[str]:
    """Parte un texto largo por párrafos para no superar el límite de la API."""
    trozos, actual = [], ""
    for parrafo in texto.split("\n\n"):
        if actual and len(actual) + len(parrafo) + 2 > maximo:
            trozos.append(actual)
            actual = ""
        while len(parrafo) > maximo:  # párrafo enorme: cortar por frases
            corte = parrafo.rfind(". ", 0, maximo) + 1 or maximo
            trozos.append(parrafo[:corte])
            parrafo = parrafo[corte:].lstrip()
        actual = f"{actual}\n\n{parrafo}" if actual else parrafo
    if actual:
        trozos.append(actual)
    return trozos


def generar_openai(texto: str, destino) -> None:
    clave = os.environ["OPENAI_API_KEY"]
    audio = b""
    for trozo in trocear_texto(texto, OPENAI_MAX):
        cuerpo = json.dumps({"model": OPENAI_MODELO, "voice": OPENAI_VOZ, "input": trozo,
                             "instructions": OPENAI_INSTRUCCIONES, "response_format": "mp3"}).encode()
        req = urllib.request.Request("https://api.openai.com/v1/audio/speech", data=cuerpo, method="POST",
                                     headers={"Authorization": f"Bearer {clave}", "Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=300) as r:
            audio += r.read()  # los MP3 se pueden concatenar tal cual
    destino.write_bytes(audio)


def elegir_motor(pedido: str | None) -> str:
    if pedido:
        return pedido
    if os.environ.get("OPENAI_API_KEY"):
        return "openai"
    try:
        import edge_tts  # noqa: F401
        return "edge"
    except ImportError:
        return "pyttsx3"


def main() -> None:
    args = sys.argv[1:]
    pedido = args[args.index("--motor") + 1] if "--motor" in args else None
    rehacer = "--rehacer" in args
    filtro = next((a for a in args if not a.startswith("--") and a != pedido), "")
    motor = elegir_motor(pedido)
    engine = None
    if motor == "pyttsx3":
        import pyttsx3
        engine = pyttsx3.init()
        for v in engine.getProperty("voices"):
            if "spanish" in v.name.lower() or "es-" in v.id.lower() or "es_" in v.id.lower():
                engine.setProperty("voice", v.id)
                break
    print("Motor de voz:", motor)

    for ley in sorted(DATA_DIR.glob(f"{filtro}*/ley.md")):
        if ley.parent.name.startswith(("_", "00_")):
            continue
        carpeta = ley.parent / "audio"
        carpeta.mkdir(exist_ok=True)
        print(ley.parent.name)
        for nombre, texto in trocear_por_articulo(ley.read_text(encoding="utf-8")):
            destino = carpeta / f"{nombre}.{'wav' if motor == 'pyttsx3' else 'mp3'}"
            if destino.exists() and not rehacer:
                print("   ya existe:", destino.name)
                continue
            if motor == "openai":
                generar_openai(texto, destino)
            elif motor == "edge":
                asyncio.run(generar_edge(texto, destino))
            else:
                engine.save_to_file(texto, str(destino))
                engine.runAndWait()
            print("   ", destino.name)


if __name__ == "__main__":
    main()
