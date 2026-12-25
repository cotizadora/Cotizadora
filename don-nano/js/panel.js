// Panel de Don Nano. Solo aparece en el teléfono que abrió el enlace privado con la clave.
import { $, esc, plata, id, aviso, fechaLarga, hoy, cuando } from './util.js';
import { hkdf, sha256 } from '../vendor/nostr.js';
import { datos, guardarEstado, subirMedia } from './datos.js';
import { avisarATodos, telefonos, mismaLlave } from './avisos.js';
import { VOCES, MAX_SEG, sintetizar, grabar, dictar, puedeDictar, achicarFoto } from './voz.js';
import { cargarFotos, meses, fechas } from './app.js';
import { URL_APP } from './config.js';
import { I } from './iconos.js';

const te = new TextEncoder(), der = (k, n) => hkdf(sha256, te.encode(k), te.encode('don-nano'), te.encode(n), 32);
export const claveValida = k => mismaLlave(der(k, 'publicar'));
const llaves = () => { const k = localStorage.getItem('dn-clave'); return { publicar: der(k, 'publicar'), avisos: der(k, 'avisos') }; };
const copia = () => structuredClone(datos.estado);
const guardar = e => guardarEstado(llaves().publicar, e);

let V, pag = 'inicio', B = null, tel = null;
export function entrar(v, nueva) { V = v; if (nueva) { pag = 'inicio'; B = null; } pintar(); }
function ir(p) { pag = p; pintar(); scrollTo(0, 0); }
function pintar() { V.innerHTML = `<div class="panel">${pag === 'inicio' ? '' : '<button class="volver" data-ir="inicio">← Mi puesto</button>'}${P[pag]()}</div>`; cargarFotos(V); A[pag]?.(); }
async function ocupado(b, txt, f) {
  const h = b.innerHTML; b.disabled = true; b.textContent = txt;
  try { return await f(); } catch (e) { console.warn(e); aviso(e.message || 'Algo falló. Intenta de nuevo.', 5000); } finally { if (b.isConnected) { b.disabled = false; b.innerHTML = h; } }
}
const foto = r => `<img alt="" ${r?.startsWith('m:') ? `data-ref="${esc(r)}"` : `src="${esc(r || 'img/marca.webp')}"`}>`;
const op = (p, i, t, s, c = '') => `<button class="op ${c}" data-ir="${p}">${I[i]}<span><b>${t}</b><small>${s}</small></span></button>`;

const P = {
  inicio() {
    const f = fechas()[0];
    return `<h1>Mi puesto</h1><div class="opciones">
      ${op('novedad', 'megafono', 'Avisar una novedad', 'Foto, precio y tu voz. Llega a los celulares.', 'principal')}
      ${op('calendario', 'calendario', 'Mis días de feria', f ? `Próxima: ${cuando(f)}` : 'Todavía no marcas fechas')}
      ${op('productos', 'catalogo', 'Mis productos', `${datos.estado.productos.length} en el catálogo`)}
      ${op('cartel', 'qr', 'Cartel con código QR', 'Para imprimir y poner en el puesto')}
      ${op('ajustes', 'ajustes', 'Datos del puesto', datos.estado.puesto.whatsapp ? 'Lugar y WhatsApp' : 'Falta poner tu WhatsApp')}</div>
      <p class="nota" id="tel">${tel === null ? 'Contando celulares con avisos…' : textoTel()}</p>`;
  },
  novedad() {
    B ||= { producto: '', nuevo: null, texto: '', voz: 'app', cual: VOCES[0][0], audio: null };
    const p = B.nuevo || datos.estado.productos.find(x => x.id === B.producto);
    return `<h1>Avisar una novedad</h1>
      <h2>1. ¿Qué llegó?</h2><div class="elige"><button data-nuevo aria-pressed="${!!B.nuevo}"><span class="mas">+</span>Producto nuevo</button>
        ${datos.estado.productos.map(x => `<button data-elegir="${esc(x.id)}" aria-pressed="${!B.nuevo && B.producto === x.id}">${foto(x.foto)}${esc(x.nombre)}</button>`).join('')}</div>
      ${B.nuevo ? ficha(B.nuevo) : ''}
      <h2>2. ¿Qué quieres decir?</h2>
      <label class="c"><span>Mensaje</span><textarea id="texto" maxlength="600" placeholder="Ej: Llegó la polera de la calavera a $12.990. Hay pocas.">${esc(B.texto)}</textarea></label>
      <div class="fila">${puedeDictar ? `<button class="b chico hueco" data-dictar>${I.mic} Dictar</button>` : ''}${p ? '<button class="b chico hueco" data-sugerir>Escribir por mí</button>' : ''}</div>
      <h2>3. ¿Con qué voz?</h2>
      <div class="seg"><button data-voz="app" aria-pressed="${B.voz === 'app'}">Voz de la app</button><button data-voz="mia" aria-pressed="${B.voz === 'mia'}">Mi propia voz</button></div>
      ${B.voz === 'app' ? `<label class="c"><span>Elige la voz</span><select id="cual">${VOCES.map(([k, t]) => `<option value="${k}" ${k === B.cual ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <button class="b hueco" data-crear>${B.audio ? 'Volver a crear el audio' : 'Crear el audio'}</button><div id="prog"></div>
        <p class="nota">La primera vez baja la voz a este celular (97 MB). Hazlo con wifi.</p>`
      : `<div class="grabar" id="grab"><button class="g" data-grabar aria-label="Grabar">${I.mic}</button><p id="gt">${B.audio ? 'Toca para grabar de nuevo' : 'Toca y habla. Máximo ' + MAX_SEG + ' segundos.'}</p></div>`}
      ${B.audio ? '<div><p style="font-weight:700;margin-bottom:8px">Así se va a escuchar</p><audio controls id="previa"></audio></div>' : ''}
      <button class="b rojo todo" data-publicar style="min-height:62px;font-size:19px">${I.megafono} Publicar y avisar</button>`;
  },
  enviado() {
    const r = B?.res || {};
    return `<h1>¡Publicado!</h1><p>${r.error ? 'La novedad ya se ve en la app, pero los avisos no salieron. ' + esc(r.error) : r.total ? `El aviso salió a ${r.ok} de ${r.total} ${r.total === 1 ? 'celular' : 'celulares'}.` : 'La novedad ya se ve en la app. Todavía no hay celulares con avisos activados.'}</p>
      <a class="b" href="#/novedades">Ver cómo quedó</a><button class="b hueco" data-ir="inicio">Volver a mi puesto</button>`;
  },
  calendario() {
    const h = Object.values(datos.estado.dias).at(-1) || { desde: '10:00', hasta: '15:00' }; B = B?.dias ? B : { dias: structuredClone(datos.estado.dias), h: { ...h } };
    const real = datos.estado.dias; datos.estado.dias = B.dias; const m = meses(true), prox = fechas(); datos.estado.dias = real;
    return `<h1>Mis días de feria</h1><p>Toca los días que vas a estar. La gente ve los mismos días en su app.</p>${m}
      <div class="dos"><label class="c"><span>Desde</span><input type="time" id="desde" value="${esc(B.h.desde)}"></label><label class="c"><span>Hasta</span><input type="time" id="hasta" value="${esc(B.h.hasta)}"></label></div>
      <p class="nota">${prox.length ? `${prox.length} ${prox.length === 1 ? 'día marcado' : 'días marcados'}. El próximo es ${cuando(prox[0])}.` : 'No hay días marcados.'}</p>
      <button class="b todo" data-guardar-dias>Guardar calendario</button>`;
  },
  productos() {
    return `<h1>Mis productos</h1><button class="b" data-editar="">Agregar producto</button>${['poleras', 'cocina'].map(c => `<section><h2>${c === 'poleras' ? 'Poleras' : 'Cocina'}</h2><ul class="lista">${datos.estado.productos.filter(p => p.cat === c).map(p =>
      `<li>${foto(p.foto).replace('<img', '<img class="mini"')}<span class="crece"><b>${esc(p.nombre)}</b>${plata(p.precio)}${p.agotado ? ', agotado' : ''}</span><button class="b chico hueco" data-editar="${esc(p.id)}">Editar</button></li>`).join('')}</ul></section>`).join('')}`;
  },
  editar() {
    return `<h1>${B.es ? 'Editar producto' : 'Producto nuevo'}</h1>${ficha(B.nuevo)}
      ${B.es ? `<label style="display:flex;gap:12px;align-items:center;font-weight:700;min-height:48px"><input type="checkbox" id="agotado" style="width:26px;height:26px" ${B.nuevo.agotado ? 'checked' : ''}>Agotado</label>` : ''}
      <button class="b todo" data-guardar-prod>Guardar</button>${B.es ? '<button class="b hueco" data-borrar>Quitar del catálogo</button>' : ''}`;
  },
  cartel: () => `<h1>Cartel con código QR</h1><p>Imprímelo y ponlo en el puesto. Al escanearlo se abre la app.</p><canvas id="cartel" width="1240" height="1754" role="img" aria-label="Cartel con código QR de Don Nano"></canvas><button class="b todo" data-bajar>Guardar imagen</button>`,
  ajustes() {
    const p = datos.estado.puesto;
    return `<h1>Datos del puesto</h1><label class="c"><span>¿Dónde está el puesto?</span><input id="lugar" maxlength="90" value="${esc(p.lugar)}"></label>
      <label class="c"><span>WhatsApp para pedidos</span><input id="whatsapp" type="tel" inputmode="tel" placeholder="+56 9 1234 5678" value="${esc(p.whatsapp)}"></label>
      <p class="nota">Con tu número aparece el botón “Pedir por WhatsApp” en cada producto. Lo puede ver cualquiera que abra la app.</p>
      <label class="c"><span>Mensaje bajo el calendario (opcional)</span><textarea id="nota" maxlength="200">${esc(p.nota)}</textarea></label>
      <button class="b todo" data-guardar-datos>Guardar</button><button class="b hueco" data-salir>Quitar el panel de este celular</button>`;
  },
};
const ficha = n => `<div class="panel" style="padding:0;gap:14px"><label class="b hueco" style="min-height:${n.foto ? 0 : 120}px;padding:${n.foto ? '6px' : '20px'}">${n.foto ? foto(n.foto).replace('<img', '<img style="width:100%;border-radius:8px;aspect-ratio:4/3;object-fit:cover"') : 'Sacar o elegir foto'}<input type="file" accept="image/*" id="foto" hidden></label>
  <label class="c"><span>Nombre</span><input id="nombre" maxlength="60" value="${esc(n.nombre)}"></label>
  <div class="dos"><label class="c"><span>Precio</span><input id="precio" inputmode="numeric" placeholder="$" value="${n.precio ? plata(n.precio) : ''}"></label><label class="c"><span>Pestaña</span><select id="cat"><option value="poleras" ${n.cat === 'poleras' ? 'selected' : ''}>Poleras</option><option value="cocina" ${n.cat === 'cocina' ? 'selected' : ''}>Cocina</option></select></label></div>
  <label class="c"><span>Descripción (opcional)</span><input id="desc" maxlength="160" value="${esc(n.desc)}"></label></div>`;
const vacio = () => ({ id: id(), cat: 'poleras', nombre: '', precio: 0, foto: '', desc: '', nuevo: true });
const textoTel = () => tel === 0 ? 'Todavía no hay celulares con avisos activados.' : tel === 1 ? '1 celular recibe tus avisos.' : tel > 1 ? `${tel} celulares reciben tus avisos.` : '';

/* ---------- lo que pasa después de pintar cada pantalla ---------- */
const A = {
  inicio() { if (B?.foto) URL.revokeObjectURL(B.foto); B = null; telefonos(llaves().publicar).then(l => { tel = l.length; const e = $('#tel'); if (e) e.textContent = textoTel(); }).catch(() => {}); },
  novedad() { const a = $('#previa'); if (a) a.src = URL.createObjectURL(B.audio); $('#texto').oninput = e => { B.texto = e.target.value; if (B.voz === 'app' && B.audio) { B.audio = null; a?.closest('div').remove(); } }; const c = $('#cual'); if (c) c.onchange = () => { B.cual = +c.value; B.audio = null; pintar(); }; enlazar(); },
  editar: enlazar,
  calendario() { for (const k of ['desde', 'hasta']) $('#' + k).onchange = e => { B.h[k] = e.target.value; }; },
  cartel: dibujarCartel,
};
function enlazar() {
  const n = B.nuevo; if (!n) return;
  $('#nombre').oninput = e => { n.nombre = e.target.value; }; $('#desc').oninput = e => { n.desc = e.target.value; }; $('#cat').onchange = e => { n.cat = e.target.value; };
  $('#precio').oninput = e => { n.precio = +e.target.value.replace(/\D/g, ''); }; $('#precio').onblur = e => { e.target.value = n.precio ? plata(n.precio) : ''; };
  $('#foto').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { n.blob = await achicarFoto(f); n.foto = URL.createObjectURL(n.blob); pintar(); } catch { aviso('No pude leer esa foto. Prueba con otra.'); } };
}
function revisar(n) { if (!n.nombre.trim()) throw new Error('Ponle un nombre al producto'); if (!n.precio) throw new Error('Falta el precio'); }
async function listoProducto(n) { const { blob, ...p } = n; if (blob) p.foto = await subirMedia(llaves().publicar, blob); p.nombre = p.nombre.trim(); return p; }

/* ---------- acciones ---------- */
let rec = null, dejarDictar = null;
async function terminarGrabacion() { const r = rec; rec = null; clearInterval(r.t); try { B.audio = await r.g.parar(); } catch (e) { aviso(e.message); } if (pag === 'novedad') pintar(); }
document.addEventListener('click', async ev => {
  const b = ev.target.closest('.panel button'); if (!b || !V?.contains(b)) return; const d = b.dataset;
  if (d.ir) { if (rec) await terminarGrabacion(); return ir(d.ir); }
  if ('nuevo' in d) { B.nuevo = vacio(); B.producto = ''; return pintar(); }
  if (d.elegir) { B.producto = d.elegir; B.nuevo = null; const s = $('.elige').scrollLeft; pintar(); $('.elige').scrollLeft = s; return; }
  if ('sugerir' in d) {
    const p = B.nuevo || datos.estado.productos.find(x => x.id === B.producto); if (!p.nombre || !p.precio) return aviso('Primero pon el nombre y el precio');
    const f = fechas()[0]; B.texto = `¡Hola! Aquí Don Nano. Llegó ${p.nombre.replace(/^./, c => c.toLowerCase())}, a ${plata(p.precio)}. ${f ? `Nos vemos ${cuando(f) === 'hoy' || cuando(f) === 'mañana' ? cuando(f) : 'el ' + cuando(f)} en la feria.` : 'Te espero en la feria.'}`; B.audio = B.voz === 'app' ? null : B.audio; return pintar();
  }
  if ('dictar' in d) {
    if (dejarDictar) return dejarDictar();
    const antes = B.texto ? B.texto.trim() + ' ' : ''; b.innerHTML = I.parar + ' Te escucho…';
    dejarDictar = dictar(t => { B.texto = antes + t; const x = $('#texto'); if (x) x.value = B.texto; }, err => { dejarDictar = null; if (err && err !== 'no-speech' && err !== 'aborted') aviso(err === 'not-allowed' ? 'Falta permiso para usar el micrófono' : 'No se pudo dictar. Escríbelo.'); if (pag === 'novedad') { if (B.voz === 'app') B.audio = null; pintar(); } }); return;
  }
  if (d.voz) { if (rec) await terminarGrabacion(); if (B.voz !== d.voz) { B.voz = d.voz; B.audio = null; } return pintar(); }
  if ('grabar' in d) {
    if (rec) return terminarGrabacion();
    let g; try { g = await grabar(); } catch { return aviso('Falta permiso para usar el micrófono'); }
    const ini = Date.now(); $('#grab').classList.add('grabando'); b.innerHTML = I.parar; b.setAttribute('aria-label', 'Terminar');
    const tic = () => { const s = Math.floor((Date.now() - ini) / 1000); const e = $('#gt'); if (e) e.textContent = `Grabando ${s} s. Toca para terminar.`; if (s >= MAX_SEG && rec) terminarGrabacion(); };
    rec = { g, t: setInterval(tic, 300) }; tic(); return;
  }
  if ('crear' in d) return ocupado(b, 'Creando…', crearVoz);
  if ('publicar' in d) return ocupado(b, 'Publicando…', () => publicar(b));
  if (d.dia) { if (B.dias[d.dia]) delete B.dias[d.dia]; else B.dias[d.dia] = { ...B.h }; const y = scrollY; pintar(); scrollTo(0, y); $(`[data-dia="${d.dia}"]`)?.focus({ preventScroll: true }); return; }
  if ('guardarDias' in d) return ocupado(b, 'Guardando…', async () => {
    if (B.h.desde >= B.h.hasta) throw new Error('La hora de término tiene que ser después de la de inicio');
    for (const f in B.dias) if (f >= hoy()) B.dias[f] = { ...B.h }; const e = copia(); e.dias = B.dias; await guardar(e); B = null; aviso('Calendario guardado'); ir('inicio');
  });
  if (d.editar !== undefined) { const p = datos.estado.productos.find(x => x.id === d.editar); B = { es: !!p, nuevo: p ? { ...p } : vacio() }; return ir('editar'); }
  if ('guardarProd' in d) return ocupado(b, 'Guardando…', async () => {
    revisar(B.nuevo); if (B.es) B.nuevo.agotado = $('#agotado').checked || undefined; const p = await listoProducto(B.nuevo), e = copia(), i = e.productos.findIndex(x => x.id === p.id);
    if (i < 0) e.productos.unshift(p); else e.productos[i] = p; await guardar(e); aviso('Producto guardado'); ir('productos');
  });
  if ('borrar' in d) { if (!d.seguro) { d.seguro = 1; b.textContent = 'Toca otra vez para quitarlo'; return; } return ocupado(b, 'Quitando…', async () => { const e = copia(); e.productos = e.productos.filter(x => x.id !== B.nuevo.id); e.novedades = e.novedades.filter(x => x.producto !== B.nuevo.id); await guardar(e); aviso('Quitado del catálogo'); ir('productos'); }); }
  if ('guardarDatos' in d) return ocupado(b, 'Guardando…', async () => {
    const w = $('#whatsapp').value.trim(), n = w.replace(/\D/g, ''); if (w && n.length < 8) throw new Error('Revisa el número de WhatsApp');
    const e = copia(); e.puesto = { lugar: $('#lugar').value.trim(), whatsapp: !n ? '' : '+' + (n.length === 9 ? '56' + n : n.length === 8 ? '569' + n : n), nota: $('#nota').value.trim() }; await guardar(e); aviso('Datos guardados'); ir('inicio');
  });
  if ('bajar' in d) { const a = document.createElement('a'); a.href = $('#cartel').toDataURL('image/png'); a.download = 'cartel-don-nano.png'; a.click(); return; }
  if ('salir' in d) { if (!d.seguro) { d.seguro = 1; b.textContent = 'Toca otra vez. Para volver necesitas el enlace privado'; return; } localStorage.removeItem('dn-clave'); location.hash = '#/novedades'; location.reload(); }
});
async function crearVoz() {
  if (!B.texto.trim()) throw new Error('Primero escribe o dicta el mensaje');
  const caja = $('#prog'); caja.innerHTML = '<progress max="1" value="0"></progress><p class="nota"></p>';
  const T = { bajando: 'Bajando la voz', preparando: 'Preparando la voz', hablando: 'Creando el audio' };
  B.audio = await sintetizar(B.texto, B.cual, (e, v) => { $('progress', caja).value = v; $('p', caja).textContent = `${T[e]}${e === 'preparando' ? '…' : ` ${Math.round(v * 100)}%`}`; }).finally(() => { caja.innerHTML = ''; });
  if (pag === 'novedad') pintar();
}
async function publicar(b) {
  if (!B.nuevo && !B.producto) throw new Error('Elige qué producto llegó');
  if (B.nuevo) revisar(B.nuevo);
  if (!B.texto.trim()) throw new Error('Escribe o dicta el mensaje');
  if (rec) await terminarGrabacion();
  if (!B.audio) { if (B.voz === 'mia') throw new Error('Falta grabar tu voz'); await crearVoz(); b = $('[data-publicar]'); if (b) { b.disabled = true; b.textContent = 'Publicando…'; } }
  const L = llaves(), e = copia(); let p;
  if (B.nuevo) { p = await listoProducto(B.nuevo); e.productos.unshift(p); } else { p = e.productos.find(x => x.id === B.producto); p.nuevo = true; delete p.agotado; }
  const n = { id: id(), producto: p.id, titulo: p.nombre, texto: B.texto.trim(), audio: await subirMedia(L.publicar, B.audio), ts: Date.now() };
  e.novedades.unshift(n); await guardar(e);
  const res = await avisarATodos(L, { id: n.id, titulo: `${p.nombre}, ${plata(p.precio)}`, texto: n.texto.slice(0, 220), foto: p.foto.startsWith('m:') ? '' : p.foto }).catch(x => ({ error: x.message }));
  B = { res }; ir('enviado');
}

/* ---------- cartel ---------- */
export async function dibujarCartel() {
  const c = $('#cartel'), x = c.getContext('2d'), W = c.width, { default: qr } = await import('../vendor/qr.js');
  await Promise.all([document.fonts.load('60px Bowlby'), document.fonts.load('700 40px Hanken')]);
  const im = new Image(); im.src = 'img/marca.webp'; await im.decode();
  x.fillStyle = '#141211'; x.fillRect(0, 0, W, c.height); x.fillStyle = '#e2a948'; x.fillRect(0, 640, W, c.height - 640);
  x.globalCompositeOperation = 'lighten'; x.drawImage(im, W / 2 - 235, 20, 470, 470); x.globalCompositeOperation = 'source-over';
  x.textAlign = 'center'; x.fillStyle = '#e2a948'; x.font = '124px Bowlby'; x.fillText('Don Nano', W / 2, 600);
  x.fillStyle = '#141211'; x.font = '66px Bowlby'; x.fillText('Escucha las novedades', W / 2, 752); x.fillText('antes de venir', W / 2, 830);
  const q = qr(0, 'M'); q.addData(URL_APP); q.make(); const n = q.getModuleCount(), t = Math.floor(620 / n), l = t * n, ox = (W - l) / 2, oy = 925;
  x.fillStyle = '#fff'; x.beginPath(); x.roundRect(ox - 46, oy - 46, l + 92, l + 92, 34); x.fill(); x.fillStyle = '#141211';
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (q.isDark(i, j)) x.fillRect(ox + j * t, oy + i * t, t, t);
  x.font = '750 42px Hanken'; x.fillText('Apunta la cámara de tu celular al código', W / 2, 1662);
}
