// @description Vlp Core en Discord Phoenix: música juntos en directo (Spotify y YouTube Music), invitar a cualquiera, chats flotantes y accesorios de perfil
// @version 0.8.0
// @author Vlp Core
// @permissions http discord gateway
// @platform windows

// Este plugin habla con la app Vlp Core (en la bandeja) por http://127.0.0.1:47833.
// Vlp Core tiene las ventanas de Spotify / YouTube Music y la sala en directo;
// aquí se ve lo que suena, encima de tu perfil, y se invita a la gente.

const VERSION = "0.8.0";
const API = "http://127.0.0.1:47833/v1";
const CABECERAS = { "x-vlp-core": "1", "content-type": "application/json" };
const AZUL = 0xff5865f2;
const RE_SALA = /sala\s*\**\s*([A-Z0-9]{6})\b/;

let vivo = true;
let estado = null; // lo último que contó Vlp Core (null = no está abierto)
let yo = null; // { nombre, avatar } de tu cuenta de Discord

// Admins de Vlp Core: IDs de Discord que ven el comando /vlpdev (panel de desarrollo).
// Tu ID sale en `/vlp diagnostico`. Es una comodidad, no una medida de seguridad: el panel
// solo enseña datos de tu propio plugin (estado, errores, tiempo real), nada de otras personas.
const ADMIN_IDS = [745710885116444784];

const hooks = {}; // parte del plugin -> "ok" | "error: ..." | "falta ..."
const errores = []; // { t, texto } (los últimos 40)
const rt = { cambios: 0, ultimo: 0, ultimoMs: 0, ids: 0, fallos: 0 }; // tiempo real de los accesorios
let ping = null; // ms que tarda la app de Vlp Core en responder
let avisoModo = false;

const icono = (d) => `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="${d}"/></svg>`;
const ICONOS = {
  cascos: icono("M12 3a9 9 0 0 0-9 9v6a3 3 0 0 0 3 3h1a1 1 0 0 0 1-1v-6a1 1 0 0 0-1-1H5v-1a7 7 0 0 1 14 0v1h-2a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h1a3 3 0 0 0 3-3v-6a9 9 0 0 0-9-9Z"),
  play: icono("M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5Z"),
  pausa: icono("M7 4h3.5v16H7zM13.5 4H17v16h-3.5z"),
  siguiente: icono("M5 5.5v13a1 1 0 0 0 1.55.83L15 13.7V18a1 1 0 0 0 2 0V6a1 1 0 0 0-2 0v4.3L6.55 4.67A1 1 0 0 0 5 5.5Z"),
  anterior: icono("M19 5.5v13a1 1 0 0 1-1.55.83L9 13.7V18a1 1 0 0 1-2 0V6a1 1 0 0 1 2 0v4.3l8.45-5.63A1 1 0 0 1 19 5.5Z"),
  ventana: icono("M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5Zm2 3v11h12V8H6Z"),
  volumen: icono("M11 4.5a1 1 0 0 0-1.6-.8L5.6 7H3a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h2.6l3.8 3.3A1 1 0 0 0 11 19.5v-15Zm4.5 2.3-1.4 1.4a5 5 0 0 1 0 7.6l1.4 1.4a7 7 0 0 0 0-10.4Zm-2.8 2.8-1.4 1.4a1 1 0 0 1 0 2l1.4 1.4a3 3 0 0 0 0-4.8Z"),
  silencio: icono("M11 4.5a1 1 0 0 0-1.6-.8L5.6 7H3a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h2.6l3.8 3.3A1 1 0 0 0 11 19.5v-15Zm4.3 4.1L14 9.9l2.1 2.1-2.1 2.1 1.3 1.3 2.1-2.1 2.1 2.1 1.3-1.3-2.1-2.1 2.1-2.1-1.3-1.3-2.1 2.1-2.1-2.1Z"),
  menos: icono("M5 11h14v2H5z"),
  mas: icono("M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"),
  volver: icono("M10 6 4 12l6 6 1.4-1.4L7.8 13H20v-2H7.8l3.6-3.6L10 6Z"),
  salir: icono("M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5v-2H5V5h5V3Zm5.6 4.6L14.2 9l2 2H9v2h7.2l-2 2 1.4 1.4L20 12l-4.4-4.4Z"),
  info: icono("M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 15h-2v-6h2v6Zm0-8h-2V7h2v2Z"),
  copiar: icono("M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1Zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2Zm0 16H8V7h11v14Z"),
  refrescar: icono("M17.65 6.35A7.96 7.96 0 0 0 12 4a8 8 0 1 0 7.73 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35Z"),
  cerrar: icono("M6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12 19 6.4 17.6 5 12 10.6z"),
};

// ---------------------------------------------------------------- Vlp Core --
async function pedir(ruta, cuerpo) {
  try {
    const r = await phoenix.fetch(API + ruta, cuerpo ? { method: "POST", headers: CABECERAS, body: cuerpo } : { headers: CABECERAS });
    return r.ok ? r.json() : null;
  } catch {
    return null;
  }
}
const accion = (a) => pedir("/accion", { ...a, yo: yo || undefined });

/** Cuenta a Vlp Core lo que pasa (se guarda en su plugin.log) y a la consola de Sunbird. */
// Diagnóstico que se puede leer en el almacenamiento del plugin (sunbird/storage/vlp-core.json)
const diag = { version: VERSION, inicio: Date.now(), lineas: [] };
function registro(texto) {
  phoenix.log.info(texto);
  const t = String(texto);
  if (/error|no se pudo|no encuentro|falló|fallo/i.test(t)) { errores.push({ t: Date.now(), texto: t.slice(0, 300) }); if (errores.length > 40) errores.shift(); }
  try { diag.hooks = hooks; diag.lineas.push(new Date().toISOString().slice(11, 19) + " " + String(texto).slice(0, 300)); if (diag.lineas.length > 60) diag.lineas.shift(); phoenix.storage.set("diag", diag); } catch {}
  pedir("/registro", { texto: String(texto).slice(0, 1500) });
}
/** Registra una parte del plugin; si falla, las demás siguen funcionando. */
function seguro(nombre, fn) {
  try {
    fn();
    if (!hooks[nombre]) hooks[nombre] = "ok";
  } catch (err) {
    hooks[nombre] = "error: " + String((err && err.message) || err).slice(0, 80);
    registro(`[error] ${nombre}: ${(err && (err.stack || err.message)) || err}`);
  }
}
/** Como seguro, para llamadas de Sunbird que pueden no existir en tu versión. */
function opcional(nombre, metodo, fn) {
  if (typeof phoenix.ui[metodo] !== "function") { hooks[nombre] = `falta ${metodo} en esta versión de Sunbird`; return; }
  seguro(nombre, fn);
}

function sinVlpCore() {
  phoenix.ui.toast("Abre Vlp Core (en la bandeja) para usar la música juntos.");
}

async function cargarYo() {
  try {
    const u = await phoenix.discord.me();
    if (!u) return;
    const avatar = u.avatar ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.${u.avatar.startsWith("a_") ? "gif" : "png"}?size=64` : "";
    yo = { id: String(u.id), nombre: u.global_name || u.username || "", avatar };
    evaluarAdmin();
  } catch {}
}

/** Crea una sala si no hay y espera a tener el código. */
async function asegurarSala() {
  let e = await pedir("/estado");
  if (!e) return null;
  if (e.sala && e.sala.codigo) return e.sala.codigo;
  await accion({ t: "crear" });
  for (let i = 0; i < 20; i++) {
    await phoenix.sleep(400);
    e = await pedir("/estado");
    if (e && e.sala && e.sala.codigo) return e.sala.codigo;
  }
  return null;
}

// ----------------------------------------------------- reproductor (perfil) --
const tiempo = (ms) => {
  const s = Math.max(0, Math.floor((ms || 0) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

let panel = null;
seguro("reproductor", () => {
  panel = phoenix.ui.addUserPanel({ title: "Vlp Core" });
  panel.update(null);
});
let ultimaClave = "";

// Modo volumen del reproductor: barra con el %, − y +, silencio y volver
let modoVolumen = false;
let volLocal = null; // lo último que pediste, hasta que Vlp Core lo confirme
let volAntes = 80; // para quitar el silencio
let volHasta = 0;
function ponerVolumen(nivel) {
  volLocal = Math.max(0, Math.min(100, Math.round(nivel)));
  volHasta = Date.now() + 2500;
  accion({ t: "volumen", nivel: volLocal });
  dibujar();
}
function dibujar() {
  if (!panel) return;
  const e = estado;
  const ahora = e && e.ahora;
  const sala = e && e.sala;
  if (modoVolumen && e && ahora) {
    const vol = volLocal !== null && Date.now() < volHasta ? volLocal : typeof ahora.vol === "number" ? ahora.vol : 100;
    const p = {
      title: `Volumen · ${vol}%`,
      subtitle: ahora.titulo || "",
      progress: { value: vol / 100, start: "0", end: "100" },
      buttons: [
        { label: "Bajar", icon: ICONOS.menos, onPress: () => ponerVolumen(vol - 10) },
        { label: "Subir", icon: ICONOS.mas, onPress: () => ponerVolumen(vol + 10) },
        vol > 0
          ? { label: "Silenciar", icon: ICONOS.silencio, onPress: () => { volAntes = vol; ponerVolumen(0); } }
          : { label: "Quitar silencio", icon: ICONOS.volumen, active: true, onPress: () => ponerVolumen(volAntes || 80) },
        { label: "Volver", icon: ICONOS.volver, onPress: () => { modoVolumen = false; dibujar(); } },
      ],
    };
    if (ahora.portada) p.image = ahora.portada;
    const clave = JSON.stringify(["vol", p.title, p.subtitle, p.image, p.buttons.map((b) => b.label)]);
    if (clave !== ultimaClave) { ultimaClave = clave; panel.update(p); }
    return;
  }
  // Sin sala y sin nada sonando: no se muestra nada
  if (!e || (!sala && !(ahora && ahora.tocando))) {
    if (ultimaClave !== "") { panel.update(null); ultimaClave = ""; }
    return;
  }
  const oyente = sala && !sala.soyAnfitrion;
  const titulo = ahora ? ahora.titulo || "Sin título" : oyente ? "Esperando música…" : "Pon algo en Vlp Core";
  const partes = [];
  if (sala) partes.push(oyente ? `🔴 En directo · sala ${sala.codigo}` : `🔴 Tu sala ${sala.codigo} · ${Math.max(0, (sala.miembros || []).length - 1)} oyendo`);
  if (ahora && ahora.artista) partes.push(ahora.artista);
  const botones = [];
  if (!oyente) {
    botones.push({ label: "Anterior", icon: ICONOS.anterior, onPress: () => accion({ t: "anterior" }) });
    botones.push({ label: ahora && ahora.tocando ? "Pausa" : "Reproducir", icon: ahora && ahora.tocando ? ICONOS.pausa : ICONOS.play, onPress: () => accion({ t: "alternar" }) });
    botones.push({ label: "Siguiente", icon: ICONOS.siguiente, onPress: () => accion({ t: "siguiente" }) });
  }
  if (ahora) botones.push({ label: "Volumen", icon: ICONOS.volumen, onPress: () => { modoVolumen = true; dibujar(); } });
  botones.push({ label: "Abrir Vlp Core", icon: ICONOS.ventana, onPress: () => accion({ t: "mostrar" }) });
  if (sala) botones.push({ label: "Salir de la sala", icon: ICONOS.salir, onPress: () => accion({ t: "salir" }) });

  const p = { title: titulo, subtitle: partes.join("\n"), buttons: botones };
  if (ahora && ahora.portada) p.image = ahora.portada;
  if (ahora && ahora.dur > 0) {
    const pos = Math.min(ahora.pos || 0, ahora.dur);
    p.progress = { value: pos / ahora.dur, start: tiempo(pos), end: tiempo(ahora.dur) };
  }
  const clave = JSON.stringify([p.title, p.subtitle, p.image, p.progress && p.progress.start, botones.map((b) => b.label)]);
  if (clave === ultimaClave) return;
  ultimaClave = clave;
  panel.update(p);
}

// ------------------------------------------------------ misma cuenta --------
// Vlp Core avisa si su Discord web está con otra cuenta. Tras tu "sí", abre el
// inicio con QR y aquí se aprueba con tu cuenta de Phoenix (como el móvil).
let cuentaPreguntada = false;
let ultimaHuella = null;
let aprobando = false;
async function revisarCuenta(c) {
  if (c.fase === "distinta" && !cuentaPreguntada) {
    cuentaPreguntada = true;
    const i = await phoenix.ui.choose({
      title: "Vlp Core usa otra cuenta",
      message: "Vlp Core tiene abierta otra cuenta de Discord. ¿Quieres que use la misma que Phoenix? Se cerrará la otra en Vlp Core y se iniciará sesión con la tuya.",
      options: ["Usar mi cuenta", "Ahora no"],
    });
    await accion({ t: "cuenta", r: i === 0 ? "si" : "no" });
    return;
  }
  if (c.fase === "qr" && c.fp && c.fp !== ultimaHuella && !aprobando) {
    ultimaHuella = c.fp;
    aprobando = true;
    try {
      const r = await phoenix.discord.post("/users/@me/remote-auth", { fingerprint: c.fp });
      if (!r.ok) throw new Error(`remote-auth ${r.status} ${r.text().slice(0, 300)}`);
      const { handshake_token } = r.json();
      const f = await phoenix.discord.post("/users/@me/remote-auth/finish", { handshake_token, temporary_token: false });
      if (!f.ok) throw new Error(`remote-auth/finish ${f.status} ${f.text().slice(0, 300)}`);
      registro("[cuenta] inicio de sesión aprobado");
      phoenix.ui.toast("Vlp Core: entrando con tu cuenta…");
    } catch (err) {
      registro(`[cuenta] ${(err && err.message) || err}`);
      phoenix.ui.toast("Vlp Core: no se pudo aprobar desde aquí. Inicia sesión en la ventana que se abre.");
      accion({ t: "cuenta", r: "mostrar" });
    } finally {
      aprobando = false;
    }
  }
  if (c.fase === "lista" && !revisarCuenta.avisada) {
    revisarCuenta.avisada = true;
    phoenix.ui.toast("Vlp Core ya usa tu cuenta ✔");
  }
  if (c.fase === "error" && !revisarCuenta.fallo) {
    revisarCuenta.fallo = true;
    registro(`[cuenta] error en Vlp Core: ${c.error}`);
  }
}

// Tu nombre y avatar, sin hacer esperar al resto
cargarYo();

(async () => {
  let avisado = false;
  while (vivo) {
    const t0 = Date.now();
    const e = await pedir("/estado");
    ping = e ? Date.now() - t0 : null;
    estado = e && e.app === "vlp-core" ? e : null;
    if (estado && estado.modo === "clasico" && !avisoModo) {
      avisoModo = true;
      registro("[modo] Vlp Core está en modo clásico: sin música ni chats flotantes");
      preguntarModo();
    }
    if (estado && estado.modo !== "clasico") avisoModo = false;
    // Vlp Core recién abierto: pasarle tu nombre y avatar para la sala
    if (estado && !avisado) {
      avisado = true;
      if (!yo) await cargarYo();
      accion({ t: "perfil" });
      registro(`plugin ${VERSION} conectado (Sunbird en ${phoenix.platform}, app ${estado.version}, modo ${estado.modo || "?"})`);
    }
    if (!estado) avisado = false;
    if (estado && estado.cuenta) revisarCuenta(estado.cuenta);
    if (estado && estado.accesorios) { revisarTienda(estado.accesorios); revisarTema(estado.accesorios.tema); }
    if (estado && estado.gif) revisarGif(estado.gif);
    try { dibujar(); } catch (err) { registro(`[error] dibujar: ${err && err.message}`); }
    await phoenix.sleep(estado ? 1000 : 5000);
  }
})();

// ------------------------------------------------------- menú principal --
// El mismo menú se abre desde el icono de los cascos (junto a Silenciar), el
// botón bajo Inicio (opcional, en los ajustes del plugin), el atajo Ctrl+Alt+M
// y /vlp menu. Si tu Sunbird tiene apagado el parche de alguno, los otros siguen.
async function abrirMenu() {
  const e = await pedir("/estado");
  if (!e) return sinVlpCore();
  const opciones = ["Abrir Spotify", "Abrir YouTube Music"];
  const hacer = [() => accion({ t: "abrir", servicio: "spotify" }).then(() => accion({ t: "mostrar" })),
    () => accion({ t: "abrir", servicio: "ytm" }).then(() => accion({ t: "mostrar" }))];
  if (e.sala) {
    opciones.push(`Copiar código de la sala (${e.sala.codigo})`);
    hacer.push(() => { phoenix.ui.copy(e.sala.codigo); phoenix.ui.toast("Código copiado"); });
    opciones.push({ label: "Salir de la sala", danger: true });
    hacer.push(() => accion({ t: "salir" }));
  } else {
    opciones.push("Crear sala en directo");
    hacer.push(async () => {
      const c = await asegurarSala();
      if (c) { phoenix.ui.copy(c); phoenix.ui.toast(`Sala ${c} creada y copiada. Invita con clic derecho en alguien.`); }
      else phoenix.ui.toast("No se pudo crear la sala. Mira Vlp Core.");
    });
  }
  opciones.push("✨ Tienda Vlp (accesorios de perfil)");
  hacer.push(() => abrirTienda());
  opciones.push("Accesorios rápidos (decoración, placa, efecto)");
  hacer.push(() => menuAccesorios());
  const i = await phoenix.ui.choose({ title: "Vlp Core · Música juntos", options: opciones });
  if (i >= 0 && hacer[i]) hacer[i]();
}

seguro("botón de cascos", () => phoenix.ui.addAccountButton({
  icon: ICONOS.cascos,
  label: "Vlp Core · Música juntos",
  onPress: () => abrirMenu(),
}));
opcional("atajo Ctrl+Alt+M", "addShortcut", () => phoenix.ui.addShortcut({ key: "m", ctrl: true, alt: true, run: () => abrirMenu() }));

// Botón bajo Inicio: se activa en los ajustes del plugin (por si el icono de los cascos no se ve)
let quitarBotonInicio = null;
function botonInicio(activo) {
  if (quitarBotonInicio) { try { quitarBotonInicio(); } catch {} quitarBotonInicio = null; }
  if (!activo) { delete hooks["botón bajo Inicio"]; return; }
  opcional("botón bajo Inicio", "addServerListButton", () => { quitarBotonInicio = phoenix.ui.addServerListButton({ label: "Vlp Core", onPress: () => abrirMenu() }); });
}
// Los ajustes son una página de Sunbird, así que no dependen de los parches de Discord
seguro("ajustes del plugin", () => {
  const aj = phoenix.settings.define({
    nota: { type: "notice", title: "¿No ves el icono de los cascos?", description: "Activa el botón bajo Inicio, usa Ctrl+Alt+M o escribe /vlp menu. /vlp diagnostico dice qué parte falla." },
    botonInicio: { type: "switch", title: "Botón de Vlp Core bajo Inicio", description: "Abre el mismo menú que los cascos.", default: false, onChange: botonInicio },
    menu: { type: "button", title: "Abrir el menú de Vlp Core", onPress: () => abrirMenu() },
    tienda: { type: "button", title: "Abrir la Tienda Vlp", onPress: () => abrirTienda() },
    diagnostico: { type: "button", title: "Ver el diagnóstico", onPress: () => verTexto("Vlp Core · diagnóstico", textoDiagnostico()) },
  });
  if (aj.botonInicio) botonInicio(true);
});

// ------------------------------------------------- accesorios de perfil --
// Decoraciones de avatar, placas de nombre y efectos de perfil de la tienda de
// Discord, sin comprarlos. Lo que eliges se guarda en tu perfil de Vlp Core y
// este plugin se lo pone a cada usuario al recibir sus datos, así que solo lo
// ven quienes tienen el plugin. A Discord no se le cambia nada.
const SERVIDOR = "https://vlp-core-perfiles.vlp-core-perfiles.workers.dev";
let accesorios = phoenix.storage.get("accesorios") || {};
const hayAccesorios = () => { for (const _ in accesorios) return true; return false; };

async function cargarAccesorios() {
  try {
    const r = await phoenix.fetch(SERVIDOR + "/accesorios");
    if (!r.ok) return registro(`[accesorios] servidor ${r.status}`);
    const j = r.json();
    if (j && typeof j === "object") {
      accesorios = j;
      phoenix.storage.set("accesorios", j);
    }
  } catch (err) {
    registro(`[accesorios] ${(err && err.message) || err}`);
  }
}

const rutaEmoji = (id) => `a_/../../../emojis/${id}`;
let skusCatalogo = null;
let tiendaCompleta = null;
/** Busca un producto por sku en la tienda completa (se descarga una vez). */
async function buscarEnTienda(sku) {
  if (!tiendaCompleta) tiendaCompleta = api("/collectibles-shop?tab=home&include_bundles=true&include_dynamic_blocks=true&variants_return_style=2&skip_num_categories=0");
  const t = await tiendaCompleta;
  let hallado = null;
  const mirar = (x) => { if (hallado || !x || typeof x !== "object") return; if (x.sku_id === sku && Array.isArray(x.items)) { hallado = x; return; } for (const k in x) mirar(x[k]); };
  mirar(t);
  return hallado;
}
const productosEfecto = {};

/** Le pone a un usuario lo que eligió. */
function vestir(u) {
  const a = accesorios[u.id];
  if (!a) return false;
  // Foto y banner animados: emojis animados de Discord. Phoenix arma la dirección
  // como avatars/<id>/<hash>.gif y resuelve los "..", así que acaba en /emojis/<emoji>.gif
  if (a.gif && a.gif.avatar) u.avatar = rutaEmoji(a.gif.avatar);
  if (a.gif && a.gif.banner) u.banner = rutaEmoji(a.gif.banner);
  if (a.deco) u.avatar_decoration_data = { asset: a.deco.asset, sku_id: a.deco.sku_id, expires_at: null };
  if (a.estiloNombre) u.display_name_styles = { font_id: a.estiloNombre.font_id, effect_id: a.estiloNombre.effect_id, colors: a.estiloNombre.colors.slice() };
  if (a.placa) {
    u.collectibles = Object.assign({}, u.collectibles || {}, {
      nameplate: { asset: a.placa.asset, sku_id: a.placa.sku_id, label: a.placa.label || "", palette: a.placa.palette || "", expires_at: null },
    });
  }
  return true;
}

/** Busca usuarios en lo que llega de Discord y los viste. */
function recorrer(x, prof) {
  if (!x || typeof x !== "object" || prof > 9) return false;
  let cambio = false;
  if (Array.isArray(x)) {
    for (let i = 0; i < x.length; i++) if (recorrer(x[i], prof + 1)) cambio = true;
    return cambio;
  }
  if (typeof x.id === "string" && typeof x.username === "string" && accesorios[x.id]) cambio = vestir(x);
  for (const k in x) {
    const v = x[k];
    if (v && typeof v === "object" && recorrer(v, prof + 1)) cambio = true;
  }
  return cambio;
}

// Respuestas de la API: perfiles, mensajes, lista de MD y amigos
function engancharRespuestas() {
  const vestirRespuesta = (res) => {
    if (res.status !== 200 || !hayAccesorios()) return;
    const j = res.json();
    if (!j) return;
    // Pista para añadir marcos de perfil: se apunta cualquier campo "frame" que llegue
    if (res.path.split("?")[0].endsWith("/profile") && j.user) {
      for (const k of Object.keys(j)) if (/frame/i.test(k)) registro(`[perfil] ${j.user.id} ${k} = ${JSON.stringify(j[k]).slice(0, 300)}`);
    }
    let cambio = recorrer(j, 0);
    // Efecto de perfil (va aparte, en user_profile)
    const id = j.user && j.user.id;
    const a = id && accesorios[id];
    // res.path trae la consulta (?type=...): se compara sin ella
    if (a && a.efectoPerfil && res.path.split("?")[0].endsWith("/profile")) {
      // Como lo manda Discord: profile_effect con sku_id y, además, en la lista de coleccionables (type 1)
      const sku = a.efectoPerfil.sku_id || a.efectoPerfil.id;
      const up = Object.assign({}, j.user_profile || {});
      up.profile_effect = { sku_id: sku, expires_at: null };
      up.collectibles = (Array.isArray(up.collectibles) ? up.collectibles : []).filter((c) => c.type !== 1).concat([{ sku_id: sku, type: 1, expires_at: null }]);
      j.user_profile = up;
      cambio = true;
      registro(`[perfil] efecto puesto ${sku} a ${id}`);
    }
    // El banner del perfil también va en user_profile
    if (a && a.gif && a.gif.banner && res.path.split("?")[0].endsWith("/profile")) {
      j.user_profile = Object.assign({}, j.user_profile || {}, { banner: rutaEmoji(a.gif.banner) });
      cambio = true;
    }
    if (cambio) return { body: j };
  };
  for (const f of [
    { method: "GET", pathSuffix: "/profile" },
    { method: "GET", pathSuffix: "/messages" },
    { method: "GET", pathPrefix: "/users/@me/channels" },
    { method: "GET", pathPrefix: "/users/@me/relationships" },
    { method: "GET", pathSuffix: "/members" },
    { method: "GET", pathIncludes: "/members/" },
  ]) phoenix.discord.onResponse(f, vestirRespuesta);
  // Phoenix dibuja un efecto de perfil solo si lo encuentra en el catálogo de
  // la tienda que descarga al arrancar. Se le añaden los que falten.
  phoenix.discord.onResponse({ method: "GET", pathIncludes: "/collectibles-categories" }, async (res) => {
    if (res.status !== 200) return;
    const j = res.json();
    if (!j || !Array.isArray(j.categories)) return;
    skusCatalogo = new Set();
    const mirar = (x) => { if (x && typeof x === "object") { if (typeof x.sku_id === "string") skusCatalogo.add(x.sku_id); if (typeof x.id === "string") skusCatalogo.add(x.id); for (const k in x) mirar(x[k]); } };
    mirar(j.categories);
    const faltan = [];
    for (const id in accesorios) { const e = accesorios[id].efectoPerfil; if (e && !skusCatalogo.has(e.sku_id) && !faltan.includes(e.sku_id)) faltan.push(e.sku_id); }
    registro(`[efectos] catálogo: ${skusCatalogo.size} ids; faltan ${faltan.length} efecto(s)`);
    if (!faltan.length) return;
    const productos = [];
    for (const sku of faltan.slice(0, 20)) {
      const p = productosEfecto[sku] || (await api(`/collectibles-products/${sku}?variants_return_style=2`)) || (await buscarEnTienda(sku));
      if (p && p.sku_id) { productosEfecto[sku] = p; productos.push(p); }
      else registro(`[efectos] no encuentro el producto ${sku}`);
    }
    if (!productos.length) return;
    j.categories[0].products = (j.categories[0].products || []).concat(productos);
    for (const p of productos) skusCatalogo.add(p.sku_id);
    registro(`[efectos] añadidos al catálogo: ${productos.map((p) => p.name || p.sku_id).join(", ")}`);
    return { body: j };
  });

}

// Eventos en directo (al arrancar, mensajes nuevos, miembros...)
const EVENTOS = ["ready", "readySupplemental", "messageCreate", "messageUpdate", "guildCreate", "guildMemberAdd", "guildMemberUpdate",
  "guildMembersChunk", "guildMemberListUpdate", "relationshipAdd", "relationshipUpdate", "channelCreate", "channelRecipientAdd",
  "presenceUpdate", "threadMembersUpdate", "userUpdate"];
function engancharEventos() {
  const vistos = [];
  for (const ev of EVENTOS) {
    const sig = phoenix.gateway && phoenix.gateway[ev];
    if (!sig) continue;
    vistos.push(ev);
    phoenix.hook(sig, {
      before(p) {
        if (!hayAccesorios()) return;
        if (recorrer(p, 0)) return p;
      },
    });
  }
  return vistos;
}

seguro("accesorios: respuestas", engancharRespuestas);
seguro("accesorios: eventos", () => { const v = engancharEventos(); registro(`[accesorios] eventos: ${v.join(", ") || "ninguno"}`); });

/** Tu propio usuario, al momento (sin esperar a que Discord lo mande). */
async function refrescarme() {
  try {
    const me = await phoenix.discord.me();
    if (!me || !phoenix.gateway || !phoenix.gateway.userUpdate) return;
    const copia = JSON.parse(JSON.stringify(me));
    vestir(copia);
    phoenix.enqueue(phoenix.gateway.userUpdate, copia);
  } catch (err) {
    registro(`[accesorios] refrescar: ${(err && err.message) || err}`);
  }
}

/** GET a la API de Discord y su JSON (o null). */
async function api(ruta) {
  try { const r = await phoenix.discord.get(ruta); return r && r.ok ? r.json() : null; } catch { return null; }
}

/** Vuelve a pintar a otra persona: como amigo (MD) y como miembro de los servidores en común. */
async function repintar(id, relsDadas) {
  if (yo && id === yo.id) return refrescarme();
  const g = phoenix.gateway || {};
  try {
    const rels = relsDadas || (await api("/users/@me/relationships"));
    const rel = Array.isArray(rels) && rels.find((r) => r && (r.id === id || (r.user && r.user.id === id)));
    if (rel && rel.user && g.relationshipAdd) {
      const copia = JSON.parse(JSON.stringify(rel));
      vestir(copia.user);
      phoenix.enqueue(g.relationshipAdd, copia);
    }
  } catch (err) { registro(`[accesorios] repintar amigo: ${(err && err.message) || err}`); }
  try {
    const perfil = await api(`/users/${id}/profile?with_mutual_guilds=true`);
    const comunes = ((perfil && perfil.mutual_guilds) || []).slice(0, 4);
    for (const s of comunes) {
      const m = await api(`/guilds/${s.id}/members/${id}`);
      if (!m || !m.user || !g.guildMemberUpdate) continue;
      const copia = JSON.parse(JSON.stringify(m));
      vestir(copia.user);
      copia.guild_id = s.id;
      phoenix.enqueue(g.guildMemberUpdate, copia);
    }
  } catch (err) { registro(`[accesorios] repintar miembro: ${(err && err.message) || err}`); }
}

// En directo: el servidor responde en cuanto alguien cambia algo (o a los 20 s).
let versionAcc = "";
async function vigilarAccesorios() {
  let primera = true;
  while (vivo) {
    try {
      const r = await phoenix.fetch(SERVIDOR + "/accesorios/vivo?t=10&v=" + encodeURIComponent(versionAcc));
      const j = r.ok ? r.json() : null;
      if (!j || !j.datos) { rt.fallos++; await phoenix.sleep(15000); continue; }
      if (String(j.v) === versionAcc) { await phoenix.sleep(300); continue; } // el servidor espera; la pausa evita un bucle si respondiera al instante
      const llego = Date.now();
      const antes = accesorios;
      accesorios = j.datos;
      versionAcc = String(j.v);
      phoenix.storage.set("accesorios", accesorios);
      const ids = new Set([...Object.keys(antes), ...Object.keys(accesorios)]);
      const cambiados = [...ids].filter((id) => JSON.stringify(antes[id] || null) !== JSON.stringify(accesorios[id] || null));
      if (primera) { primera = false; if (yo && accesorios[yo.id]) refrescarme(); continue; }
      if (cambiados.length) {
        registro(`[accesorios] en directo: ${cambiados.length} cambio(s)`);
        rt.cambios += cambiados.length; rt.ultimo = llego; rt.ids = cambiados.length;
        const rels = await api("/users/@me/relationships"); // una sola vez para todos
        for (const id of cambiados.slice(0, 10)) await repintar(id, rels);
        rt.ultimoMs = Date.now() - llego;
      }
    } catch (err) {
      rt.fallos++;
      registro(`[accesorios] en directo: ${(err && err.message) || err}`);
      await phoenix.sleep(5000);
    }
  }
}

(async () => {
  await cargarAccesorios();
  if (yo && accesorios[yo.id]) refrescarme();
  await vigilarAccesorios();
})();

// ---- Catálogo de la tienda ----
const TIPOS = { 0: "deco", 1: "efectoPerfil", 2: "placa" };
const NOMBRE_TIPO = { deco: "Decoración de avatar", placa: "Placa de nombre", efectoPerfil: "Efecto de perfil" };

/** Lee el catálogo (formato de Discord) en [{ nombre, productos: [{ nombre, tipo, dato }] }]. */
function leerCatalogo(j) {
  const cats = [];
  const vistos = new Set();
  const producto = (p) => {
    const out = [];
    for (const it of p.items || []) {
      const tipo = TIPOS[it.type];
      if (!tipo || !it.sku_id) continue;
      let dato = null;
      if (tipo === "deco" && it.asset) dato = { asset: it.asset, sku_id: it.sku_id };
      if (tipo === "placa" && it.asset) dato = { asset: it.asset, sku_id: it.sku_id, label: it.label || p.name || "", palette: it.palette || "" };
      if (tipo === "efectoPerfil") dato = { id: it.id || it.sku_id, sku_id: it.sku_id };
      const clave = tipo + it.sku_id;
      if (dato && !vistos.has(clave)) { vistos.add(clave); out.push({ nombre: p.name || p.summary || it.label || "Sin nombre", tipo, dato }); }
    }
    return out;
  };
  const buscar = (x, prof) => {
    if (!x || typeof x !== "object" || prof > 6) return;
    if (Array.isArray(x)) { for (const y of x) buscar(y, prof + 1); return; }
    if (Array.isArray(x.products)) {
      const productos = [];
      for (const p of x.products) productos.push(...producto(p));
      if (productos.length) cats.push({ nombre: x.name || x.summary || "Tienda", productos });
      return;
    }
    for (const k in x) if (x[k] && typeof x[k] === "object") buscar(x[k], prof + 1);
  };
  buscar(j, 0);
  return cats;
}

let catalogoGuardado = null;
async function catalogo() {
  if (catalogoGuardado) return catalogoGuardado;
  for (const ruta of ["/collectibles-categories", "/collectibles-shop", "/collectibles-categories/v2"]) {
    try {
      const r = await phoenix.discord.get(ruta);
      if (!r.ok) { registro(`[accesorios] ${ruta}: ${r.status}`); continue; }
      const cats = leerCatalogo(r.json());
      registro(`[accesorios] ${ruta}: ${cats.length} categorías`);
      if (cats.length) return (catalogoGuardado = cats);
    } catch (err) {
      registro(`[accesorios] ${ruta}: ${(err && err.message) || err}`);
    }
  }
  return [];
}

async function guardarAccesorios(cambios) {
  try {
    const r = await phoenix.fetch(API + "/accion", { method: "POST", headers: CABECERAS, body: { t: "accesorios", ...cambios } });
    if (r.status === 401) { phoenix.ui.toast("Inicia sesión en Vlp Core para guardar tus accesorios"); accion({ t: "mostrar" }); return false; }
    if (!r.ok) { registro(`[accesorios] guardar ${r.status} ${r.text().slice(0, 200)}`); phoenix.ui.toast("No se pudo guardar. Mira Vlp Core."); return false; }
    if (!yo) await cargarYo();
    if (yo) {
      const a = Object.assign({ deco: null, placa: null, efectoPerfil: null, estiloNombre: null }, accesorios[yo.id] || {}, cambios);
      if (a.deco || a.placa || a.efectoPerfil || a.estiloNombre || a.gif) accesorios[yo.id] = a;
      else delete accesorios[yo.id];
      phoenix.storage.set("accesorios", accesorios);
    }
    refrescarme();
    return true;
  } catch (err) {
    registro(`[accesorios] guardar: ${(err && err.message) || err}`);
    return false;
  }
}

// ---- Tienda Vlp: la ventana de Vlp Core con la tienda de Discord y "Usar" ----
async function abrirTienda() {
  if (!(await pedir("/estado"))) return sinVlpCore();
  if (!yo) await cargarYo();
  phoenix.ui.toast("Abriendo la Tienda Vlp…");
  const leer = async (ruta) => {
    try {
      const r = await phoenix.discord.get(ruta);
      if (r.ok) return r.text();
      registro(`[tienda] ${ruta.split("?")[0]}: ${r.status}`);
    } catch (err) {
      registro(`[tienda] ${ruta.split("?")[0]}: ${(err && err.message) || err}`);
    }
    return null;
  };
  const [inicio, categorias] = await Promise.all([
    leer("/collectibles-shop?tab=home&include_bundles=true&include_dynamic_blocks=true&variants_return_style=2&skip_num_categories=0"),
    leer("/collectibles-categories?include_bundles=true&include_unpublished=false&variants_return_style=2"),
  ]);
  if (!inicio && !categorias) return phoenix.ui.toast("No pude leer la tienda de Discord");
  const cuerpo = `{"yo":${JSON.stringify(yo || {})},"inicio":${inicio || "null"},"categorias":${categorias || "null"}}`;
  try {
    const r = await phoenix.fetch(API + "/tienda", { method: "POST", headers: CABECERAS, body: cuerpo });
    if (!r.ok) { registro(`[tienda] Vlp Core ${r.status}`); phoenix.ui.toast("Vlp Core no pudo abrir la tienda"); }
  } catch (err) {
    registro(`[tienda] ${(err && err.message) || err}`);
  }
}

/** Te pusiste algo en la Tienda Vlp: aplicarlo ya, sin esperar al servidor. */
let tiendaN = null;
// ---- Foto y banner animados: subir el GIF elegido como emoji ----
// Los emojis animados se pueden subir a un servidor sin Nitro. Se usa un
// servidor tuyo donde puedas gestionar emojis (se pregunta una vez).
let gifN = null, subiendoGif = false;
const PERM_EMOJIS = 1n << 30n, PERM_ADMIN = 1n << 3n;
async function elegirServidorGif(forzar) {
  let g = phoenix.storage.get("servidorGif");
  if (g && !forzar) return g;
  const todos = (await api("/users/@me/guilds")) || [];
  registro(`[gif] servidores: ${todos.length}`);
  const validos = todos.filter((x) => { try { const p = BigInt(x.permissions || "0"); return x.owner || (p & PERM_ADMIN) || (p & PERM_EMOJIS); } catch { return x.owner; } });
  if (!validos.length) return null;
  const i = await phoenix.ui.choose({
    title: "¿Dónde guardo tus GIF?",
    message: "Tu GIF se sube como emoji animado a un servidor tuyo (no hace falta Nitro). Elige uno con huecos de emoji libres.",
    options: validos.slice(0, 12).map((x) => x.name),
  });
  if (i < 0) return null;
  g = validos[i].id;
  phoenix.storage.set("servidorGif", g);
  return g;
}
async function revisarGif(e) {
  // La primera vez: si ya hay uno esperando, se sube; si no, solo se apunta el número
  if (gifN === null) gifN = e.pendiente ? -1 : e.n;
  if (!e.pendiente || subiendoGif || e.n === gifN) return;
  gifN = e.n;
  subiendoGif = true;
  registro(`[gif] hay un ${e.tipo} esperando (n=${e.n})`);
  const avisar = (cuerpo) => accion(Object.assign({ t: "gif", n: e.n, tipo: e.tipo }, cuerpo));
  try {
    const r = await pedir("/gif");
    if (!r || !r.datos || r.n !== e.n) return registro(`[gif] Vlp Core no dio el GIF (${r ? r.n : "sin respuesta"})`);
    registro(`[gif] GIF recibido (${Math.round(r.datos.length / 1365)} KB); eligiendo servidor`);
    let servidor = await elegirServidorGif(false);
    registro(`[gif] servidor: ${servidor || "ninguno"}`);
    for (let intento = 0; intento < 2 && servidor; intento++) {
      const res = await phoenix.discord.post(`/guilds/${servidor}/emojis`, { name: `vlp_${e.tipo}_${Date.now().toString(36)}`, image: r.datos });
      const j = res.ok ? res.json() : null;
      if (j && j.id) {
        // Quitar el emoji anterior del mismo tipo para no gastar huecos
        const subidos = phoenix.storage.get("gifSubidos") || {};
        const viejo = subidos[e.tipo];
        if (viejo) { try { await phoenix.discord.delete(`/guilds/${viejo.servidor}/emojis/${viejo.emoji}`); } catch {} }
        subidos[e.tipo] = { servidor, emoji: j.id };
        phoenix.storage.set("gifSubidos", subidos);
        registro(`[gif] ${e.tipo} subido como emoji ${j.id}`);
        avisar({ emoji: j.id });
        if (yo) { accesorios[yo.id] = Object.assign({}, accesorios[yo.id] || {}); accesorios[yo.id].gif = Object.assign({}, accesorios[yo.id].gif || {}, { [e.tipo]: j.id }); refrescarme(); }
        phoenix.ui.toast(e.tipo === "avatar" ? "✨ Foto de perfil animada puesta" : "✨ Banner animado puesto");
        return;
      }
      const texto = res.text ? res.text().slice(0, 200) : String(res.status);
      registro(`[gif] no se pudo subir (${res.status}): ${texto}`);
      // Sin permiso o sin huecos: elegir otro servidor
      servidor = await elegirServidorGif(true);
    }
    avisar({ error: servidor ? "Discord no aceptó el emoji (¿sin huecos de emoji animado en ese servidor?)." : "No hay ningún servidor tuyo donde puedas subir emojis." });
  } catch (err) {
    registro(`[gif] ${(err && err.message) || err}`);
    avisar({ error: String((err && err.message) || err) });
  } finally {
    subiendoGif = false;
  }
}

// ---- Fondo: tema de colores elegido en la Tienda Vlp ----
let temaN = null;
function ponerTema(css) {
  try {
    const t = phoenix.themes;
    if (!t || !t.supported()) return registro("[fondo] este Phoenix no deja cambiar colores");
    if (css) registro(`[fondo] tema puesto: ${t.setCss(css)}`);
    else { t.clear(); registro("[fondo] tema quitado"); }
  } catch (err) { registro(`[fondo] ${(err && err.message) || err}`); }
}
function revisarTema(t) {
  if (!t) return;
  // n vuelve a 0 cuando Vlp Core se reinicia: entonces se queda el tema guardado
  if (t.n === 0 || t.n === temaN) { temaN = t.n; return; }
  temaN = t.n;
  const css = t.css || null;
  if (css === (phoenix.storage.get("tema") || null)) return;
  phoenix.storage.set("tema", css);
  ponerTema(css);
}
seguro("fondo", () => { const css = phoenix.storage.get("tema"); if (css) ponerTema(css); });

function revisarTienda(a) {
  if (tiendaN === null) { tiendaN = a.n; return; }
  if (a.n === tiendaN) return;
  tiendaN = a.n;
  if (!yo || !a.datos) return;
  const d = a.datos;
  if (d.deco || d.placa || d.efectoPerfil || d.estiloNombre || d.gif) accesorios[yo.id] = d;
  else delete accesorios[yo.id];
  phoenix.storage.set("accesorios", accesorios);
  refrescarme();
}

async function menuAccesorios() {
  if (!(await pedir("/estado"))) return sinVlpCore();
  const tipos = ["deco", "placa", "efectoPerfil"];
  const i = await phoenix.ui.choose({
    title: "✨ Accesorios de perfil",
    message: "Solo los ve quien tiene el plugin de Vlp Core.",
    options: [...tipos.map((t) => NOMBRE_TIPO[t]), { label: "Quitar todos", danger: true }],
  });
  if (i < 0) return;
  if (i === tipos.length) {
    if (await guardarAccesorios({ deco: null, placa: null, efectoPerfil: null, estiloNombre: null })) phoenix.ui.toast("Accesorios quitados");
    return;
  }
  const tipo = tipos[i];
  phoenix.ui.toast("Cargando la tienda…");
  const cats = (await catalogo()).map((c) => ({ nombre: c.nombre, productos: c.productos.filter((p) => p.tipo === tipo) })).filter((c) => c.productos.length);
  if (!cats.length) return phoenix.ui.toast("No pude leer la tienda de Discord");
  const actual = yo && accesorios[yo.id] && accesorios[yo.id][tipo];
  const c = await phoenix.ui.choose({
    title: NOMBRE_TIPO[tipo],
    options: [...cats.map((x) => `${x.nombre} (${x.productos.length})`), ...(actual ? [{ label: `Quitar ${NOMBRE_TIPO[tipo].toLowerCase()}`, danger: true }] : [])],
  });
  if (c < 0) return;
  if (c === cats.length) {
    if (await guardarAccesorios({ [tipo]: null })) phoenix.ui.toast("Quitado");
    return;
  }
  const productos = cats[c].productos;
  const p = await phoenix.ui.choose({ title: cats[c].nombre, options: productos.map((x) => x.nombre) });
  if (p < 0) return;
  if (await guardarAccesorios({ [tipo]: productos[p].dato })) phoenix.ui.toast(`✨ ${productos[p].nombre} puesto`);
}

// ---------------------------------------------------- invitar (clic derecho) --
async function canalMD(userId) {
  const r = await phoenix.discord.post("/users/@me/channels", { recipient_id: userId });
  if (!r.ok) throw new Error(`Discord respondió ${r.status}`);
  return r.json().id;
}

if (phoenix.ui.addMenuAction) seguro("menús de clic derecho", () => {
  phoenix.ui.addMenuAction({
    target: "user",
    label: "🎧 Invitar a escuchar conmigo",
    visible: (ctx) => ctx.id !== ctx.currentUserId,
    async onPress(ctx) {
      const e = await pedir("/estado");
      if (!e) return sinVlpCore();
      if (e.sala && !e.sala.soyAnfitrion) return phoenix.ui.toast("Estás oyendo la sala de otra persona. Sal de ella para invitar a la tuya.");
      const codigo = await asegurarSala();
      if (!codigo) return phoenix.ui.toast("No se pudo crear la sala. Mira Vlp Core.");
      try {
        const canal = await canalMD(ctx.userId || ctx.id);
        const texto = `🎧 **¡Escucha música conmigo en directo!**\nSala **${codigo}** · Únete desde Vlp Core: clic derecho en este mensaje › Unirse a la sala (o \`/vlp unirse ${codigo}\`).`;
        const r = await phoenix.discord.post(`/channels/${canal}/messages`, { content: texto });
        phoenix.ui.toast(r.ok ? `Invitación enviada (sala ${codigo})` : `No se pudo enviar (${r.status})`);
      } catch (err) {
        phoenix.ui.toast(`No se pudo enviar: ${err.message || err}`);
      }
    },
  });

  // ------------------------------------------------------- chats flotantes --
  phoenix.ui.addMenuAction({
    target: "user",
    label: "💬 Abrir chat flotante",
    visible: (ctx) => ctx.id !== ctx.currentUserId,
    async onPress(ctx) {
      if (!(await pedir("/estado"))) return sinVlpCore();
      try {
        const canal = await canalMD(ctx.userId || ctx.id);
        await accion({ t: "chat", canal, titulo: "Chat" });
      } catch (err) {
        phoenix.ui.toast(`No se pudo abrir: ${err.message || err}`);
      }
    },
  });
  phoenix.ui.addMenuAction({
    target: "channel",
    label: "💬 Abrir chat flotante",
    async onPress(ctx) {
      if (!(await pedir("/estado"))) return sinVlpCore();
      const canal = ctx.channelId || ctx.id;
      let servidor = ctx.guildId;
      if (!servidor) {
        try { const r = await phoenix.discord.get(`/channels/${canal}`); if (r.ok) servidor = r.json().guild_id; } catch {}
      }
      await accion({ t: "chat", canal, servidor: servidor || undefined, titulo: "Canal" });
    },
  });
});

// Sacar el chat abierto a una ventana flotante
async function flotarChat(canal) {
  registro(`[flotar] canal ${canal || "(ninguno)"}`);
  if (!canal) return phoenix.ui.toast("Vlp Core: no sé qué chat es este");
  if (!(await pedir("/estado"))) return sinVlpCore();
  let servidor;
  try {
    const r = await phoenix.discord.get(`/channels/${canal}`);
    if (r.ok) servidor = r.json().guild_id || undefined;
  } catch {}
  await accion({ t: "chat", canal, servidor, titulo: "Chat" });
}
const ICONO_FLOTAR = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 4h10v2H6v12h12v-8h2v10H4V4zm12 0h4v4h-2V7.4l-6.3 6.3-1.4-1.4L16.6 6H16V4z"/></svg>';
// En cada chat: en la barra de arriba y en la caja de escribir (junto a los emojis)
seguro("botón de chat flotante", () => phoenix.ui.addHeaderButton({
  icon: "res://ic_mana_panel_open",
  label: "Abrir en ventana flotante (Vlp Core)",
  onPress: (ctx) => flotarChat(ctx.channelId),
}));
seguro("botón flotante en la caja de escribir", () => phoenix.ui.addComposerButton({
  icon: ICONO_FLOTAR,
  label: "Abrir en ventana flotante (Vlp Core)",
  onPress: (ctx) => flotarChat(ctx.channelId),
}));


// -------------------------------------------------- unirse desde un mensaje --
const codigoDe = (ctx) => {
  const m = ctx && ctx.message && ctx.message.content && ctx.message.content.match(RE_SALA);
  return m ? m[1] : null;
};
async function unirse(codigo) {
  if (!(await pedir("/estado"))) return sinVlpCore();
  await accion({ t: "unirse", codigo });
  await accion({ t: "mostrar" });
  phoenix.ui.toast(`Entrando en la sala ${codigo}…`);
}

seguro("unirse desde mensaje", () => phoenix.ui.addMessageAction({
  label: "🎧 Unirse a la sala",
  priority: 10,
  visible: (ctx) => !!codigoDe(ctx),
  onPress: (ctx) => { const c = codigoDe(ctx); if (c) unirse(c); },
}));

seguro("aviso en invitaciones", () => phoenix.ui.addMessageAccessory({
  render(ctx) {
    const c = codigoDe(ctx);
    if (!c || !/Vlp Core/.test(ctx.message.content)) return null;
    return { text: `🎧 Sala en directo ${c} · clic derecho › Unirse a la sala`, color: AZUL };
  },
}));

// ------------------------------------------------------------ diagnóstico --
/** Muestra un texto largo (el diálogo de Phoenix enseña el final) con opción de copiarlo entero. */
async function verTexto(titulo, texto) {
  const i = await phoenix.ui.choose({ title: titulo, message: texto.length > 1400 ? "…" + texto.slice(-1400) : texto, options: ["Copiar todo", "Cerrar"] });
  if (i === 0) { phoenix.ui.copy(texto); phoenix.ui.toast("Copiado"); }
}

const esAdmin = () => !!(yo && ADMIN_IDS.includes(yo.id));
function haceCuanto(ms) {
  if (!ms) return "nunca";
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  return s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} h`;
}

function textoDiagnostico() {
  const e = estado;
  const l = [];
  l.push(`Plugin Vlp Core ${VERSION} · Sunbird en ${phoenix.platform}`);
  l.push(`Tu ID de Discord: ${yo ? yo.id : "(aún no la sé)"}${esAdmin() ? " · admin" : ""}`);
  l.push(e
    ? `App Vlp Core: conectada · v${e.version} · modo ${e.modo || "desconocido"} · ${ping} ms`
    : "App Vlp Core: NO responde. Ábrela desde la bandeja; si ya está abierta, mira que no esté en modo clásico.");
  if (e) l.push(`Sesión en Vlp Core: ${e.sesion ? "iniciada" : "sin iniciar (hace falta para accesorios y GIF)"}`);
  if (e && e.cola) l.push(`Cola de la sala: ${e.cola.n} canción(es)${e.cola.actual ? " · suena «" + e.cola.actual + "»" : ""}`);
  l.push(`Accesorios: ${Object.keys(accesorios).length} perfiles · en directo ${versionAcc ? "v" + versionAcc : "sin conexión"} · cambios recibidos ${rt.cambios} · fallos ${rt.fallos}`);
  l.push("Partes del plugin:");
  for (const k in hooks) l.push(` ${hooks[k] === "ok" ? "✔" : "✖"} ${k}${hooks[k] === "ok" ? "" : " — " + hooks[k]}`);
  if (errores.length) { l.push(`Errores recientes (${errores.length}):`); for (const x of errores.slice(-5)) l.push(` · ${x.texto}`); }
  l.push("Si una parte sale ✔ pero no se ve en Discord, Sunbird tiene ese parche apagado en tu versión de Discord (el aviso rojo de Ajustes › Sunbird).");
  return l.join("\n");
}
const informe = () => textoDiagnostico() + "\n\nÚltimas líneas del registro:\n" + diag.lineas.slice(-25).join("\n");

/** Mide el servidor de accesorios: respuesta inmediata y espera en directo. */
async function probarTiempoReal() {
  phoenix.ui.toast("Probando el servidor en directo…");
  const l = [];
  try {
    const t0 = Date.now();
    const r = await phoenix.fetch(SERVIDOR + "/accesorios/vivo?t=1&v=0"); // otra versión: responde al instante
    const ms1 = Date.now() - t0;
    const j = r.ok ? r.json() : null;
    if (!j) { l.push(`✖ El servidor respondió ${r.status}`); }
    else {
      l.push(`✔ Servidor: ${ms1} ms · v${j.v} · ${Object.keys(j.datos || {}).length} perfiles`);
      const t1 = Date.now();
      await phoenix.fetch(SERVIDOR + "/accesorios/vivo?t=1&v=" + encodeURIComponent(j.v)); // misma versión: espera ~1 s
      const ms2 = Date.now() - t1;
      l.push(`${ms2 > 700 ? "✔" : "·"} Espera en directo: ${ms2} ms (lo normal, cerca de 1000)`);
      l.push(versionAcc === String(j.v) ? "✔ Este plugin va con la última versión" : `✖ Este plugin va por v${versionAcc || "-"} y el servidor por v${j.v}`);
    }
  } catch (err) { l.push(`✖ ${(err && err.message) || err}`); }
  l.push(`Último cambio recibido: hace ${haceCuanto(rt.ultimo)}${rt.ultimo ? ` (repintado en ${rt.ultimoMs} ms, ${rt.ids} perfil/es)` : ""}`);
  l.push("");
  l.push("De punta a punta: cambia tu GIF o un accesorio desde Vlp Core y mira cómo se mueve «último cambio» en /vlpdev panel (en otro PC con el plugin debería verse en 1-2 s).");
  await verTexto("Prueba en directo", l.join("\n"));
}

// ----------------------------------------------- panel de desarrollo (admin) --
let devPanel = null;
let devViva = false;
let devClave = "";
function dibujarDev() {
  if (!devPanel) return;
  const e = estado;
  const ult = errores[errores.length - 1];
  const g = yo && accesorios[yo.id] && accesorios[yo.id].gif;
  const l = [
    e ? `App ✔ v${e.version} · ${e.modo || "?"} · ${ping} ms` : "App ✖ no responde",
    `Sesión ${e && e.sesion ? "✔" : "✖"} · ${Object.keys(accesorios).length} perfiles · en directo ${versionAcc ? "v" + versionAcc : "✖"}`,
    `Último cambio: hace ${haceCuanto(rt.ultimo)}${rt.ultimo ? ` (${rt.ultimoMs} ms)` : ""} · total ${rt.cambios}`,
    `Mi GIF: avatar ${g && g.avatar ? "✔" : "—"} · banner ${g && g.banner ? "✔" : "—"}${e && e.gif && e.gif.pendiente ? " · subiendo…" : ""}`,
    ult ? `⚠ ${errores.length} error(es): ${ult.texto.slice(0, 44)}` : "Sin errores",
  ];
  const p = {
    title: `Vlp Dev · plugin ${VERSION}`,
    subtitle: l.join("\n"),
    buttons: [
      { label: "Informe", icon: ICONOS.info, onPress: () => verTexto("Vlp Core · informe", informe()) },
      { label: "Copiar", icon: ICONOS.copiar, onPress: () => { phoenix.ui.copy(informe()); phoenix.ui.toast("Informe copiado"); } },
      { label: "Probar", icon: ICONOS.refrescar, onPress: () => probarTiempoReal() },
      { label: "Cerrar", icon: ICONOS.cerrar, onPress: () => cerrarDev() },
    ],
  };
  if (p.subtitle === devClave) return;
  devClave = p.subtitle;
  devPanel.update(p);
}
function abrirDev() {
  if (devPanel) return;
  seguro("panel de desarrollo", () => { devPanel = phoenix.ui.addUserPanel({ title: "Vlp Dev" }); });
  if (!devPanel) return;
  devViva = true;
  devClave = "";
  dibujarDev();
  (async () => {
    while (vivo && devViva) {
      try { dibujarDev(); } catch (err) { registro(`[error] panel dev: ${(err && err.message) || err}`); }
      await phoenix.sleep(1000);
    }
  })();
}
function cerrarDev() {
  devViva = false;
  if (devPanel) { try { devPanel(); } catch {} devPanel = null; }
}

// /vlpdev solo existe para los admins (ADMIN_IDS): al resto ni les sale en la lista de comandos
let quitarDev = null;
function evaluarAdmin() {
  if (!esAdmin()) {
    if (quitarDev) { try { quitarDev(); } catch {} quitarDev = null; }
    cerrarDev();
    return;
  }
  if (quitarDev) return;
  seguro("comando /vlpdev (admin)", () => {
    quitarDev = phoenix.commands.register({
      name: "vlpdev",
      description: "Admin: panel de desarrollo de Vlp Core (errores y estado en directo)",
      subcommands: [
        { name: "panel", description: "Abrir o cerrar el panel en directo" },
        { name: "informe", description: "Ver el informe completo (estado, partes del plugin, errores, registro)" },
        { name: "copiar", description: "Copiar el informe al portapapeles" },
        { name: "probar", description: "Probar el servidor de accesorios en directo" },
      ],
      async execute(args, ctx) {
        if (!esAdmin()) return void ctx.reply("Solo para administradores de Vlp Core.");
        const sub = (ctx.subcommand || [])[0] || String(args).trim().split(/\s+/)[0] || "panel";
        if (sub === "informe") await verTexto("Vlp Core · informe", informe());
        else if (sub === "copiar") { phoenix.ui.copy(informe()); ctx.reply("Informe copiado al portapapeles."); }
        else if (sub === "probar") await probarTiempoReal();
        else if (devPanel) { cerrarDev(); ctx.reply("Panel de desarrollo cerrado."); }
        else { abrirDev(); ctx.reply(devPanel ? "Panel de desarrollo abierto encima de tu cuenta (se actualiza solo)." : "No se pudo abrir el panel. Mira /vlp diagnostico."); }
      },
    });
  });
}

// -------------------------------------------- modo clásico de la app (aviso) --
async function preguntarModo() {
  const i = await phoenix.ui.choose({
    title: "Vlp Core está en modo clásico",
    message: "Así abre su propio Discord y no sirve para la música juntos ni los chats flotantes con Phoenix. ¿Cambiar a modo Phoenix? Vlp Core se reiniciará.",
    options: ["Cambiar a modo Phoenix", "Ahora no"],
  });
  if (i === 0) await accion({ t: "modo", r: "phoenix" });
}

// Con varias cuentas en Phoenix, al cambiar de cuenta hay que recargar quién eres
if (typeof phoenix.onAccountSwitch === "function") seguro("cambio de cuenta", () => phoenix.onAccountSwitch(async () => {
  yo = null;
  await cargarYo();
  accion({ t: "perfil" });
  evaluarAdmin();
  registro(`[cuenta] cambio de cuenta de Phoenix → ${yo ? yo.id : "?"}`);
}));
else hooks["cambio de cuenta"] = "falta onAccountSwitch en esta versión de Sunbird";

// ------------------------------------------------------------- comandos /vlp --
seguro("comando /vlp", () => phoenix.commands.register({
  name: "vlp",
  description: "Vlp Core: música juntos en directo",
  subcommands: [
    { name: "unirse", description: "Entrar en una sala con su código", options: [{ name: "codigo", description: "Código de 6 letras", type: "text", required: true, minLength: 6, maxLength: 6 }] },
    { name: "crear", description: "Crear tu sala en directo" },
    { name: "salir", description: "Salir de la sala" },
    { name: "abrir", description: "Abrir el panel de música de Vlp Core" },
    { name: "cola", description: "Añadir una canción a la cola compartida de la sala", options: [{ name: "enlace", description: "Enlace de Spotify o YouTube Music", type: "text", required: true }] },
    { name: "siguiente", description: "Pasar a la siguiente canción de la cola (cualquiera de la sala puede)" },
    { name: "menu", description: "Abrir el menú de Vlp Core (salas, tienda, accesorios)" },
    { name: "tienda", description: "Abrir la Tienda Vlp (accesorios de perfil)" },
    { name: "accesorios", description: "Elegir decoración, placa o efecto de perfil" },
    { name: "diagnostico", description: "Ver si el plugin y la app de Vlp Core funcionan" },
  ],
  async execute(args, ctx) {
    const sub = (ctx.subcommand || [])[0] || String(args).trim().split(/\s+/)[0];
    if (sub === "unirse") {
      const c = String((ctx.options && ctx.options.codigo) || String(args).trim().split(/\s+/)[1] || "").toUpperCase();
      if (!/^[A-Z0-9]{6}$/.test(c)) return void ctx.reply("El código tiene 6 letras o números.");
      await unirse(c);
    } else if (sub === "crear") {
      const c = await asegurarSala();
      ctx.reply(c ? `Sala ${c} creada. Invita con clic derecho en alguien › Invitar a escuchar conmigo.` : "No se pudo crear la sala (¿está Vlp Core abierto?).");
    } else if (sub === "salir") {
      await accion({ t: "salir" });
      ctx.reply("Has salido de la sala.");
    } else if (sub === "cola") {
      const url = String((ctx.options && ctx.options.enlace) || String(args).trim().split(/\s+/).slice(1).join(" ")).trim();
      if (!url) return void ctx.reply("Pega un enlace de Spotify o YouTube Music: /vlp cola ENLACE");
      if (await accion({ t: "cola_enlace", url })) ctx.reply("Enviado a la cola de la sala (tienes que estar en una).");
      else sinVlpCore();
    } else if (sub === "siguiente") {
      if (!(await accion({ t: "siguiente" }))) sinVlpCore();
    } else if (sub === "menu") {
      await abrirMenu();
    } else if (sub === "tienda") {
      await abrirTienda();
    } else if (sub === "accesorios") {
      await menuAccesorios();
    } else if (sub === "diagnostico") {
      ctx.reply(textoDiagnostico());
    } else {
      if (!(await accion({ t: "mostrar" }))) sinVlpCore();
    }
  },
}));

// Resumen de lo que se registró, para el registro de diagnóstico
(async () => {
  await phoenix.sleep(6000);
  registro(`[partes] ${Object.keys(hooks).map((k) => `${k}=${hooks[k] === "ok" ? "ok" : "FALLA"}`).join(", ")}`);
})();

phoenix.onUnload(() => {
  vivo = false;
  cerrarDev();
  if (panel) panel();
});

phoenix.log.info("Vlp Core listo");
