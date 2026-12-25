// App de los clientes. La del puesto está en ../don-nano-puesto y usa js/puesto.js.
import { prepararVersion } from './version.js';
import { $, esc, plata, hoy, cuando, hace, fechaLarga, diaSemana, aviso, guion, paraVoz } from './util.js';
import { datos, iniciar, alCambiar, media } from './datos.js';
import { hayAvisos, avisosActivos, activarAvisos, apagarAvisos, repararAvisos, avisoLocal } from './avisos.js';
import { feriaDe, feriaPlaneada, falta, proximos, proximaFeria, cambiosPorVenir, DIAS, ORDEN } from './semana.js';
import { URL_APP, URL_PUESTO, WHATSAPP } from './config.js';
import { img, medio, cargarFotos, abrirHoja as abrir } from './piezas.js';
import { instalada, esIOS, comoInstalar, prepararInstalar } from './instalar.js';
import { I } from './iconos.js';
import { FIJAS, extras, cuantos, nombreSeccion } from './secciones.js';
import { audioProducto } from './audios.js';

const vista = $('#vista'), hoja = $('#hoja'), par = new URLSearchParams(location.search);
let cat = localStorage.getItem('dn-cat') || 'poleras', avisosOn = false;

// Los enlaces privados antiguos llevan a la app del puesto.
const alPuesto = () => location.hash.startsWith('#clave=') && (location.replace(URL_PUESTO + location.hash), true);
alPuesto();

/* ---------- audio ---------- */
const audio = new Audio(); audio.preload = 'none';
let sonando = null, despues = null;
let hablando = false;
const CANCION = 'audio/cancion.mp3';
const reloj = s => isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '';
function pintarAudio() {
  document.querySelectorAll('[data-oir]').forEach(b => {
    const soy = b.dataset.oir === sonando, va = soy && (hablando || !audio.paused);
    b.classList.toggle('suena', va); b.setAttribute('aria-pressed', va);
    if (b.matches('.parlante')) { b.innerHTML = va ? I.pausa : I.parlante; return; }
    const a = $('.accion', b); if (a) a.innerHTML = (va ? I.pausa : I.play) + `<span>${va ? 'Pausar' : soy && audio.currentTime ? 'Seguir' : 'Escuchar'}</span>`;
    const i = $('.cinta i', b); if (i) i.style.width = soy && audio.duration ? audio.currentTime / audio.duration * 100 + '%' : 0;
    const t = $('.tiempo', b); if (t) t.textContent = soy && audio.duration ? reloj(audio.duration - audio.currentTime) : '';
  });
}
['play', 'pause', 'timeupdate', 'ended', 'loadedmetadata'].forEach(e => audio.addEventListener(e, pintarAudio));
audio.addEventListener('ended', () => { if (despues) { const f = despues; despues = null; f(); } });
// La canción de novedades. Al terminar puede seguir con el mensaje de Don Nano.
async function cancion(sigue = null) {
  callar(); sonando = null; despues = sigue; audio.src = CANCION;
  try { await audio.play(); } catch { despues = null; if (sigue) aviso('Toca el cassette para escuchar'); }
}
function callar() { hablando = false; globalThis.speechSynthesis?.cancel(); }
// Sin grabación, lo lee la voz del teléfono.
function leer(clave, texto) {
  if (!globalThis.speechSynthesis) { sonando = null; return aviso('Este producto todavía no tiene audio'); }
  const v = new SpeechSynthesisUtterance(paraVoz(texto)), todas = speechSynthesis.getVoices().filter(x => /^es/i.test(x.lang));
  v.lang = 'es-CL'; v.voice = todas.find(x => /CL|419|MX|US/i.test(x.lang)) || todas[0] || null;
  v.onend = v.onerror = () => { if (sonando === clave) { hablando = false; sonando = null; pintarAudio(); } };
  hablando = true; speechSynthesis.speak(v);
}
// clave: el id de una novedad, o 'p:' y el id de un producto.
async function oir(clave) {
  const p = clave.startsWith('p:') && producto(clave.slice(2)), n = p ? null : datos.estado.novedades.find(x => x.id === clave), ref = p ? audioProducto(p) : n?.audio;
  if (!p && !ref) return;
  if (despues) { despues = null; audio.pause(); }
  if (hablando) { const era = sonando; callar(); sonando = null; if (era === clave) return pintarAudio(); }
  if (sonando === clave && !audio.paused) return audio.pause();
  if (sonando !== clave) {
    sonando = clave; audio.pause();
    if (!ref) { leer(clave, guion(p)); return pintarAudio(); }
    try { const u = await media(ref); if (sonando !== clave) return; audio.src = u; } catch { sonando = null; return aviso('No se pudo bajar el audio. Revisa tu conexión.'); }
    if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: p ? p.nombre : n.titulo, artist: 'Don Nano', artwork: [{ src: 'icons/icon-512.png', sizes: '512x512' }] });
  }
  try { await audio.play(); } catch (e) { if (e.name === 'NotAllowedError') aviso('Toca otra vez para escuchar'); }
  pintarAudio();
}

/* ---------- piezas ---------- */
const producto = i => datos.estado.productos.find(p => p.id === i);
const wa = () => (datos.estado.puesto.whatsapp || WHATSAPP).replace(/\D/g, '');
const enlaceProducto = p => `${URL_APP}?producto=${encodeURIComponent(p.id)}`;
// Abre WhatsApp con el mensaje ya escrito, según el producto que está mirando.
function botonWa(p, clase, texto = '') {
  const t = wa(); if (!t) return '';
  const m = !p ? 'Hola Don Nano, te escribo desde tu app.' : p.agotado ? `Hola Don Nano, ¿cuándo vuelve a llegar "${p.nombre}"? ${enlaceProducto(p)}` : `Hola Don Nano, me interesa "${p.nombre}" a ${plata(p.precio)}. ¿Te queda? ${enlaceProducto(p)}`;
  return `<a class="wa ${clase}" target="_blank" rel="noopener" href="https://wa.me/${t}?text=${encodeURIComponent(m)}" ${texto ? '' : `aria-label="Preguntar por WhatsApp${p ? ': ' + esc(p.nombre) : ''}"`}>${I.whatsapp}${texto}</a>`;
}

const seniales = () => { const l = datos.estado.puesto.lugar; return l === 'Puesto de Don Nano, en la feria' ? '' : l; };
function feria() {
  const d = proximaFeria(), no = falta(hoy()) && feriaPlaneada(hoy());
  if (no) return `<a class="feria" href="#/calendario"><b>Hoy no voy a la feria</b>${d ? `Nos vemos ${cuando(d.fecha) === 'mañana' ? 'mañana' : 'el ' + cuando(d.fecha)} en ${esc(d.feria)}` : 'Ver la semana'}</a>`;
  if (!d) return '';
  const q = cuando(d.fecha), Q = q[0].toUpperCase() + q.slice(1);
  return `<a class="feria ${q === 'hoy' ? 'hoy' : ''}" href="#/calendario"><b>${Q} en la feria de ${esc(d.feria)}</b>De ${esc(d.abre)} a ${esc(d.cierra)}. Ver la semana</a>`;
}
function novedad(n, i) {
  const p = producto(n.producto), T = i ? 'h2' : 'h1';
  return `<article class="nov" id="n-${esc(n.id)}"><p class="cuando">${i ? '' : 'Lo último, '}${hace(n.ts)}</p><${T}>${esc(n.titulo)}</${T}>
    ${n.audio ? `<button class="cassette" data-oir="${esc(n.id)}" aria-label="Escuchar: ${esc(n.titulo)}"><span class="foto">${medio(p)}</span>
      <span class="ventana"><i class="rueda"></i><span class="cinta"><i></i></span><i class="rueda"></i></span>
      <span class="pie-c"><span class="accion"></span><span class="tiempo"></span></span></button>` : p ? `<div class="solo-foto">${medio(p)}</div>` : ''}
    <div class="cuerpo"><p>${esc(n.texto || (n.audio ? 'Toca el cassette y escucha a Don Nano.' : p?.desc || ''))}</p>${p ? `<span class="precio">${plata(p.precio)}</span>` : ''}</div>
    ${p ? `<div class="botones"><button class="b chico hueco" data-prod="${esc(p.id)}">Ver producto</button>${botonWa(p, 'b chico', 'Preguntar')}</div>` : ''}</article>`;
}
const pideAvisos = () => avisosOn ? '' : `<section class="pide"><h2>Entérate antes de ir a la feria</h2><p>Tu celular suena cuando llega algo nuevo, y lo escuchas con un toque.</p>
  <button class="b todo" data-avisos>${I.campana} Avisarme de las novedades</button></section>`;

/* ---------- páginas ---------- */
const paginas = {
  novedades() {
    const [a, ...r] = datos.estado.novedades;
    return feria() + (a ? novedad(a, 0) : '<div class="seccion"><h1>Pronto habrá novedades</h1></div>') + pideAvisos() + r.map((n, i) => novedad(n, i + 1)).join('')
      + (avisosOn ? '<p class="nota seccion">Los avisos están activados en este celular.<br><button class="enlace" data-probar>Probar aviso</button> <button class="enlace" data-sonido>¿No suenan?</button> <button class="enlace" data-apagar>Apagar</button></p>' : '');
  },
  catalogo() {
    const l = datos.estado.productos.filter(p => p.cat === cat), otras = extras().filter(x => cuantos(x.id));
    const boton = x => `<button role="tab" data-cat="${esc(x.id)}" aria-selected="${cat === x.id}">${esc(x.nombre)}</button>`;
    return `<div role="tablist" aria-label="Secciones"><div class="pestanas">${FIJAS.map(boton).join('')}</div>${otras.length ? `<div class="otras">${otras.map(boton).join('')}</div>` : ''}</div>
      <h1 class="seccion">${cat === 'poleras' ? 'Rock en negro' : cat === 'cocina' ? 'Para tu cocina' : esc(nombreSeccion(cat))}</h1>
      <div class="rejilla">${l.map(p => `<div class="prod ${p.agotado ? 'agotado' : ''}"><button class="ver" data-prod="${esc(p.id)}"><span class="f">${img(p.foto)}${p.video ? `<span class="con-video" title="Tiene video">${I.play}</span>` : ''}</span>${p.agotado || p.nuevo ? `<span class="sello">${p.agotado ? 'Agotado' : 'Nuevo'}</span>` : ''}
        <span class="precio">${plata(p.precio)}</span><span class="nom">${esc(p.nombre)}</span></button><button class="parlante" data-oir="p:${esc(p.id)}" aria-label="Escuchar a Don Nano: ${esc(p.nombre)}">${I.parlante}</button>${botonWa(p, 'redondo')}</div>`).join('') || '<p>Todavía no hay productos aquí.</p>'}</div>`;
  },
  calendario() {
    const d = proximaFeria(), q = d && cuando(d.fecha);
    return `<div class="seccion"><h1>${d ? `${q === 'hoy' ? 'Hoy' : 'Nos vemos ' + (q === 'mañana' ? q : 'el ' + DIAS[diaSemana(d.fecha)].toLowerCase())} en ${esc(d.feria)}` : 'Sin ferias por ahora'}</h1>${seniales() ? `<p class="sub" style="margin-top:10px">${esc(seniales())}</p>` : ''}</div>
      <ul class="semana">${proximos().map(f => { const x = feriaDe(f); return `<li class="${f === hoy() ? 'hoy' : ''} ${x ? '' : 'libre'}"><span class="d">${f === hoy() ? 'Hoy' : DIAS[diaSemana(f)]}<b>${+f.slice(8)}</b></span><span class="q">${x ? `${esc(x.feria)}<small>De ${esc(x.abre)} a ${esc(x.cierra)}</small>` : falta(f) && feriaPlaneada(f) ? `Este día no voy<small>Tocaba ${esc(feriaPlaneada(f).feria)}</small>` : 'Libre'}</span></li>`; }).join('')}</ul>
      ${wa() ? `<div class="seccion">${botonWa(null, 'b todo', 'Escribirle a Don Nano')}</div>` : ''}
      ${cambiosPorVenir().map(c => `<section class="seccion"><h2>${c.a === c.de ? `El ${fechaLarga(c.de)}` : `Desde el ${fechaLarga(c.de)}${c.a ? ` hasta el ${fechaLarga(c.a)}` : ''}`}</h2><ul class="lista">${ORDEN.filter(i => c.a !== c.de || i === diaSemana(c.de)).map(i => `<li><b>${DIAS[i]}</b><span>${esc(c.dias[i] || 'Libre')}</span></li>`).join('')}</ul></section>`).join('')}
      ${datos.estado.puesto.nota ? `<p class="seccion">${esc(datos.estado.puesto.nota)}</p>` : ''}`;
  },
};
const RUTAS = [['novedades', 'Novedades'], ['catalogo', 'Catálogo'], ['calendario', 'Calendario']];
const ruta = () => location.hash.match(/^#\/(\w+)/)?.[1] || 'novedades';
let ultimaRuta;
// Barra que se queda arriba hasta que activa los avisos.
function barraAvisos() {
  const e = $('#barra'), no = globalThis.Notification?.permission === 'denied';
  e.hidden = avisosOn || !(hayAvisos() || esIOS); if (e.hidden) return;
  e.innerHTML = `${I.campana}<span><b>${no ? 'Tus avisos están bloqueados' : 'Que te avise cuando llegue algo'}</b>${no ? 'Toca aquí y te mostramos cómo' : 'Toca aquí para activar los avisos'}</span>`;
}
function dibujar() {
  if (!datos.estado) return; barraAvisos();
  let r = ruta(); if (!paginas[r]) r = 'novedades';
  if (!FIJAS.some(x => x.id === cat) && !cuantos(cat)) cat = 'poleras';
  document.body.dataset.pagina = r !== 'catalogo' ? r : FIJAS.some(x => x.id === cat) ? cat : 'otra';
  $('#menu').innerHTML = RUTAS.map(([k, t]) => `<a href="#/${k}" ${k === r ? 'aria-current="page"' : ''}>${I[k]}${t}</a>`).join('');
  vista.innerHTML = paginas[r](); cargarFotos(vista); pintarAudio();
  if (ultimaRuta !== r) scrollTo(0, 0);
  ultimaRuta = r;
}

/* ---------- hoja ---------- */
const abrirHoja = html => { abrir(html); pintarAudio(); };
function verProducto(i) {
  const p = producto(i); if (!p) return;
  abrirHoja(`${medio(p, p.nombre, 'grande')}<div><span class="precio">${plata(p.precio)}</span></div><h2>${esc(p.nombre)}</h2><p>${esc(p.desc)}</p>
    ${p.agotado ? '<p><b>Agotado por ahora.</b> Activa los avisos y te contamos cuando vuelva.</p>' : ''}
    <button class="b" data-oir="p:${esc(p.id)}"><span class="accion" style="display:flex;gap:9px;align-items:center"></span></button>
    <div class="fila">${botonWa(p, 'b', p.agotado ? 'Preguntar cuándo llega' : 'Pedir por WhatsApp')}
    <button class="b hueco" data-compartir="${esc(p.id)}">${I.compartir} Compartir</button></div>`);
}
async function compartir(i) {
  const p = producto(i), text = p ? `${p.nombre} a ${plata(p.precio)} donde Don Nano` : 'Don Nano: poleras de rock y cocina', url = p ? enlaceProducto(p) : URL_APP;
  if (navigator.share) { try { await navigator.share({ title: 'Don Nano', text, url }); } catch { /* lo canceló */ } }
  else open(`https://wa.me/?text=${encodeURIComponent(text + ' ' + url)}`, '_blank', 'noopener');
}

/* ---------- avisos e instalación ---------- */
const probarAviso = () => avisoLocal('Así te avisa Don Nano', 'Cuando llegue algo nuevo, te aparece aquí con sonido.', 'prueba').catch(console.warn);
const avisosBloqueados = () => abrirHoja(`<h2>${Notification.permission === 'denied' ? 'Falta dar permiso' : 'Falta tocar Permitir'}</h2>${Notification.permission !== 'denied' ? `<p>El celular pregunta si quieres recibir notificaciones. Toca <b>Permitir</b>.</p><button class="b todo" data-avisos>${I.campana} Intentar de nuevo</button>`
  : instalada() ? '<ol class="pasos"><li>Sal al inicio del celular y mantén el dedo sobre el ícono de Don Nano.</li><li>Toca <b>Información de la app</b>, o la letra <b>i</b>.</li><li>Toca <b>Notificaciones</b> y actívalas.</li><li>Vuelve a abrir Don Nano.</li></ol>'
    : '<ol class="pasos"><li>Toca el dibujo que está a la izquierda de la dirección, arriba.</li><li>Toca <b>Permisos</b> y activa <b>Notificaciones</b>.</li><li>Vuelve a cargar la página.</li></ol>'}`);
async function pedirAvisos(b) {
  if (esIOS && !instalada()) return comoInstalar('En iPhone los avisos funcionan cuando la app está instalada.');
  if (!hayAvisos()) return aviso('Este navegador no permite avisos. Ábrela en Chrome.');
  const antes = b.innerHTML; b.disabled = true; b.textContent = 'Activando…';
  try {
    const r = await activarAvisos();
    if (r === 'ok') { avisosOn = true; localStorage.removeItem('dn-apagado'); hoja.close(); cancion(); probarAviso(); aviso('Listo. Te mandamos un aviso de prueba'); dibujar(); }
    else avisosBloqueados();
  } catch (e) { console.warn(e); abrirHoja(`<h2>No se activaron los avisos</h2><p>${esc(e.message)}</p><button class="b todo" data-avisos>Intentar de nuevo</button>`); }
  if (b.isConnected) { b.disabled = false; b.innerHTML = antes; }
}
// Al instalarla, lo primero es ofrecer los avisos. Mientras no los active, se vuelve a ofrecer cada vez que la abre.
function ofrecerAvisos() {
  if (avisosOn || hoja.open || !hayAvisos() || Notification.permission === 'denied' || localStorage.getItem('dn-apagado')) return;
  abrirHoja(`<img src="icons/icon-192.png" width="84" height="84" alt="" style="border-radius:20px"><h2>Que suene cuando llegue algo nuevo</h2>
    <ol class="pasos"><li>Toca el botón de abajo.</li><li>El celular te va a preguntar. Toca <b>Permitir</b>.</li></ol><p>Y listo: te suena cuando hay algo nuevo o cuando no vamos a la feria.</p>
    <button class="b todo" data-avisos>${I.campana} Activar avisos con sonido</button><button class="b hueco" data-cerrar>Ahora no</button>`);
}
const ayudaSonido = () => abrirHoja(`<h2>Si los avisos no suenan</h2><ol class="pasos"><li>Revisa que el celular no esté en silencio ni en No molestar.</li><li>Mantén el dedo sobre el ícono de Don Nano y toca <b>Información de la app</b>.</li>
  <li>Entra a <b>Notificaciones</b> y toca el nombre de la categoría.</li><li>Deja activado el sonido. Ahí también puedes elegir el tono.</li></ol><button class="b" data-cancion>${I.play} Escuchar la canción de novedades</button>`);
prepararInstalar({ id: 'cliente', nombre: 'Don Nano', alInstalar: ofrecerAvisos });

/* ---------- eventos ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-oir],[data-prod],[data-cat],[data-avisos],[data-apagar],[data-compartir],[data-sonido],[data-cancion],[data-probar]'); if (!b) return;
  const d = b.dataset;
  if (d.oir) oir(d.oir); else if (d.prod) verProducto(d.prod); else if (d.compartir) compartir(d.compartir);
  else if (d.cat) { cat = d.cat; localStorage.setItem('dn-cat', cat); const x = $('.otras')?.scrollLeft; dibujar(); if ($('.otras')) $('.otras').scrollLeft = x; $(`[data-cat="${CSS.escape(cat)}"]`)?.focus({ preventScroll: true }); }
  else if ('avisos' in d) pedirAvisos(b);
  else if ('probar' in d) probarAviso(); else if ('sonido' in d) ayudaSonido(); else if ('cancion' in d) cancion();
  else if ('apagar' in d) apagarAvisos().catch(() => {}).then(() => { avisosOn = false; dibujar(); });
});
addEventListener('hashchange', () => { if (alPuesto()) return; if (hoja.open) hoja.close(); dibujar(); });

// Abre una novedad desde la notificación. Si aún no baja del servidor, espera a que llegue.
let pendiente = par.get('novedad') || '', abrirProd = par.get('producto') || '';
function abrirNovedad() {
  if (!pendiente || !datos.estado?.novedades.some(n => n.id === pendiente)) return;
  const n = pendiente; pendiente = '';
  if (ruta() !== 'novedades') location.hash = '#/novedades';
  setTimeout(() => { document.getElementById('n-' + n)?.scrollIntoView({ block: 'start' }); scrollBy(0, -70); if (sonando !== n || audio.paused) cancion(datos.estado.novedades.find(x => x.id === n)?.audio ? () => oir(n) : null); }, 80);
}
navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.tipo === 'abrir') { pendiente = e.data.id; abrirNovedad(); } else if (e.data?.tipo === 'llego' && document.visibilityState === 'visible' && audio.paused) cancion(); });

let vistas = null;
alCambiar(() => {
  const ids = datos.estado.novedades.map(n => n.id), nueva = vistas && datos.deNube && ids.find(i => !vistas.has(i));
  if (nueva) {
    const n = datos.estado.novedades.find(x => x.id === nueva), p = producto(n.producto);
    aviso('Llegó una novedad: ' + n.titulo, 5000);
    if (avisosOn && Date.now() - n.ts < 36e5) avisoLocal(p ? `${n.titulo}, ${plata(p.precio)}` : n.titulo, n.texto || 'Toca para escuchar a Don Nano.', n.id, n.id).catch(console.warn);
  }
  vistas = new Set(ids);
  dibujar();
  abrirNovedad();
});
(async () => {
  avisosOn = await avisosActivos().catch(() => false);
  await iniciar();
  const bien = await repararAvisos().catch(e => (console.warn(e), false));
  if (bien !== avisosOn) { avisosOn = bien; dibujar(); }
  if (abrirProd) { verProducto(abrirProd); abrirProd = ''; }
  // Instalada: se ofrece siempre. En la página web: una vez al día, para no molestar a quien solo mira.
  else if (!pendiente && (instalada() || Date.now() - (+localStorage.getItem('dn-ofrecido') || 0) > 864e5)) { localStorage.setItem('dn-ofrecido', Date.now()); setTimeout(ofrecerAvisos, instalada() ? 0 : 2500); }
})();
setTimeout(() => { pendiente = ''; }, 30000);
prepararVersion({ libre: () => audio.paused });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.warn);
