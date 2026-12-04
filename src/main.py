"""_JVA_Adpublica - Fase 1: test por consola."""
import random
import sys

from banco import cargar_todos

LETRAS = "abcd"
PENALIZACION = 1 / 3  # cada fallo resta 1/3 de acierto (0 para desactivar)


def pedir_entero(msg: str, minimo: int, maximo: int) -> int:
    while True:
        r = input(msg).strip()
        if r.isdigit() and minimo <= int(r) <= maximo:
            return int(r)
        print(f"  Escribe un número entre {minimo} y {maximo}.")


def hacer_test(tema, num: int) -> None:
    preguntas = random.sample(tema.preguntas, min(num, len(tema.preguntas)))
    aciertos = fallos = blancos = 0
    for i, p in enumerate(preguntas, 1):
        print(f"\n[{i}/{len(preguntas)}] {p.enunciado}")
        for letra, op in zip(LETRAS, p.opciones):
            print(f"   {letra}) {op}")
        r = input("Respuesta (a-d, Intro = en blanco): ").strip().lower()
        if not r:
            blancos += 1
            print(f"  En blanco. Correcta: {LETRAS[p.correcta]})")
        elif r[0] in LETRAS and LETRAS.index(r[0]) == p.correcta:
            aciertos += 1
            print("  ✔ Correcto")
        else:
            fallos += 1
            print(f"  ✘ Fallo. Correcta: {LETRAS[p.correcta]}) {p.opciones[p.correcta]}")
        if p.explicacion:
            print(f"  ℹ {p.explicacion}")

    total = len(preguntas)
    neto = aciertos - fallos * PENALIZACION
    nota = max(0.0, neto / total * 10)
    print("\n=== Resultado ===")
    print(f"Aciertos: {aciertos}  Fallos: {fallos}  En blanco: {blancos}")
    print(f"Nota (sobre 10, con penalización): {nota:.2f}")


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    temas = cargar_todos()
    if not temas:
        print("No hay temas en data/temas.")
        return
    while True:
        print("\n=== _JVA_Adpublica ===")
        for i, t in enumerate(temas, 1):
            print(f" {i}) {t.nombre} ({len(t.preguntas)} preguntas)")
        print(" 0) Salir")
        op = pedir_entero("Elige tema: ", 0, len(temas))
        if op == 0:
            break
        tema = temas[op - 1]
        n = pedir_entero(f"¿Cuántas preguntas? (1-{len(tema.preguntas)}): ", 1, len(tema.preguntas))
        hacer_test(tema, n)


if __name__ == "__main__":
    main()
