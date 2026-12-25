// App de los clientes. La del puesto está en ../don-nano-puesto y usa js/puesto.js.
import { $, esc, plata, cuando, hace, fechaLarga, aviso } from './util.js';
import { datos, iniciar, alCambiar, media } from './datos.js';
import { hayAvisos, avisosActivos, activarAvisos, apagarAvisos, renovar } from './avisos.js';
import { URL_APP, URL_PUESTO } from './config.js';
import { img, cargarFotos, fechas, meses, abrirHoja as abrir } from './piezas.js';
import { instalada, esIOS, comoInstalar, prepararInstalar } from './instalar.js';
import { I } from './iconos.js';

const vista = $('#vista'), hoja = $('#hoja'), par = new URLSearchParams(location.search);
let cat = localStorage.getItem('dn-cat') === 'cocina' ? 'cocina' : 'poleras', avisosOn = false;

// Los enlaces privados antiguos llevan a la app del puesto.
const alPuesto = () => location.hash.startsWith('#clave=') && (location.replace(URL_PUESTO + location.hash), true);
alPuesto();

/* ---------- audio ---------- */
const audio = new Audio(); audio.preload = 'none';
let sonando = null, despues = null;
const CANCION = 'audio/cancion.mp3';
const reloj = s => isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '';
function pintarAudio() {
  document.querySelectorAll('[data-oir]').forEach(b => {
    const soy = b.dataset.oir === sonando, va = soy && !audio.paused;
    b.classList.toggle('suena', va); b.setAttribute('aria-pressed', va);
    const a = $('.accion', b); if (a) a.innerHTML = (va ? I.pausa : I.play) + `<span>${va ? 'Pausar' : soy && audio.currentTime ? 'Seguir' : 'Escuchar'}</span>`;
    const i = $('.cinta i', b); if (i) i.style.width = soy && audio.duration ? audio.currentTime / audio.duration * 100 + '%' : 0;
    const t = $('.tiempo', b); if (t) t.textContent = soy && audio.duration ? reloj(audio.duration - audio.currentTime) : '';
  });
}
['play', 'pause', 'timeupdate', 'ended', 'loadedmetadata'].forEach(e => audio.addEventListener(e, pintarAudio));
audio.addEventListener('ended', () => { if (despues) { const f = despues; despues = null; f(); } });
// La canción de novedades. Al terminar puede seguir con el mensaje de Don Nano.
async function cancion(sigue = null) {
  sonando = null; despues = sigue; audio.src = CANCION;
  try { await audio.play(); } catch { despues = null; if (sigue) aviso('Toca el cassette para escuchar'); }
}
async function oir(nid) {
  if (despues) { despues = null; audio.pause(); }
  const n = datos.estado.novedades.find(x => x.id === nid); if (!n?.audio) return;
  if (sonando === nid && !audio.paused) return audio.pause();
  if (sonando !== nid) {
    sonando = nid; audio.pause();
    try { const u = await media(n.audio); if (sonando !== nid) return; audio.src = u; } catch { sonando = null; return aviso('No se pudo bajar el audio. Revisa tu conexión.'); }
    if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: n.titulo, artist: 'Don Nano', artwork: [{ src: 'icons/icon-512.png', sizes: '512x512' }] });
  }
  try { await audio.play(); } catch (e) { if (e.name === 'NotAllowedError') aviso('Toca el cassette para escuchar'); }
  pintarAudio();
}

/* ---------- piezas ---------- */
const producto = i => datos.estado.productos.find(p => p.id === i);
const wa = () => (datos.estado.puesto.whatsapp || '').replace(/\D/g, '');

function feria() {
  const f = fechas()[0]; if (!f) return '';
  const d = datos.estado.dias[f], q = cuando(f), es = q === 'hoy';
  return `<a class="feria ${es ? 'hoy' : ''}" href="#/calendario"><b>${es ? 'Hoy hay feria' : 'Próxima feria: ' + q}</b>De ${esc(d.desde)} a ${esc(d.hasta)}. ${esc(datos.estado.puesto.lugar)}</a>`;
}
function novedad(n, i) {
  const p = producto(n.producto), T = i ? 'h2' : 'h1';
  return `<article class="nov" id="n-${esc(n.id)}"><p class="cuando">${i ? '' : 'Lo último, '}${hace(n.ts)}</p><${T}>${esc(n.titulo)}</${T}>
    <button class="cassette" data-oir="${esc(n.id)}" aria-label="Escuchar: ${esc(n.titulo)}"><span class="foto">${img(n.foto || p?.foto)}</span>
      <span class="ventana"><i class="rueda"></i><span class="cinta"><i></i></span><i class="rueda"></i></span>
      <span class="pie-c"><span class="accion"></span><span class="tiempo"></span></span></button>
    <div class="cuerpo"><p>${esc(n.texto || 'Toca el cassette y escucha a Don Nano.')}</p>${p ? `<span class="precio">${plata(p.precio)}</span>` : ''}</div>
    ${p ? `<div class="botones"><button class="b chico hueco" data-prod="${esc(p.id)}">Ver producto</button></div>` : ''}</article>`;
}
const pideAvisos = () => avisosOn ? '' : `<section class="pide"><h2>Entérate antes de ir a la feria</h2><p>Tu celular suena cuando llega algo nuevo, y lo escuchas con un toque.</p>
  <button class="b todo" data-avisos>${I.campana} Avisarme de las novedades</button></section>`;

/* ---------- páginas ---------- */
const paginas = {
  novedades() {
    const [a, ...r] = datos.estado.novedades;
    return feria() + (a ? novedad(a, 0) : '<div class="seccion"><h1>Pronto habrá novedades</h1></div>') + pideAvisos() + r.map((n, i) => novedad(n, i + 1)).join('')
      + (avisosOn ? '<p class="nota seccion">Los avisos están activados en este celular.<br><button class="enlace" data-sonido>¿No suenan?</button> <button class="enlace" data-apagar>Apagar</button></p>' : '');
  },
  catalogo() {
    const l = datos.estado.productos.filter(p => p.cat === cat);
    return `<div class="pestanas" role="tablist">${[['poleras', 'Poleras'], ['cocina', 'Cocina']].map(([k, t]) => `<button role="tab" data-cat="${k}" aria-selected="${cat === k}">${t}</button>`).join('')}</div>
      <h1 class="seccion">${cat === 'poleras' ? 'Rock en negro' : 'Para tu cocina'}</h1>
      <div class="rejilla">${l.map(p => `<button class="prod ${p.agotado ? 'agotado' : ''}" data-prod="${esc(p.id)}"><span class="f">${img(p.foto)}</span>${p.agotado || p.nuevo ? `<span class="sello">${p.agotado ? 'Agotado' : 'Nuevo'}</span>` : ''}
        <span class="precio">${plata(p.precio)}</span><span class="nom">${esc(p.nombre)}</span></button>`).join('') || '<p>Todavía no hay productos aquí.</p>'}</div>`;
  },
  calendario() {
    const f = fechas();
    return `<div class="seccion"><h1>${f[0] ? (cuando(f[0]) === 'hoy' ? 'Hoy hay feria' : 'Nos vemos ' + (cuando(f[0]) === 'mañana' ? 'mañana' : 'el ' + cuando(f[0]))) : 'Sin fechas por ahora'}</h1>
      <p class="sub" style="margin-top:10px">${esc(datos.estado.puesto.lugar)}</p></div>${meses()}
      <ul class="lista" style="margin-top:28px">${f.slice(0, 6).map(x => `<li><b>${fechaLarga(x)}</b><span>${esc(datos.estado.dias[x].desde)} a ${esc(datos.estado.dias[x].hasta)}</span></li>`).join('')}</ul>
      ${datos.estado.puesto.nota ? `<p class="seccion">${esc(datos.estado.puesto.nota)}</p>` : ''}`;
  },
};
const RUTAS = [['novedades', 'Novedades'], ['catalogo', 'Catálogo'], ['calendario', 'Calendario']];
const ruta = () => location.hash.match(/^#\/(\w+)/)?.[1] || 'novedades';
let ultimaRuta;
function dibujar() {
  if (!datos.estado) return;
  let r = ruta(); if (!paginas[r]) r = 'novedades';
  document.body.dataset.pagina = r === 'catalogo' ? cat : r;
  $('#menu').innerHTML = RUTAS.map(([k, t]) => `<a href="#/${k}" ${k === r ? 'aria-current="page"' : ''}>${I[k]}${t}</a>`).join('');
  vista.innerHTML = paginas[r](); cargarFotos(vista); pintarAudio();
  if (ultimaRuta !== r) scrollTo(0, 0);
  ultimaRuta = r;
}

/* ---------- hoja ---------- */
const abrirHoja = html => { abrir(html); pintarAudio(); };
function verProducto(i) {
  const p = producto(i); if (!p) return;
  const n = datos.estado.novedades.find(x => x.producto === i && x.audio), t = wa();
  abrirHoja(`${img(p.foto, p.nombre, 'grande')}<div><span class="precio">${plata(p.precio)}</span></div><h2>${esc(p.nombre)}</h2><p>${esc(p.desc)}</p>
    ${p.agotado ? '<p><b>Agotado por ahora.</b> Activa los avisos y te contamos cuando vuelva.</p>' : ''}
    ${n ? `<button class="b" data-oir="${esc(n.id)}"><span class="accion" style="display:flex;gap:9px;align-items:center"></span></button>` : ''}
    <div class="fila">${t && !p.agotado ? `<a class="b" target="_blank" rel="noopener" href="https://wa.me/${t}?text=${encodeURIComponent(`Hola Don Nano, me interesa: ${p.nombre} (${plata(p.precio)}). ¿Me lo guardas para la feria?`)}">Pedir por WhatsApp</a>` : ''}
    <button class="b hueco" data-compartir="${esc(p.id)}">${I.compartir} Compartir</button></div>`);
}
async function compartir(i) {
  const p = producto(i), text = p ? `${p.nombre} a ${plata(p.precio)} donde Don Nano` : 'Don Nano: poleras de rock y cocina', url = URL_APP;
  if (navigator.share) { try { await navigator.share({ title: 'Don Nano', text, url }); } catch { /* lo canceló */ } }
  else open(`https://wa.me/?text=${encodeURIComponent(text + ' ' + url)}`, '_blank', 'noopener');
}

/* ---------- avisos e instalación ---------- */
async function pedirAvisos(b) {
  if (esIOS && !instalada()) return comoInstalar('En iPhone los avisos funcionan cuando la app está instalada.');
  if (!hayAvisos()) return aviso('Este navegador no permite avisos. Ábrela en Chrome.');
  b.disabled = true;
  try {
    const r = await activarAvisos();
    if (r === 'ok') { avisosOn = true; hoja.close(); cancion(); aviso('Listo. Con esta canción llegan las novedades'); dibujar(); }
    else abrirHoja('<h2>Los avisos están bloqueados</h2>' + (instalada() ? '<p>Mantén el dedo sobre el ícono de Don Nano, toca Información de la app, entra a Notificaciones y actívalas.</p>' : '<p>Toca el ícono junto a la dirección de la página, entra a Permisos y activa Notificaciones.</p>'));
  } catch (e) { console.warn(e); aviso('No se pudieron activar los avisos. Intenta de nuevo.'); }
  b.disabled = false;
}
// Al instalarla, lo primero es ofrecer los avisos. Si dice que no, se vuelve a ofrecer otro día.
function ofrecerAvisos() {
  if (avisosOn || !hayAvisos() || Notification.permission === 'denied' || Date.now() - (+localStorage.getItem('dn-ofrecido') || 0) < 864e5) return;
  localStorage.setItem('dn-ofrecido', Date.now());
  abrirHoja(`<img src="icons/icon-192.png" width="84" height="84" alt="" style="border-radius:20px"><h2>Que suene cuando llegue algo nuevo</h2>
    <p>Te aparece un aviso con sonido en la barra del celular. Lo tocas y escuchas la novedad.</p>
    <button class="b todo" data-avisos>${I.campana} Activar avisos con sonido</button><button class="b hueco" data-cerrar>Ahora no</button>`);
}
const ayudaSonido = () => abrirHoja(`<h2>Si los avisos no suenan</h2><ol class="pasos"><li>Revisa que el celular no esté en silencio ni en No molestar.</li><li>Mantén el dedo sobre el ícono de Don Nano y toca <b>Información de la app</b>.</li>
  <li>Entra a <b>Notificaciones</b> y toca el nombre de la categoría.</li><li>Deja activado el sonido. Ahí también puedes elegir el tono.</li></ol><button class="b" data-cancion>${I.play} Escuchar la canción de novedades</button>`);
prepararInstalar({ id: 'cliente', nombre: 'Don Nano', alInstalar: ofrecerAvisos });

/* ---------- eventos ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-oir],[data-prod],[data-cat],[data-avisos],[data-apagar],[data-compartir],[data-sonido],[data-cancion]'); if (!b) return;
  const d = b.dataset;
  if (d.oir) oir(d.oir); else if (d.prod) verProducto(d.prod); else if (d.compartir) compartir(d.compartir);
  else if (d.cat) { cat = d.cat; localStorage.setItem('dn-cat', cat); dibujar(); $(`[data-cat=${cat}]`)?.focus({ preventScroll: true }); }
  else if ('avisos' in d) pedirAvisos(b);
  else if ('sonido' in d) ayudaSonido(); else if ('cancion' in d) cancion();
  else if ('apagar' in d) apagarAvisos().catch(() => {}).then(() => { avisosOn = false; dibujar(); });
});
addEventListener('hashchange', () => { if (alPuesto()) return; if (hoja.open) hoja.close(); dibujar(); });

// Abre una novedad desde la notificación. Si aún no baja del servidor, espera a que llegue.
let pendiente = par.get('novedad') || '';
function abrirNovedad() {
  if (!pendiente || !datos.estado?.novedades.some(n => n.id === pendiente)) return;
  const n = pendiente; pendiente = '';
  if (ruta() !== 'novedades') location.hash = '#/novedades';
  setTimeout(() => { document.getElementById('n-' + n)?.scrollIntoView({ block: 'start' }); scrollBy(0, -70); if (sonando !== n || audio.paused) cancion(() => oir(n)); }, 80);
}
navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.tipo === 'abrir') { pendiente = e.data.id; abrirNovedad(); } else if (e.data?.tipo === 'llego' && document.visibilityState === 'visible' && audio.paused) cancion(); });

let vistas = null;
alCambiar(() => {
  const ids = datos.estado.novedades.map(n => n.id), nueva = vistas && datos.deNube && ids.find(i => !vistas.has(i));
  if (nueva) aviso('Llegó una novedad: ' + datos.estado.novedades.find(n => n.id === nueva).titulo, 5000);
  vistas = new Set(ids);
  dibujar();
  abrirNovedad();
});
(async () => {
  avisosOn = await avisosActivos().catch(() => false);
  await iniciar();
  if (instalada() && !pendiente) ofrecerAvisos();
})();
setTimeout(() => { pendiente = ''; }, 30000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(() => renovar()).catch(console.warn);
