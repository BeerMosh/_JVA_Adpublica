# Plan: convertir _JVA_Adpublica en una app de estudio de verdad

## Objetivo
Que tu pareja pueda estudiar en el **móvil y en el PC**, con la misma app, sin instalar nada raro.

## Propuesta: app web instalable (PWA)
- Se abre con un enlace en el navegador y se puede **"Añadir a pantalla de inicio"**: queda como una app más en el móvil (Android o iPhone) y en el PC.
- Funciona **sin conexión** una vez abierta (temario, test y audios guardados en el dispositivo).
- **Gratis**: se publica en **GitHub Pages** desde un repositorio de tu cuenta (BeerMosh).
- Los temas siguen siendo las mismas carpetas que ya tenemos (ley, resumen, cuestionario, mapa mental, audio). Añadir un tema nuevo = añadir una carpeta.

### Tecnología
| Parte | Elección | Por qué |
|---|---|---|
| Interfaz | HTML + TypeScript con **Vite** (o React si crece) | Ligero, rápido en el móvil |
| Instalable y sin conexión | Plugin PWA (service worker) | Funciona sin Internet |
| Progreso y estadísticas | Guardado en el propio dispositivo (IndexedDB) | Sin servidor ni cuentas |
| Mapa mental | Mermaid (ya lo usamos) | Mismo fichero `.mmd` |
| Audio | MP3 generados con `generar_audio.py` | Reproductor con velocidad y "seguir donde lo dejé" |
| Publicación | GitHub Pages con GitHub Actions | Cada cambio se publica solo |

## Pantallas
1. **Inicio**: lista de temas con % de progreso y nota media.
2. **Tema**: 5 pestañas → Ley · Resumen · Test · Audio · Mapa mental.
3. **Test**: modo examen (con tiempo y penalización -1/3) y modo práctica (corrige al momento y explica).
4. **Repaso**: solo preguntas falladas y repetición espaciada (lo que falla, vuelve antes).
5. **Estadísticas**: evolución de notas, temas flojos, racha de días estudiando.

## Fases
1. **Fase 1 – Base** : repositorio en GitHub, app web con lista de temas y las 5 pestañas, publicada en GitHub Pages e instalable.
2. **Fase 2 – Test serio**: modo examen y práctica, historial de resultados y estadísticas.
3. **Fase 3 – Audio**: reproductor tipo audiolibro (velocidad, por artículos, recordar posición).
4. **Fase 4 – Repaso inteligente**: falladas y repetición espaciada.
5. **Fase 5 (opcional) – Sincronizar móvil y PC**: con cuenta de usuario (p. ej. Supabase o Firebase, gratis) para que el progreso sea el mismo en los dos.

## A tener en cuenta
- Sin la fase 5, el **progreso se guarda en cada dispositivo por separado** (lo que haga en el móvil no aparece en el PC).
- GitHub Pages con cuenta gratuita publica la web en abierto (cualquiera con el enlace puede verla). El contenido son leyes públicas y el progreso queda en el dispositivo, así que no se expone nada personal.
