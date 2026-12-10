# _JVA_Adpublica

App de estudio para opositores y funcionarios de la Administración Pública.
Idea: empezar muy sencillo y crecer poco a poco.

## La app (móvil y PC)
App web instalable (PWA) en `web/`. Funciona sin conexión y se instala desde el navegador
("Añadir a pantalla de inicio" en el móvil, o el botón "Instalar app").

- **Temas** con 5 pestañas: Resumen, Ley, Test, Audio y Mapa mental.
- **Test** en modo práctica (corrige al momento) o examen (1 min/pregunta, penalización configurable).
- **Repaso** con repetición espaciada: lo fallado vuelve al día siguiente; lo acertado, cada vez más tarde (1, 3, 7, 14, 30 días).
- **Progreso**: racha de días, notas, preguntas dominadas por tema.
- **Ajustes**: penalización, modo oscuro, copia del progreso para pasarlo de un dispositivo a otro.

Probarla en el PC:
```
python src\exportar_web.py
python -m http.server 8000 -d dist
```
y abrir http://localhost:8000

Se publica sola en GitHub Pages con cada cambio (`.github/workflows/publicar.yml`). Ver `docs/como_publicar.md`.

## Consola (versión inicial)
- Cada tema es una carpeta en `data/temas/` con: ley literal, resumen, cuestionario, mapa mental y audio. Ver `data/temas/_plantilla/`.
- El programa elige un tema, hace N preguntas al azar, corrige y muestra la nota.
- Penalización opcional por fallo (típica de oposición: -1/3).
- Sin dependencias: solo Python 3.10+ (biblioteca estándar).

## Cómo usarlo
```
cd C:\JVA\_JVA_Adpublica
python src\main.py            # hacer un test
python src\ver_mapa.py        # crea mapa_mental.html en cada tema (ábrelo con el navegador)
pip install edge-tts           # solo la primera vez, para el audio
python src\generar_audio.py   # crea los MP3 de la ley (uno por artículo) en audio\ de cada tema
                               # usa OpenAI si existe la variable OPENAI_API_KEY (mejor voz)
```

## Temas
| Carpeta | Tema |
|---|---|
| `01_ley39_titulo_iv` | Ley 39/2015 del Procedimiento Administrativo Común, Título IV (arts. 53-105) |
| `02_ley39_titulo_v` | Ley 39/2015, Título V: revisión de los actos en vía administrativa (arts. 106-126) |
| `03_lcsp_titulo_preliminar` | Ley 9/2017 de Contratos del Sector Público, Título preliminar (arts. 1-27) |

## Estructura
```
_JVA_Adpublica/
├─ README.md
├─ docs/                  Plan, roadmap y cómo publicar
├─ web/                   Código de la app (HTML, CSS, JS, iconos)
├─ data/temas/<tema>/     Una carpeta por tema:
│   ├─ ley.md              Ley literal
│   ├─ resumen.md          Puntos importantes
│   ├─ cuestionario.json   Test de examen
│   ├─ mapa_mental.mmd     Mapa mental (Mermaid)
│   └─ audio/              Ley en audio (tipo audiolibro)
└─ src/
   ├─ main.py             Menú y bucle del test
   ├─ banco.py            Carga y validación de preguntas
   ├─ ver_mapa.py         Mapa mental .mmd -> .html
   ├─ exportar_web.py     Construye la app en dist/
   └─ generar_audio.py    Ley -> MP3 tipo audiolibro
```

## Formato de una pregunta
```json
{
  "id": "CE-001",
  "enunciado": "¿En qué año se aprobó la Constitución Española?",
  "opciones": ["1976", "1977", "1978", "1979"],
  "correcta": 2,
  "explicacion": "Referéndum del 6 de diciembre de 1978."
}
```
`correcta` es el índice (empezando en 0) de la opción buena.
