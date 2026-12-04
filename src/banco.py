"""Carga y validación del banco de preguntas (data/temas/<tema>/cuestionario.json)."""
import json
from dataclasses import dataclass
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "data" / "temas"


@dataclass
class Pregunta:
    id: str
    enunciado: str
    opciones: list[str]
    correcta: int
    explicacion: str = ""


@dataclass
class Tema:
    nombre: str
    fichero: Path
    preguntas: list[Pregunta]


def cargar_tema(fichero: Path) -> Tema:
    datos = json.loads(fichero.read_text(encoding="utf-8"))
    preguntas = []
    for p in datos["preguntas"]:
        preg = Pregunta(**p)
        if not 0 <= preg.correcta < len(preg.opciones):
            raise ValueError(f"{fichero.name}: '{preg.id}' tiene 'correcta' fuera de rango")
        preguntas.append(preg)
    return Tema(datos.get("tema", fichero.stem), fichero, preguntas)


def cargar_todos(directorio: Path = DATA_DIR) -> list[Tema]:
    """Cada tema es una carpeta con su cuestionario.json (se ignoran las que empiezan por '_')."""
    temas = []
    for carpeta in sorted(d for d in directorio.iterdir() if d.is_dir() and not d.name.startswith("_")):
        f = carpeta / "cuestionario.json"
        if f.exists():
            tema = cargar_tema(f)
            if tema.preguntas:
                temas.append(tema)
    return temas
