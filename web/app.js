// Adpublica: app de estudio para oposiciones (sin dependencias de servidor).
// Datos del temario: temas/index.json + temas/<id>/{ley.md,resumen.md,cuestionario.json,mapa_mental.mmd,audio/}
// Progreso: se guarda en este dispositivo (localStorage). Se puede exportar/importar desde Ajustes.

const $app = document.getElementById("app");
const LETRAS = "abcdefgh";
const INTERVALOS = [0, 1, 3, 7, 14, 30]; // días hasta el siguiente repaso según la "caja" (Leitner)
const CLAVE = "adpublica.v1";

// ---------------------------------------------------------------- utilidades
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const hoy = () => fechaLocal(new Date());
function fechaLocal(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function sumarDias(fecha, n) {
  const d = new Date(fecha + "T12:00:00");
  d.setDate(d.getDate() + n);
  return fechaLocal(d);
}
const fmtNota = (n) => (Math.round(n * 100) / 100).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtFecha = (iso) => new Date(iso).toLocaleDateString("es-ES", { day: "2-digit", month: "short" });
const fmtTiempo = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
function barajar(a) {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}
const md = (texto) => (window.marked ? window.marked.parse(texto) : `<pre>${esc(texto)}</pre>`);

// ---------------------------------------------------------------- progreso guardado
const vacio = () => ({ preguntas: {}, tests: [], audio: {}, dias: [], ajustes: { penalizacion: 1 / 3, tema: "auto", tamLetra: 1 } });
let datos = cargar();
function cargar() {
  try {
    const d = JSON.parse(localStorage.getItem(CLAVE));
    if (d && typeof d === "object") return { ...vacio(), ...d, ajustes: { ...vacio().ajustes, ...(d.ajustes || {}) } };
  } catch (e) { /* sin almacenamiento disponible */ }
  return vacio();
}
function guardar() {
  try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch (e) { /* modo privado o lleno */ }
}
function marcarDiaEstudio() {
  const d = hoy();
  if (!datos.dias.includes(d)) { datos.dias.push(d); datos.dias = datos.dias.slice(-400); }
}
function racha() {
  const dias = new Set(datos.dias);
  let n = 0, d = hoy();
  if (!dias.has(d)) d = sumarDias(d, -1); // si hoy aún no ha estudiado, la racha de ayer sigue viva
  while (dias.has(d)) { n++; d = sumarDias(d, -1); }
  return n;
}
function registrarRespuesta(pid, resultado) { // resultado: "ok" | "mal" | "blanco"
  const p = datos.preguntas[pid] || { caja: 0, aciertos: 0, fallos: 0 };
  if (resultado === "ok") { p.aciertos++; p.caja = Math.min(p.caja + 1, INTERVALOS.length - 1); }
  else { if (resultado === "mal") p.fallos++; p.caja = 0; }
  p.ultima = hoy();
  p.prox = sumarDias(hoy(), Math.max(1, INTERVALOS[p.caja]));
  datos.preguntas[pid] = p;
  marcarDiaEstudio();
}
const dominada = (pid) => (datos.preguntas[pid]?.caja || 0) >= 3;
const pendiente = (pid) => { const p = datos.preguntas[pid]; return !!p && p.prox <= hoy(); };

function aplicarAjustes() {
  const t = datos.ajustes.tema;
  if (t === "auto") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", t);
  document.documentElement.style.setProperty("--tam-letra", `${datos.ajustes.tamLetra}rem`);
}

// ---------------------------------------------------------------- carga del temario
let indice = null;
const cacheTemas = {};
async function cargarIndice() {
  if (!indice) {
    const r = await fetch("temas/index.json");
    if (!r.ok) throw new Error("No se pudo cargar la lista de temas");
    indice = (await r.json()).temas;
  }
  return indice;
}
async function cargarTema(id) {
  if (cacheTemas[id]) return cacheTemas[id];
  const info = (await cargarIndice()).find((t) => t.id === id);
  if (!info) throw new Error("Tema no encontrado");
  const leer = async (f, json) => {
    if (!info.partes.includes(f.split(".")[0])) return null;
    const r = await fetch(`temas/${id}/${f}`);
    if (!r.ok) return null;
    return json ? r.json() : r.text();
  };
  const [ley, resumen, cuestionario, mapa] = await Promise.all([
    leer("ley.md"), leer("resumen.md"), leer("cuestionario.json", true), leer("mapa_mental.mmd"),
  ]);
  cacheTemas[id] = { ...info, ley, resumen, cuestionario: cuestionario?.preguntas || [], mapa };
  return cacheTemas[id];
}
async function todasLasPreguntas() {
  const temas = await cargarIndice();
  const lista = [];
  for (const t of temas) {
    const tema = await cargarTema(t.id);
    tema.cuestionario.forEach((p) => lista.push({ ...p, temaId: t.id, temaNombre: t.nombre }));
  }
  return lista;
}

// ---------------------------------------------------------------- estadísticas por tema
function statsTema(tema) {
  const ids = tema.cuestionario.map((p) => p.id);
  const vistas = ids.filter((id) => datos.preguntas[id]).length;
  const dom = ids.filter(dominada).length;
  const pend = ids.filter(pendiente).length;
  const tests = datos.tests.filter((t) => t.tema === tema.id);
  const media = tests.length ? tests.reduce((s, t) => s + t.nota, 0) / tests.length : null;
  const mejor = tests.length ? Math.max(...tests.map((t) => t.nota)) : null;
  return { total: ids.length, vistas, dom, pend, tests, media, mejor, pct: ids.length ? Math.round((dom / ids.length) * 100) : 0 };
}

// ---------------------------------------------------------------- router
let limpiarVista = () => {};
async function router() {
  limpiarVista(); limpiarVista = () => {};
  const partes = location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
  const [ruta, a, b] = partes;
  document.querySelectorAll(".nav-inferior a").forEach((el) => {
    el.classList.toggle("activo", el.dataset.nav === (ruta || "inicio") || (ruta === "tema" && el.dataset.nav === "inicio"));
  });
  try {
    if (!ruta) await vistaInicio();
    else if (ruta === "tema") await vistaTema(a, b || "resumen");
    else if (ruta === "repaso") await vistaRepaso();
    else if (ruta === "estadisticas") await vistaEstadisticas();
    else if (ruta === "ajustes") vistaAjustes();
    else location.hash = "#/";
  } catch (e) {
    $app.innerHTML = `<div class="tarjeta"><h2>No se pudo abrir</h2><p>${esc(e.message)}</p><a class="btn" href="#/">Volver al inicio</a></div>`;
  }
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", router);
// Pulsar un enlace a la pantalla en la que ya estás (p. ej. "Test" tras acabar uno) la vuelve a abrir
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (a && a.getAttribute("href") === location.hash) { e.preventDefault(); router(); }
});

// ---------------------------------------------------------------- vista: inicio
async function vistaInicio() {
  const temas = await cargarIndice();
  const detalles = await Promise.all(temas.map((t) => cargarTema(t.id)));
  const pendTotal = detalles.reduce((s, t) => s + statsTema(t).pend, 0);
  const r = racha();
  $app.innerHTML = `
    <h1>Tus temas</h1>
    <div class="kpis">
      <div class="kpi"><b>${r}</b><span>${r === 1 ? "día seguido" : "días seguidos"} estudiando</span></div>
      <div class="kpi"><b>${pendTotal}</b><span>preguntas para repasar hoy</span></div>
      <div class="kpi"><b>${datos.tests.length}</b><span>tests hechos</span></div>
    </div>
    ${pendTotal ? `<a class="btn btn-bloque" href="#/repaso" style="margin-bottom:14px">Hacer el repaso de hoy (${pendTotal})</a>` : ""}
    ${detalles.map((t) => {
      const s = statsTema(t);
      return `<a class="tarjeta tarjeta-tema" href="#/tema/${encodeURIComponent(t.id)}/resumen">
        <h3>${esc(t.nombre)}</h3>
        <div class="barra-progreso" aria-label="Dominado ${s.pct}%"><div style="width:${s.pct}%"></div></div>
        <div class="fila entre meta">
          <span>${s.dom} de ${s.total} preguntas dominadas</span>
          <span>${s.media != null ? `Nota media ${fmtNota(s.media)}` : "Sin tests aún"}</span>
        </div>
      </a>`;
    }).join("") || `<div class="aviso">Todavía no hay temas.</div>`}
  `;
}

// ---------------------------------------------------------------- vista: tema
const PESTANAS = [
  ["resumen", "Resumen"], ["ley", "Ley"], ["test", "Test"], ["audio", "Audio"], ["mapa", "Mapa mental"],
];
async function vistaTema(id, pestana) {
  const tema = await cargarTema(id);
  const base = `#/tema/${encodeURIComponent(id)}`;
  $app.innerHTML = `
    <h1>${esc(tema.nombre)}</h1>
    <nav class="pestanas">${PESTANAS.map(([k, t]) => `<a href="${base}/${k}" class="${k === pestana ? "activo" : ""}">${t}</a>`).join("")}</nav>
    <section id="contenido"></section>`;
  const $c = document.getElementById("contenido");
  if (pestana === "ley") pintarLey($c, tema);
  else if (pestana === "resumen") $c.innerHTML = tema.resumen ? `<article class="tarjeta texto-ley">${md(tema.resumen)}</article>` : avisoSinContenido("resumen");
  else if (pestana === "test") pintarConfigTest($c, tema);
  else if (pestana === "audio") pintarAudio($c, tema);
  else if (pestana === "mapa") await pintarMapa($c, tema);
  document.querySelector(".pestanas a.activo")?.scrollIntoView({ inline: "center", block: "nearest" });
}
const avisoSinContenido = (que) => `<div class="aviso">Este tema todavía no tiene ${que}.</div>`;

function pintarLey($c, tema) {
  if (!tema.ley) { $c.innerHTML = avisoSinContenido("el texto de la ley"); return; }
  $c.innerHTML = `
    <div class="fila entre" style="margin-bottom:10px">
      <details class="indice tarjeta" style="flex:1;margin:0"><summary>Índice de artículos</summary><ol id="indice-ley"></ol></details>
    </div>
    <div class="fila" style="margin-bottom:10px">
      <span class="meta">Tamaño de letra</span>
      <button class="btn btn-sec" data-letra="-1" type="button" aria-label="Letra más pequeña">A−</button>
      <button class="btn btn-sec" data-letra="1" type="button" aria-label="Letra más grande">A+</button>
    </div>
    <article class="tarjeta texto-ley" id="texto-ley">${md(tema.ley)}</article>`;
  const $ol = document.getElementById("indice-ley");
  document.querySelectorAll("#texto-ley h3").forEach((h, i) => {
    h.id = `art-${i}`;
    const li = document.createElement("li");
    li.innerHTML = `<a href="javascript:void 0">${esc(h.textContent.replace(/^Artículo\s*/, "Art. "))}</a>`;
    li.firstChild.addEventListener("click", () => h.scrollIntoView({ behavior: "smooth" }));
    $ol.appendChild(li);
  });
  $c.querySelectorAll("[data-letra]").forEach((b) => b.addEventListener("click", () => {
    datos.ajustes.tamLetra = Math.min(1.6, Math.max(0.8, +(datos.ajustes.tamLetra + 0.1 * b.dataset.letra).toFixed(1)));
    guardar(); aplicarAjustes();
  }));
}

// ---------------------------------------------------------------- test
function pintarConfigTest($c, tema) {
  const s = statsTema(tema);
  const total = tema.cuestionario.length;
  if (!total) { $c.innerHTML = avisoSinContenido("preguntas"); return; }
  const falladas = tema.cuestionario.filter((p) => datos.preguntas[p.id]?.caja === 0 && datos.preguntas[p.id]?.fallos > 0).length;
  const sinVer = total - s.vistas;
  $c.innerHTML = `
    <form class="tarjeta" id="form-test">
      <label class="campo"><span>Modo</span>
        <div class="segmentado">
          <label><input type="radio" name="modo" value="practica" checked><span>Práctica</span></label>
          <label><input type="radio" name="modo" value="examen"><span>Examen</span></label>
        </div>
      </label>
      <p class="meta" id="desc-modo"></p>
      <label class="campo"><span>Preguntas</span>
        <select name="origen">
          <option value="todas">Todas al azar (${total})</option>
          <option value="sinver" ${sinVer ? "" : "disabled"}>Las que no he visto (${sinVer})</option>
          <option value="falladas" ${falladas ? "" : "disabled"}>Solo las falladas (${falladas})</option>
        </select>
      </label>
      <label class="campo"><span>Número de preguntas</span>
        <input type="number" name="n" min="1" max="${total}" value="${Math.min(total, 20)}" inputmode="numeric">
      </label>
      <button class="btn btn-bloque" type="submit">Empezar</button>
    </form>
    ${s.tests.length ? `<div class="tarjeta"><h2 style="margin-top:0">Últimos tests</h2>${tablaTests(s.tests.slice(-5).reverse())}</div>` : ""}`;
  const $f = document.getElementById("form-test");
  const desc = () => {
    document.getElementById("desc-modo").textContent = $f.modo.value === "examen"
      ? `Como el examen real: 1 minuto por pregunta, no ves si aciertas hasta el final y cada fallo resta ${penalizacionTexto()}.`
      : "Corrige al momento y te enseña la explicación de cada pregunta.";
  };
  $f.addEventListener("change", desc); desc();
  $f.addEventListener("submit", (e) => {
    e.preventDefault();
    let pool = tema.cuestionario;
    if ($f.origen.value === "sinver") pool = pool.filter((p) => !datos.preguntas[p.id]);
    if ($f.origen.value === "falladas") pool = pool.filter((p) => datos.preguntas[p.id]?.caja === 0 && datos.preguntas[p.id]?.fallos > 0);
    const n = Math.max(1, Math.min(pool.length, parseInt($f.n.value, 10) || pool.length));
    iniciarTest($c, { temaId: tema.id, modo: $f.modo.value, preguntas: barajar(pool).slice(0, n) });
  });
}
function penalizacionTexto() {
  const p = datos.ajustes.penalizacion;
  return p === 0 ? "nada" : p > 0.3 && p < 0.34 ? "1/3 de acierto" : p === 0.25 ? "1/4 de acierto" : `${p} de acierto`;
}
function tablaTests(tests) {
  return `<table class="datos"><thead><tr><th>Fecha</th><th>Modo</th><th class="num">Aciertos</th><th class="num">Nota</th></tr></thead><tbody>
    ${tests.map((t) => `<tr><td>${fmtFecha(t.fecha)}</td><td>${t.modo === "examen" ? "Examen" : t.modo === "repaso" ? "Repaso" : "Práctica"}</td>
      <td class="num">${t.aciertos}/${t.n}</td><td class="num"><b>${fmtNota(t.nota)}</b></td></tr>`).join("")}
  </tbody></table>`;
}

function iniciarTest($c, { temaId, modo, preguntas }) {
  const ses = { temaId, modo, preguntas, resp: preguntas.map(() => null), corregida: preguntas.map(() => false), i: 0, inicio: Date.now(), fin: false };
  const limite = modo === "examen" ? preguntas.length * 60 : 0;
  let reloj = null;
  if (limite) {
    reloj = setInterval(() => {
      const quedan = limite - (Date.now() - ses.inicio) / 1000;
      const $r = document.getElementById("crono");
      if ($r) { $r.textContent = fmtTiempo(Math.max(0, quedan)); $r.classList.toggle("poco", quedan < 60); }
      if (quedan <= 0) terminar();
    }, 500);
  }
  limpiarVista = () => clearInterval(reloj);

  const pintar = () => {
    const p = ses.preguntas[ses.i];
    const r = ses.resp[ses.i];
    const corr = ses.corregida[ses.i];
    $c.innerHTML = `
      <div class="tarjeta pregunta">
        <div class="fila entre meta">
          <span>Pregunta ${ses.i + 1} de ${ses.preguntas.length}${p.temaNombre ? ` · ${esc(p.temaNombre)}` : ""}</span>
          ${limite ? `<span class="cronometro" id="crono">${fmtTiempo(limite)}</span>` : ""}
        </div>
        <p class="enunciado">${esc(p.enunciado)}</p>
        ${p.opciones.map((o, k) => {
          let cls = "opcion";
          if (corr) { if (k === p.correcta) cls += " correcta"; else if (k === r) cls += " incorrecta"; }
          else if (k === r) cls += " elegida";
          return `<button type="button" class="${cls}" data-op="${k}" ${corr ? "disabled" : ""}><b>${LETRAS[k]})</b><span>${esc(o)}</span></button>`;
        }).join("")}
        ${corr ? `<div class="explicacion">${r === p.correcta ? "✔ <b>Correcto.</b>" : r == null ? "En blanco." : "✘ <b>Fallo.</b>"} ${esc(p.explicacion || "")}</div>` : ""}
        <div class="fila entre">
          <button type="button" class="btn btn-sec" id="ant" ${ses.i === 0 ? "disabled" : ""}>Anterior</button>
          ${ses.modo !== "examen" && !corr
            ? `<button type="button" class="btn btn-sec" id="blanco">Dejar en blanco</button>`
            : ""}
          ${ses.i < ses.preguntas.length - 1
            ? `<button type="button" class="btn" id="sig">Siguiente</button>`
            : `<button type="button" class="btn" id="fin">Terminar</button>`}
        </div>
        ${ses.modo === "examen" ? `<div class="mapa-puntos">${ses.preguntas.map((_, k) =>
          `<button type="button" data-ir="${k}" class="${ses.resp[k] != null ? "respondida" : ""} ${k === ses.i ? "actual" : ""}">${k + 1}</button>`).join("")}</div>` : ""}
      </div>`;
    $c.querySelectorAll("[data-op]").forEach((b) => b.addEventListener("click", () => {
      const k = +b.dataset.op;
      if (ses.modo === "examen") { ses.resp[ses.i] = ses.resp[ses.i] === k ? null : k; pintar(); return; }
      ses.resp[ses.i] = k; corregir(ses.i); pintar();
    }));
    $c.querySelectorAll("[data-ir]").forEach((b) => b.addEventListener("click", () => { ses.i = +b.dataset.ir; pintar(); }));
    $c.querySelector("#ant")?.addEventListener("click", () => { ses.i--; pintar(); });
    $c.querySelector("#sig")?.addEventListener("click", () => { ses.i++; pintar(); });
    $c.querySelector("#blanco")?.addEventListener("click", () => { corregir(ses.i); pintar(); });
    $c.querySelector("#fin")?.addEventListener("click", () => {
      const sinResp = ses.resp.filter((x) => x == null).length;
      if (ses.modo === "examen" && sinResp && !confirmarFin(sinResp)) return;
      terminar();
    });
  };
  const corregir = (k) => {
    if (ses.corregida[k]) return;
    ses.corregida[k] = true;
    const p = ses.preguntas[k], r = ses.resp[k];
    registrarRespuesta(p.id, r == null ? "blanco" : r === p.correcta ? "ok" : "mal");
    guardar();
  };
  let pendienteConfirmar = false;
  const confirmarFin = (n) => {
    if (pendienteConfirmar) return true;
    pendienteConfirmar = true;
    const $b = $c.querySelector("#fin");
    $b.textContent = `Tienes ${n} sin responder. Pulsa otra vez para terminar`;
    return false;
  };
  const terminar = () => {
    if (ses.fin) return;
    ses.fin = true; clearInterval(reloj);
    ses.preguntas.forEach((_, k) => corregir(k));
    const aciertos = ses.preguntas.filter((p, k) => ses.resp[k] === p.correcta).length;
    const blancos = ses.resp.filter((x) => x == null).length;
    const fallos = ses.preguntas.length - aciertos - blancos;
    const neto = aciertos - fallos * datos.ajustes.penalizacion;
    const nota = Math.max(0, (neto / ses.preguntas.length) * 10);
    const seg = Math.round((Date.now() - ses.inicio) / 1000);
    datos.tests.push({ tema: ses.temaId, fecha: new Date().toISOString(), modo: ses.modo, n: ses.preguntas.length, aciertos, fallos, blancos, nota, segundos: seg });
    datos.tests = datos.tests.slice(-500);
    marcarDiaEstudio(); guardar();
    pintarResultado($c, ses, { aciertos, fallos, blancos, nota, seg });
  };
  pintar();
}

function pintarResultado($c, ses, r) {
  const aprobado = r.nota >= 5;
  $c.innerHTML = `
    <div class="tarjeta" style="text-align:center">
      <div class="meta">Tu nota</div>
      <div class="nota-grande" style="color:var(${aprobado ? "--ok" : "--mal"})">${fmtNota(r.nota)}</div>
      <p><span class="chip ok">${r.aciertos} aciertos</span> <span class="chip mal">${r.fallos} fallos</span> <span class="chip">${r.blancos} en blanco</span></p>
      <p class="meta">Tiempo: ${fmtTiempo(r.seg)} · Penalización por fallo: ${penalizacionTexto()}</p>
      <div class="fila" style="justify-content:center">
        <button class="btn" id="otra" type="button">Hacer otro</button>
        ${r.fallos ? `<button class="btn btn-sec" id="rep-fallos" type="button">Repetir los fallos</button>` : ""}
      </div>
    </div>
    <h2>Revisión</h2>
    ${ses.preguntas.map((p, k) => {
      const resp = ses.resp[k];
      const estado = resp == null ? "blanco" : resp === p.correcta ? "ok" : "mal";
      return `<div class="tarjeta">
        <div class="fila entre"><b>${k + 1}.</b><span class="chip ${estado === "ok" ? "ok" : estado === "mal" ? "mal" : ""}">${estado === "ok" ? "Acierto" : estado === "mal" ? "Fallo" : "En blanco"}</span></div>
        <p style="margin:.4rem 0">${esc(p.enunciado)}</p>
        ${estado !== "ok" && resp != null ? `<p class="meta">Tu respuesta: ${LETRAS[resp]}) ${esc(p.opciones[resp])}</p>` : ""}
        <p><b>Correcta: ${LETRAS[p.correcta]}) ${esc(p.opciones[p.correcta])}</b></p>
        ${p.explicacion ? `<div class="explicacion">${esc(p.explicacion)}</div>` : ""}
      </div>`;
    }).join("")}`;
  document.getElementById("otra").addEventListener("click", () => router());
  document.getElementById("rep-fallos")?.addEventListener("click", () => {
    const fallos = ses.preguntas.filter((p, k) => ses.resp[k] != null && ses.resp[k] !== p.correcta);
    iniciarTest($c, { temaId: ses.temaId, modo: "practica", preguntas: barajar(fallos) });
  });
  window.scrollTo(0, 0);
}

// ---------------------------------------------------------------- audio
function pintarAudio($c, tema) {
  if (!tema.audios.length) {
    $c.innerHTML = `<div class="aviso"><b>Aún no hay audio para este tema.</b><br>
      Se genera en el PC con <code>python src\\generar_audio.py</code> y se publica con el resto de la app.</div>`;
    return;
  }
  const est = datos.audio[tema.id] || (datos.audio[tema.id] = { i: 0, t: 0, escuchados: [], velocidad: 1 });
  $c.innerHTML = `
    <div class="tarjeta">
      <div class="meta" id="titulo-audio"></div>
      <audio id="reproductor" controls preload="metadata"></audio>
      <div class="fila entre">
        <button class="btn btn-sec" id="a-ant" type="button" aria-label="Anterior">⏮</button>
        <label class="fila meta">Velocidad
          <select id="vel" style="width:auto">${[0.75, 1, 1.25, 1.5, 1.75, 2].map((v) => `<option value="${v}" ${v === est.velocidad ? "selected" : ""}>${v}×</option>`).join("")}</select>
        </label>
        <button class="btn btn-sec" id="a-sig" type="button" aria-label="Siguiente">⏭</button>
      </div>
    </div>
    <div class="tarjeta" style="padding:0"><ul class="lista-audios" id="lista-audios"></ul></div>`;
  const $a = document.getElementById("reproductor");
  const $lista = document.getElementById("lista-audios");
  const cargarPista = (i, desde = 0, play = false) => {
    est.i = Math.max(0, Math.min(tema.audios.length - 1, i));
    const pista = tema.audios[est.i];
    $a.src = `temas/${tema.id}/${pista.fichero}`;
    $a.playbackRate = est.velocidad;
    $a.addEventListener("loadedmetadata", () => { if (desde) $a.currentTime = desde; $a.playbackRate = est.velocidad; }, { once: true });
    document.getElementById("titulo-audio").textContent = pista.titulo;
    pintarLista();
    if (play) $a.play().catch(() => {});
    if ("mediaSession" in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: pista.titulo, artist: tema.nombre, album: "Adpublica" });
  };
  const pintarLista = () => {
    $lista.innerHTML = tema.audios.map((p, k) => `<li><button type="button" data-k="${k}" class="${k === est.i ? "sonando" : ""}">
      ${k === est.i ? "▶" : "·"} ${esc(p.titulo)} ${est.escuchados.includes(p.fichero) ? '<span class="hecho">✔</span>' : ""}</button></li>`).join("");
    $lista.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => cargarPista(+b.dataset.k, 0, true)));
  };
  let ultimoGuardado = 0;
  $a.addEventListener("timeupdate", () => {
    est.t = $a.currentTime;
    if (Date.now() - ultimoGuardado > 3000) { ultimoGuardado = Date.now(); guardar(); }
  });
  $a.addEventListener("ended", () => {
    const f = tema.audios[est.i].fichero;
    if (!est.escuchados.includes(f)) est.escuchados.push(f);
    marcarDiaEstudio(); guardar();
    if (est.i < tema.audios.length - 1) cargarPista(est.i + 1, 0, true); else pintarLista();
  });
  document.getElementById("vel").addEventListener("change", (e) => { est.velocidad = +e.target.value; $a.playbackRate = est.velocidad; guardar(); });
  document.getElementById("a-ant").addEventListener("click", () => cargarPista(est.i - 1, 0, true));
  document.getElementById("a-sig").addEventListener("click", () => cargarPista(est.i + 1, 0, true));
  cargarPista(est.i, est.t);
  limpiarVista = () => { $a.pause(); guardar(); };
}

// ---------------------------------------------------------------- mapa mental
let mermaidListo = null;
function cargarMermaid() {
  if (!mermaidListo) {
    mermaidListo = new Promise((ok, mal) => {
      const s = document.createElement("script");
      s.src = "vendor/mermaid.min.js";
      s.onload = () => {
        const oscuro = getComputedStyle(document.documentElement).colorScheme === "dark";
        window.mermaid.initialize({ startOnLoad: false, theme: oscuro ? "dark" : "default", securityLevel: "strict" });
        ok(window.mermaid);
      };
      s.onerror = () => mal(new Error("No se pudo cargar el dibujo del mapa"));
      document.head.appendChild(s);
    });
  }
  return mermaidListo;
}
async function pintarMapa($c, tema) {
  if (!tema.mapa) { $c.innerHTML = avisoSinContenido("mapa mental"); return; }
  $c.innerHTML = `
    <div class="fila" style="margin-bottom:10px">
      <button class="btn btn-sec" data-zoom="-1" type="button" aria-label="Alejar">−</button>
      <button class="btn btn-sec" data-zoom="1" type="button" aria-label="Acercar">+</button>
      <span class="meta">Desliza para moverte por el mapa</span>
    </div>
    <div class="mapa-contenedor" id="mapa"><p class="cargando">Dibujando el mapa…</p></div>
    <details class="tarjeta indice" style="margin-top:14px" open><summary>Mapa en forma de esquema</summary>${esquemaMapa(tema.mapa)}</details>`;
  const mermaid = await cargarMermaid();
  const { svg } = await mermaid.render(`mapa-${Date.now()}`, tema.mapa);
  const $m = document.getElementById("mapa");
  if (!$m) return;
  $m.innerHTML = svg;
  const $svg = $m.querySelector("svg");
  const anchoBase = $svg.viewBox?.baseVal?.width || $svg.getBoundingClientRect().width;
  let zoom = Math.max(0.3, Math.min(1, ($m.clientWidth - 16) / anchoBase));
  const aplicar = () => { $svg.style.width = `${anchoBase * zoom}px`; };
  aplicar();
  $c.querySelectorAll("[data-zoom]").forEach((b) => b.addEventListener("click", () => {
    zoom = Math.min(3, Math.max(0.3, zoom * (b.dataset.zoom > 0 ? 1.25 : 0.8))); aplicar();
  }));
}

function esquemaMapa(mmd) {
  // Convierte el mindmap (sangrías) en listas anidadas: más cómodo de leer en el móvil
  const lineas = mmd.split("\n").slice(1).filter((l) => l.trim());
  let html = "", pila = [];
  for (const l of lineas) {
    const nivel = l.match(/^\s*/)[0].length;
    const texto = l.trim().replace(/^root\(\((.*)\)\)$/, "$1").replace(/^[(\[]+|[)\]]+$/g, "");
    while (pila.length && pila[pila.length - 1] >= nivel) { html += "</li></ul>"; pila.pop(); }
    html += `<ul style="padding-left:1.1rem;margin:.2rem 0"><li>${pila.length < 2 ? `<b>${esc(texto)}</b>` : esc(texto)}`;
    pila.push(nivel);
  }
  return html + "</li></ul>".repeat(pila.length);
}

// ---------------------------------------------------------------- repaso (repetición espaciada)
async function vistaRepaso() {
  const todas = await todasLasPreguntas();
  const pend = todas.filter((p) => pendiente(p.id));
  const nuevas = todas.filter((p) => !datos.preguntas[p.id]);
  $app.innerHTML = `
    <h1>Repaso</h1>
    <div class="aviso">Las preguntas que fallas vuelven al día siguiente. Cada vez que aciertas, tardan más en volver
      (1, 3, 7, 14 y 30 días). Así se fija en la memoria a largo plazo.</div>
    <div class="kpis">
      <div class="kpi"><b>${pend.length}</b><span>toca repasar hoy</span></div>
      <div class="kpi"><b>${nuevas.length}</b><span>preguntas nuevas</span></div>
      <div class="kpi"><b>${todas.filter((p) => dominada(p.id)).length}</b><span>dominadas</span></div>
    </div>
    <section id="contenido">
      ${pend.length ? `<button class="btn btn-bloque" id="empezar" type="button">Empezar repaso (${Math.min(pend.length, 30)})</button>` :
        `<div class="tarjeta"><p><b>¡Al día!</b> No tienes repasos pendientes.</p>
          ${nuevas.length ? `<button class="btn" id="nuevas" type="button">Aprender 10 preguntas nuevas</button>` : ""}</div>`}
    </section>`;
  const $c = document.getElementById("contenido");
  document.getElementById("empezar")?.addEventListener("click", () => {
    const orden = pend.sort((a, b) => (datos.preguntas[a.id].caja - datos.preguntas[b.id].caja) || (datos.preguntas[a.id].prox < datos.preguntas[b.id].prox ? -1 : 1));
    iniciarTest($c, { temaId: null, modo: "repaso", preguntas: barajar(orden.slice(0, 30)) });
  });
  document.getElementById("nuevas")?.addEventListener("click", () => {
    iniciarTest($c, { temaId: null, modo: "repaso", preguntas: barajar(nuevas).slice(0, 10) });
  });
}

// ---------------------------------------------------------------- estadísticas
async function vistaEstadisticas() {
  const temas = await Promise.all((await cargarIndice()).map((t) => cargarTema(t.id)));
  const tests = datos.tests;
  const ultimos = tests.slice(-20);
  const media = tests.length ? tests.reduce((s, t) => s + t.nota, 0) / tests.length : null;
  const respondidas = Object.values(datos.preguntas);
  const aciertos = respondidas.reduce((s, p) => s + p.aciertos, 0);
  const fallos = respondidas.reduce((s, p) => s + p.fallos, 0);
  $app.innerHTML = `
    <h1>Tu progreso</h1>
    <div class="kpis">
      <div class="kpi"><b>${racha()}</b><span>días seguidos</span></div>
      <div class="kpi"><b>${datos.dias.length}</b><span>días estudiados</span></div>
      <div class="kpi"><b>${media != null ? fmtNota(media) : "–"}</b><span>nota media</span></div>
      <div class="kpi"><b>${aciertos + fallos ? Math.round((aciertos / (aciertos + fallos)) * 100) + "%" : "–"}</b><span>acierto total</span></div>
    </div>
    <div class="tarjeta">
      <h2 style="margin-top:0">Últimas notas</h2>
      ${ultimos.length ? graficoNotas(ultimos) : `<p class="meta">Cuando hagas tests, aquí verás cómo evoluciona tu nota.</p>`}
    </div>
    <div class="tarjeta">
      <h2 style="margin-top:0">Por tema</h2>
      <table class="datos"><thead><tr><th>Tema</th><th class="num">Dominadas</th><th class="num">Tests</th><th class="num">Media</th><th class="num">Mejor</th></tr></thead><tbody>
      ${temas.map((t) => { const s = statsTema(t); return `<tr><td>${esc(t.nombre)}</td><td class="num">${s.dom}/${s.total}</td>
        <td class="num">${s.tests.length}</td><td class="num">${s.media != null ? fmtNota(s.media) : "–"}</td><td class="num">${s.mejor != null ? fmtNota(s.mejor) : "–"}</td></tr>`; }).join("")}
      </tbody></table>
    </div>
    ${tests.length ? `<div class="tarjeta"><h2 style="margin-top:0">Historial</h2>${tablaTests(tests.slice(-15).reverse())}</div>` : ""}`;
}
function graficoNotas(tests) {
  const W = 320, H = 140, pad = 22, n = tests.length;
  const bw = (W - pad - 6) / n;
  const y = (v) => H - pad - (v / 10) * (H - pad - 8);
  const barras = tests.map((t, i) => {
    const x = pad + i * bw + 2;
    const color = t.nota >= 5 ? "var(--ok)" : "var(--mal)";
    return `<rect x="${x.toFixed(1)}" y="${y(t.nota).toFixed(1)}" width="${Math.max(2, bw - 4).toFixed(1)}" height="${(H - pad - y(t.nota)).toFixed(1)}" rx="3" fill="${color}"><title>${fmtFecha(t.fecha)}: ${fmtNota(t.nota)}</title></rect>`;
  }).join("");
  return `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="Notas de los últimos ${n} tests">
    <line x1="${pad}" x2="${W}" y1="${y(5)}" y2="${y(5)}" stroke="var(--borde)" stroke-dasharray="4 3"/>
    <text x="2" y="${y(10) + 4}">10</text><text x="6" y="${y(5) + 4}">5</text><text x="6" y="${y(0) + 4}">0</text>
    ${barras}</svg>`;
}

// ---------------------------------------------------------------- ajustes
function vistaAjustes() {
  const a = datos.ajustes;
  $app.innerHTML = `
    <h1>Ajustes</h1>
    <div class="tarjeta">
      <label class="campo"><span>Penalización por fallo</span>
        <select id="aj-pen">
          <option value="${1 / 3}" ${a.penalizacion > 0.3 && a.penalizacion < 0.34 ? "selected" : ""}>Cada fallo resta 1/3 de acierto</option>
          <option value="0.25" ${a.penalizacion === 0.25 ? "selected" : ""}>Cada fallo resta 1/4 de acierto</option>
          <option value="0" ${a.penalizacion === 0 ? "selected" : ""}>Sin penalización</option>
        </select>
      </label>
      <label class="campo"><span>Apariencia</span>
        <select id="aj-tema">
          <option value="auto" ${a.tema === "auto" ? "selected" : ""}>Como el sistema</option>
          <option value="light" ${a.tema === "light" ? "selected" : ""}>Clara</option>
          <option value="dark" ${a.tema === "dark" ? "selected" : ""}>Oscura</option>
        </select>
      </label>
    </div>
    <div class="tarjeta">
      <h2 style="margin-top:0">Pasar tu progreso a otro dispositivo</h2>
      <p class="meta">El progreso se guarda en este dispositivo. Para seguir en otro (del móvil al PC, por ejemplo),
        descarga la copia aquí y cárgala en el otro.</p>
      <div class="fila">
        <button class="btn" id="exportar" type="button">Descargar copia</button>
        <label class="btn btn-sec">Cargar copia<input type="file" id="importar" accept="application/json,.json" class="oculto"></label>
      </div>
      <p class="meta" id="msg-copia"></p>
    </div>
    <div class="tarjeta">
      <h2 style="margin-top:0">Empezar de cero</h2>
      <button class="btn btn-peligro" id="borrar" type="button">Borrar todo mi progreso</button>
    </div>
    <p class="meta">Adpublica · el temario es texto oficial del BOE. Funciona sin conexión una vez instalada.</p>`;
  document.getElementById("aj-pen").addEventListener("change", (e) => { a.penalizacion = +e.target.value; guardar(); });
  document.getElementById("aj-tema").addEventListener("change", (e) => { a.tema = e.target.value; guardar(); aplicarAjustes(); });
  document.getElementById("exportar").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(datos, null, 1)], { type: "application/json" });
    const enlace = document.createElement("a");
    enlace.href = URL.createObjectURL(blob);
    enlace.download = `adpublica-progreso-${hoy()}.json`;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 2000);
  });
  document.getElementById("importar").addEventListener("change", async (e) => {
    const f = e.target.files[0];
    const $msg = document.getElementById("msg-copia");
    if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (!d || typeof d.preguntas !== "object" || !Array.isArray(d.tests)) throw new Error("formato");
      datos = fusionar(datos, d); guardar(); aplicarAjustes();
      $msg.textContent = "✔ Copia cargada y unida con tu progreso actual.";
    } catch (err) {
      $msg.textContent = "Ese fichero no es una copia válida de Adpublica.";
    }
  });
  let confirmar = false;
  document.getElementById("borrar").addEventListener("click", (e) => {
    if (!confirmar) { confirmar = true; e.target.textContent = "¿Seguro? Pulsa otra vez para borrarlo todo"; return; }
    datos = vacio(); guardar(); aplicarAjustes(); location.hash = "#/";
  });
}
function fusionar(actual, nuevo) {
  // Une dos copias: por pregunta se queda con la más reciente; los tests se juntan sin duplicar.
  const r = { ...vacio(), ...actual };
  for (const [id, p] of Object.entries(nuevo.preguntas || {})) {
    const q = r.preguntas[id];
    if (!q || (p.ultima || "") > (q.ultima || "")) r.preguntas[id] = p;
  }
  const claves = new Set(r.tests.map((t) => t.fecha + t.tema));
  r.tests = [...r.tests, ...(nuevo.tests || []).filter((t) => !claves.has(t.fecha + t.tema))].sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  r.dias = [...new Set([...(r.dias || []), ...(nuevo.dias || [])])].sort();
  r.audio = { ...(nuevo.audio || {}), ...(r.audio || {}) };
  return r;
}

// ---------------------------------------------------------------- instalación y modo sin conexión
let eventoInstalar = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault(); eventoInstalar = e;
  document.getElementById("btn-instalar").classList.remove("oculto");
});
document.getElementById("btn-instalar").addEventListener("click", async () => {
  if (!eventoInstalar) return;
  eventoInstalar.prompt();
  await eventoInstalar.userChoice;
  eventoInstalar = null;
  document.getElementById("btn-instalar").classList.add("oculto");
});
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});

aplicarAjustes();
router();
