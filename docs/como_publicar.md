# Cómo publicar la app para usarla en el móvil

Solo hay que hacerlo **una vez**. Después, cada cambio se publica solo.

## 1. Crear el repositorio en GitHub
1. Entra en https://github.com/new con tu cuenta (BeerMosh).
2. **Repository name**: `_JVA_Adpublica`
3. Marca **Public** (GitHub Pages gratis solo funciona con repositorios públicos. Solo contiene leyes del BOE y el código; el progreso de estudio se queda en cada dispositivo).
4. **No** marques "Add a README" ni nada más: tiene que estar vacío.
5. Pulsa **Create repository**.

## 2. Dar acceso a Claude
1. Entra en https://claude.ai/connect-github y comprueba que la app de Claude tiene acceso al repositorio `_JVA_Adpublica`.
2. Avisa a Claude en el proyecto: él sube el código.

## 3. Activar GitHub Pages
1. En el repositorio: **Settings → Pages**.
2. En **Build and deployment → Source** elige **GitHub Actions**.
3. Ve a la pestaña **Actions**: en 1-2 minutos aparece "Publicar app en GitHub Pages" en verde.

La app queda en: **https://beermosh.github.io/_JVA_Adpublica/**

## 4. Instalarla
- **Android (Chrome)**: abre el enlace → menú ⋮ → **Instalar aplicación** (o "Añadir a pantalla de inicio").
- **iPhone (Safari)**: abre el enlace → botón Compartir → **Añadir a pantalla de inicio**.
- **PC (Chrome o Edge)**: abre el enlace → icono de instalar en la barra de direcciones (o el botón "Instalar app").

## 5. Audio con OpenAI (opcional, mejor voz)
1. Crea una clave en https://platform.openai.com/api-keys (necesita saldo; el tema 1 completo cuesta aprox. 1 €).
2. En el PC, abre **PowerShell** y guarda la clave solo para tu usuario (no se escribe en ningún fichero del proyecto):
   ```
   setx OPENAI_API_KEY "pega-aquí-tu-clave"
   ```
3. Cierra y vuelve a abrir PowerShell, y ejecuta:
   ```
   cd C:\JVA\_JVA_Adpublica
   python src\generar_audio.py
   ```
Sin clave de OpenAI también funciona con voz gratuita de Microsoft: `pip install edge-tts` y el mismo comando.
