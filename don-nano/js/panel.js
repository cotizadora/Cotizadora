// Pantallas de la app del puesto. Solo funcionan con la clave del enlace privado.
import { $, esc, plata, id, aviso, guion, fechaLarga, hoy, cuando, hace, diaSemana } from './util.js';
import { hkdf, sha256 } from '../vendor/nostr.js';
import { datos, guardarEstado, subirMedia, media } from './datos.js';
import { avisarATodos, telefonos, mismaLlave } from './avisos.js';
import { VOCES, MAX_SEG, sintetizar, grabar, dictar, puedeDictar, achicarFoto, deArchivo } from './voz.js';
import { achicarVideo, SEG_VIDEO } from './video.js';
import { extras, todas, cuantos, nombreSeccion, limpiar, parecida, asegurar, juntar } from './secciones.js';
import { audioPropio, audioProducto } from './audios.js';
import { img, medio, cargarFotos, abrirHoja, MARCA } from './piezas.js';
import { semanas, proximaFeria, proximos, feriaPlaneada, falta, faltas, nombresDeFerias, DIAS, ORDEN } from './semana.js';
import { URL_APP, WHATSAPP } from './config.js';
import { I } from './iconos.js';

const te = new TextEncoder(), der = (k, n) => hkdf(sha256, te.encode(k), te.encode('don-nano'), te.encode(n), 32);
export const claveValida = k => mismaLlave(der(k, 'publicar'));
const llaves = () => { const k = localStorage.getItem('dn-clave'); return { publicar: der(k, 'publicar'), avisos: der(k, 'avisos') }; };
const copia = () => structuredClone(datos.estado);
const guardar = e => guardarEstado(llaves().publicar, e);

let V, pag = 'inicio', B = null, tel = null;
let cambios = {}, hecho = '', trabajando = 0; // cambios de "Mis productos" que todavía no se guardan
export const porGuardar = () => !!(rec || trabajando || Object.keys(cambios).length || (pag === 'editar' ? cambiado() : /^paso|^novedad|^cambio/.test(pag) && B));
export const sePuedeInterrumpir = () => !porGuardar() && !document.querySelector('dialog[open]') && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
const subido = () => `Guardado y subido a las ${new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false })}`;
// Barra fija abajo, con el botón Guardar siempre a la vista.
const barraGuardar = (falta, texto, boton, extra = '') => `<div class="barra-guardar ${falta ? 'falta' : hecho ? 'listo' : ''}" role="status"><b>${falta || !hecho ? '' : I.ok}${texto}</b><div>${extra}<button class="b grande" ${boton}>Guardar cambios</button></div></div>`;
function anotarCambio(pid, que) {
  const p = datos.estado.productos.find(x => x.id === pid), c = { ...cambios[pid], ...que };
  if (c.cat === p.cat) delete c.cat;
  if ('agotado' in c && !!c.agotado === !!p.agotado) delete c.agotado;
  if (Object.keys(c).length) cambios[pid] = c; else delete cambios[pid];
  hecho = ''; mismoLugar();
}
// ¿Lo que se ve en "Editar producto" es distinto de lo publicado?
function cambiado() {
  const n = B?.nuevo, p = n && datos.estado.productos.find(x => x.id === n.id); if (!p) return !!n;
  return !!(n.blob || n.clip || n.voz || n.catNueva) || ['nombre', 'precio', 'desc', 'cat', 'audio', 'agotado', 'video'].some(k => (n[k] || '') !== (p[k] || ''));
}
const textoEditar = () => cambiado() ? 'Hay cambios sin guardar' : 'Sin cambios por guardar';
export function entrar(v) { V = v; history.replaceState({ pag: 'inicio', n: 0 }, ''); pag = 'inicio'; B = null; pintar(); }
// Llegaron datos nuevos: se repinta solo si no está escribiendo, grabando ni preparando algo.
export function refrescar() { if (V && !rec && !B && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) pintar(); }
// Cada pantalla queda en el historial para que el botón Atrás del teléfono vuelva a la anterior.
function ir(p) {
  const n = history.state?.n || 0;
  if (p === 'inicio') { if (n) return history.go(-n); }
  else history.pushState({ pag: p, n: n + 1 }, '');
  mostrar(p);
}
function mostrar(p) { parlante.pause(); if (p !== 'productos') hecho = ''; pag = p; pintar(); scrollTo(0, 0); }
addEventListener('popstate', e => {
  if (!V || !e.state) return;
  if (rec) { const r = rec; rec = null; clearInterval(r.t); r.g.parar().catch(() => {}); }
  const p = e.state.pag;
  if (pag === 'editar' && p !== 'editar' && !trabajando && cambiado()) { // no se pierde nada por apretar Atrás
    history.pushState({ pag: 'editar', n: (e.state.n || 0) + 1 }, '');
    abrirHoja('<h2>Tienes cambios sin guardar</h2><button class="b todo grande" id="si-guardar">Guardar cambios</button><button class="b hueco" id="no-guardar">Salir sin guardar</button>');
    $('#si-guardar').onclick = () => { $('#hoja').close(); $('[data-guardar-prod=""]').click(); };
    $('#no-guardar').onclick = () => { $('#hoja').close(); B = null; ir('productos'); };
    return;
  }
  mostrar({ novedad: B?.voz, editar: B?.es, paso2: B?.alta, paso3: B?.alta, paso4: B?.alta, cambio: B?.sem, enviado: B?.res }[p] == null && ['novedad', 'editar', 'enviado', 'cambio', 'paso2', 'paso3', 'paso4'].includes(p) ? 'inicio' : p);
});
function pintar() {
  V.innerHTML = `<div class="panel">${pag === 'inicio' ? '' : /^paso[234]/.test(pag) ? '<button class="volver" data-atras>← Atrás</button>' : '<button class="volver" data-ir="inicio">← Volver al inicio</button>'}${P[pag]()}</div>`;
  cargarFotos(V); A[pag]?.();
}
async function ocupado(b, txt, f) {
  const h = b.innerHTML; b.disabled = true; b.textContent = txt; trabajando++;
  try { return await f(); } catch (e) { console.warn(e); aviso(e.message || 'Algo falló. Intenta de nuevo.', 5000); } finally { trabajando--; if (b.isConnected) { b.disabled = false; b.innerHTML = h; } }
}
const foto = r => img(r);
const nueva = voz => ({ producto: null, texto: '', voz, cual: VOCES[0][0], audio: null, otros: {} });
const op = (p, i, t, s, c = '') => `<button class="op ${c}" data-ir="${p}">${I[i]}<span><b>${t}</b><small>${s}</small></span></button>`;

const P = {
  inicio() {
    const f = proximaFeria();
    return `<h1>Agregar un producto</h1>${tarjetaMedio()}
      <div class="opciones">
      ${op('calendario', 'calendario', 'Mi semana de ferias', f ? `${cuando(f.fecha).replace(/^./, c => c.toUpperCase())}: ${esc(f.feria)}` : 'Todavía no pones tus ferias')}
      ${op('faltar', 'faltar', 'Avisar que no voy a la feria', faltas().length ? `Avisado: ${faltas().map(cuando).join(', ')}` : 'Con un texto o con tu voz')}
      ${op('productos', 'catalogo', 'Mis productos', Object.keys(cambios).length ? '<b class="rojo-t">Tienes cambios sin guardar</b>' : `${datos.estado.productos.length} en el catálogo`)}
      ${op('avisos', 'megafono', 'Mis avisos', 'Ver o quitar lo que ya publicaste')}
      ${op('cartel', 'qr', 'Cartel con código QR', 'Para imprimir y poner en el puesto')}
      ${op('ajustes', 'ajustes', 'Datos del puesto', 'Lugar y WhatsApp')}</div>
      <p class="nota" id="tel">${tel === null ? 'Contando celulares con avisos…' : textoTel()}</p>
      <a class="b hueco" href="${URL_APP}" target="_blank" rel="noopener">Ver la app como cliente</a>`;
  },
  // Agregar un producto, paso a paso: foto o video, voz, datos y publicar.
  paso1: () => `<h1>Agregar un producto</h1>${tarjetaMedio()}`,
  paso2() {
    const n = B.nuevo;
    return `${avance(2)}<h1>Cuéntalo con tu voz</h1>${mini(n)}
      ${n.voz ? `<div class="oye"><b>Así se va a escuchar</b><audio controls id="previa"></audio><button class="b hueco" data-grabar>${I.mic} Grabar de nuevo</button></div><button class="b todo grande" data-ir="paso3">Seguir</button>`
        : `<button class="graba" data-grabar><span class="bola">${I.mic}</span><b>Toca y habla</b><small>Di qué es y cuánto cuesta</small></button><button class="b hueco" data-ir="paso3">Seguir sin audio</button>`}`;
  },
  paso3: () => `${avance(3)}<h1>Precio y datos</h1>${campos(B.nuevo)}<button class="b todo grande" data-a4>Seguir</button>`,
  paso4() {
    const n = B.nuevo;
    return `${avance(4)}<h1>Revisa y publica</h1><div class="oye">${medio({ foto: n.foto, video: n.clip && URL.createObjectURL(n.clip) }, '', 'revisa')}<h2>${esc(n.nombre)}</h2><p><b>${plata(n.precio)}</b>${n.desc ? `<br>${esc(n.desc)}` : ''}<br>Sección: ${esc(n.catNueva ? limpiar(n.catNueva) : nombreSeccion(n.cat))}</p>
        ${n.voz ? '<audio controls id="previa"></audio>' : '<p class="nota">Va sin audio grabado. En el catálogo lo lee la voz del celular de cada cliente.</p><button class="b hueco" data-decir-solo>Que lo diga la voz de la app</button><div id="prog"></div>'}</div>
      <button class="b rojo todo grande" data-publicar-alta="1">${I.megafono} Publicar y avisar</button>
      <button class="b hueco" data-publicar-alta="">Publicar sin avisar</button><p class="nota">Con aviso, sale en Novedades y suena en los celulares. Sin aviso, solo queda en el catálogo.</p>`;
  },
  novedad() {
    const mia = B.voz === 'mia', sin = B.voz === 'sin', p = datos.estado.productos.find(x => x.id === B.producto);
    const mensaje = `<label class="c"><span>${mia ? 'Texto para acompañar tu voz' : 'Escribe el mensaje'}</span><textarea id="texto" maxlength="600" placeholder="Ej: Llegó la polera de la calavera a $12.990. Hay pocas.">${esc(B.texto)}</textarea></label>
      <div class="fila">${puedeDictar ? `<button class="b chico hueco" data-dictar>${I.mic} Dictar</button>` : ''}${p ? '<button class="b chico hueco" data-sugerir>Escribir por mí</button>' : ''}</div>`;
    const quien = B.falto ? `<h2>¿Qué días no vas?</h2><div class="dias-falta">${proximos(8).filter(feriaPlaneada).map(f => `<button data-falto="${f}" aria-pressed="${B.falto.includes(f)}"><b>${cuando(f) === fechaLarga(f) ? `${DIAS[diaSemana(f)]} ${+f.slice(8)}` : cuando(f).replace(/^./, c => c.toUpperCase())}</b><small>${esc(feriaPlaneada(f).feria)}</small></button>`).join('')}</div><h2>¿Cómo les avisas?</h2>` : mini(p);
    const oye = B.audio ? `<div class="oye"><b>Así se va a escuchar</b><audio controls id="previa"></audio>${mia ? '<button class="b hueco" data-grabar>Grabar de nuevo</button>' : ''}</div>` : '';
    const publica = `<button class="b rojo todo" data-publicar style="min-height:66px;font-size:20px">${I.megafono} Publicar y avisar</button>`;
    const modo = `<div class="seg" role="group" aria-label="Cómo avisar">${[['mia', 'Mi voz'], ['app', 'Voz de la app'], ['sin', 'Sin audio']].map(([k, t]) => `<button data-voz="${k}" aria-pressed="${B.voz === k}">${t}</button>`).join('')}</div>`;
    const titulo = `<h1>${B.falto ? 'Avisar que no voy' : 'Avisar una novedad'}</h1>${quien}${modo}`;
    if (sin) return `${titulo}${B.falto ? '' : '<h2>Mensaje (opcional)</h2>'}${mensaje}${publica}`;
    return mia ? `${titulo}${oye || `<button class="graba" data-grabar><span class="bola">${I.mic}</span><b>Toca y habla</b><small>Máximo ${MAX_SEG} segundos</small></button>`}
        <details class="mas" ${B.mas ? 'open' : ''}><summary>Agregar un texto</summary><div>${mensaje}</div></details>${publica}`
      : `${titulo}<h2>¿Qué quieres decir?</h2>${mensaje}
        <label class="c"><span>Elige la voz</span><select id="cual">${VOCES.map(([k, t]) => `<option value="${k}" ${k === B.cual ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <button class="b hueco" data-crear>${B.audio ? 'Volver a crear el audio' : 'Escuchar cómo queda'}</button><div id="prog"></div>${oye}
        <p class="nota">La primera vez baja la voz a este celular (97 MB). Hazlo con wifi.</p>${publica}`;
  },
  enviado() {
    const r = B?.res || {};
    return `<h1>¡Publicado!</h1><p class="${r.ok || r.callado ? '' : 'ojo'}">${r.callado ? 'El producto ya está en el catálogo. No se mandó aviso.' : r.error ? 'La novedad ya se ve en la app, pero los avisos no salieron. ' + esc(r.error) : r.total ? `El aviso salió a ${r.ok} de ${r.total} ${r.total === 1 ? 'celular' : 'celulares'}.` : 'La novedad ya se ve en la app. Todavía no hay celulares con avisos activados, así que no le sonó a nadie. En cada celular hay que abrir la app de clientes y tocar “Activar avisos con sonido”.'}</p>
      <button class="b" data-ir="inicio">Listo</button><a class="b hueco" href="${URL_APP}" target="_blank" rel="noopener">Ver cómo quedó</a>`;
  },
  calendario() {
    if (!B?.sem || B.i !== 0) B = { i: 0, sem: structuredClone(semanas()[0]) };
    const c = semanas().slice(1);
    return `<h1>Mi semana</h1><p>Se repite todas las semanas. Elige la feria de cada día.</p>${filasSemana()}<button class="b todo" data-guardar-sem>Guardar mi semana</button>
      ${faltas().length ? `<section class="oye"><h2>Días que no voy</h2><ul class="lista">${faltas().map(f => `<li><b>${fechaLarga(f)}</b><button class="b chico hueco" data-si-voy="${f}">Sí voy</button></li>`).join('')}</ul></section>` : ''}
      <section class="oye"><h2>Cambios por fecha</h2><p>Si vas a ir a otra feria, ponlo aquí con su fecha.</p>
      ${c.length ? `<ul class="lista">${c.map((x, i) => `<li><span class="crece"><b>${x.a === x.de ? 'Solo el' : 'Desde el'} ${fechaLarga(x.de)}</b>${x.a && x.a !== x.de ? `hasta el ${fechaLarga(x.a)}` : ''}</span><button class="b chico hueco" data-cambio="${i + 1}">Editar</button></li>`).join('')}</ul>` : ''}
      <button class="b hueco" data-cambio="">Agregar un cambio</button></section>`;
  },
  cambio() {
    return `<h1>Cambio por fecha</h1><div class="fechas"><label class="c"><span>Desde</span><input type="date" id="de" min="${hoy()}" value="${esc(B.sem.de)}"></label><label class="c"><span>Hasta (opcional)</span><input type="date" id="a" min="${esc(B.sem.de || hoy())}" value="${esc(B.sem.a)}"></label></div>
      <p class="nota">Si es un solo día, pon la misma fecha en las dos. Sin fecha final, queda así en adelante.</p>${filasSemana()}
      <button class="b todo" data-guardar-sem>Guardar cambio</button>${B.i ? '<button class="b hueco" data-quitar-sem>Quitar este cambio</button>' : ''}`;
  },
  productos() {
    const nc = Object.keys(cambios).length;
    return `<h1>Mis productos</h1><button class="b" data-ir="paso1">Agregar producto</button>${extras().length ? '<button class="b hueco" data-ir="secciones">Ordenar las secciones</button>' : ''}${todas().filter(c => cuantos(c.id)).map(c => `<section><h2>${esc(c.nombre)}</h2><ul class="lista prods">${datos.estado.productos.filter(p => p.cat === c.id).map(p => ({ p, q: { ...p, ...cambios[p.id] } })).map(({ p, q }) =>
      `<li class="${cambios[p.id] ? 'cambio' : ''}">${foto(p.foto).replace('<img', '<img class="mini"')}<span class="crece"><b>${esc(p.nombre)}</b>${plata(p.precio)}${q.agotado ? ', agotado' : ''}${cambios[p.id] ? '<small>Falta guardar</small>' : ''}</span><span class="acc"><button class="b chico hueco" data-oir-prod="${esc(p.id)}" aria-pressed="false" aria-label="Escuchar el audio de ${esc(p.nombre)}">${I.parlante}</button><button class="b chico rojo" data-avisar="${esc(p.id)}">Avisar</button><button class="b chico hueco" data-editar="${esc(p.id)}">Editar</button></span>
        <span class="acc"><select data-mover="${esc(p.id)}" aria-label="Sección de ${esc(p.nombre)}">${todas().map(x => `<option value="${esc(x.id)}" ${x.id === q.cat ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}<option value="+">Crear otra sección…</option></select><button class="b chico hueco" data-agotar="${esc(p.id)}">${q.agotado ? 'Ya hay' : 'Agotado'}</button></span></li>`).join('')}</ul></section>`).join('')}
      ${barraGuardar(nc, nc ? `${nc} ${nc === 1 ? 'producto' : 'productos'} sin guardar` : hecho || 'Todo está guardado', `data-guardar-lista ${nc ? '' : 'disabled'}`, nc ? '<button class="b hueco" data-deshacer>Deshacer</button>' : '')}`;
  },
  avisos() {
    return `<h1>Mis avisos</h1><p>Lo que ven tus clientes en Novedades, de lo más nuevo a lo más antiguo.</p><ul class="lista">${datos.estado.novedades.map(n =>
      `<li><span class="crece"><b>${esc(n.titulo)}</b>${hace(n.ts)}${n.audio ? ', con audio' : ''}</span><button class="b chico hueco" data-quitar-nov="${esc(n.id)}">Quitar</button></li>`).join('') || '<li>No hay avisos publicados.</li>'}</ul>`;
  },
  secciones() {
    return `<h1>Mis secciones</h1><p>Poleras y Cocina van siempre primero. A las demás les puedes cambiar el nombre, o juntar dos en una.</p>
      ${extras().map(x => `<section class="oye"><label class="c"><span>Nombre (${cuantos(x.id)} ${cuantos(x.id) === 1 ? 'producto' : 'productos'})</span><input maxlength="24" id="s-${esc(x.id)}" value="${esc(x.nombre)}"></label><button class="b" data-renombrar="${esc(x.id)}">Guardar nombre</button>
        <label class="c"><span>Juntar con otra</span><select data-juntar="${esc(x.id)}"><option value="">Elige la sección</option>${todas().filter(y => y.id !== x.id).map(y => `<option value="${esc(y.id)}">${esc(y.nombre)}</option>`).join('')}</select></label><div></div></section>`).join('') || '<p>Todavía no hay otras secciones. Se crean al agregar un producto.</p>'}`;
  },
  editar() {
    return `<h1>Editar producto</h1>${ficha(B.nuevo)}
      ${cajaAudio(B.nuevo)}
      ${B.es ? `<label style="display:flex;gap:12px;align-items:center;font-weight:700;min-height:48px"><input type="checkbox" id="agotado" style="width:26px;height:26px" ${B.nuevo.agotado ? 'checked' : ''}>Agotado</label>` : ''}
      <section class="oye"><h2>¿Lo lanzas como novedad?</h2><p>Se guarda y les llega el aviso a tus clientes.</p>
        <button class="b rojo todo" data-guardar-prod="audio">${I.mic} Avisar con audio</button><button class="b rojo todo" data-guardar-prod="sin">${I.megafono} Avisar sin audio</button></section>
      ${B.es ? '<button class="b hueco" data-borrar>Quitar del catálogo</button>' : ''}${barraGuardar(cambiado(), textoEditar(), 'data-guardar-prod=""')}`;
  },
  cartel: () => `<h1>Cartel con código QR</h1><p>Imprímelo y ponlo en el puesto. Al escanearlo se abre la app.</p><canvas id="cartel" width="1240" height="1754" role="img" aria-label="Cartel con código QR de Don Nano"></canvas><button class="b todo" data-bajar>Guardar imagen</button>`,
  ajustes() {
    const p = datos.estado.puesto;
    return `<h1>Datos del puesto</h1><label class="c"><span>¿Cómo te encuentran en la feria? (opcional)</span><input id="lugar" maxlength="90" placeholder="Ej: al lado de las papas, toldo azul" value="${esc(p.lugar === 'Puesto de Don Nano, en la feria' ? '' : p.lugar)}"></label>
      <label class="c"><span>WhatsApp para pedidos</span><input id="whatsapp" type="tel" inputmode="tel" placeholder="+56 9 1234 5678" value="${esc(p.whatsapp === '-' ? '' : p.whatsapp || WHATSAPP)}"></label>
      <p class="nota">Es el número al que te escriben desde cada producto. Lo puede ver cualquiera que abra la app. Si lo borras, el botón desaparece.</p>
      <label class="c"><span>Mensaje bajo el calendario (opcional)</span><textarea id="nota" maxlength="200">${esc(p.nota)}</textarea></label>
      <button class="b todo" data-guardar-datos>Guardar</button><button class="b hueco" data-salir>Quitar mi puesto de este celular</button><p class="nota">¿Cambiaste de celular? Abre en el nuevo el mismo enlace privado.</p>`;
  },
};
const mini = p => `<div class="mini-prod">${foto(p.foto)}<span>${p.nombre ? `<b>${esc(p.nombre)}</b>${plata(p.precio)}` : `<b>${p.clip ? 'Video listo' : 'Foto lista'}</b>`}</span></div>`;
const avance = k => `<p class="avance" aria-label="Paso ${k} de 4">${[1, 2, 3, 4].map(i => `<i class="${i <= k ? 'ya' : ''}"></i>`).join('')}<span>Paso ${k} de 4</span></p>`;
const elegir = (id, txt, icono, tipo, camara = '') => `<label class="b ${id === 'galeria' ? 'hueco' : 'grande'}">${icono} ${txt}<input type="file" accept="${tipo}" ${camara && 'capture="environment"'} data-medio hidden></label>`;
const tarjetaMedio = () => `<div class="oye inicio-alta">${avance(1)}<p><b>Parte con una foto o un video.</b> Después grabas tu voz, pones el precio y publicas.</p>
  ${elegir('foto', 'Sacar foto', I.camara, 'image/*', 1)}${elegir('video', 'Grabar video', I.video, 'video/*', 1)}${elegir('galeria', 'Elegir de la galería', I.galeria, 'image/*,video/*')}
  <div id="carga"></div><p class="nota">Del video se usan los primeros ${SEG_VIDEO} segundos, sin su sonido.</p></div>`;
const campos = n => `<label class="c"><span>Precio</span><input id="precio" class="precio-g" inputmode="numeric" placeholder="$" value="${n.precio ? plata(n.precio) : ''}"></label>
  <label class="c"><span>Nombre</span><input id="nombre" maxlength="60" placeholder="Ej: Polera calavera" value="${esc(n.nombre)}"></label>
  ${n.catNueva === undefined ? `<label class="c"><span>¿En qué sección va?</span><select id="cat">${todas().map(x => `<option value="${esc(x.id)}" ${x.id === n.cat ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}<option value="+">Crear otra sección…</option></select></label>`
    : `<label class="c"><span>Nombre de la sección nueva</span><input id="catNueva" maxlength="24" placeholder="Ej: Juguetes" value="${esc(n.catNueva)}"></label><button class="texto" data-cat-lista>Elegir una sección que ya existe</button>`}
  <label class="c"><span>Descripción (opcional)</span><input id="desc" maxlength="160" placeholder="Ej: Tallas S a XL" value="${esc(n.desc)}"></label>`;
const ficha = n => `<div class="panel" style="padding:0;gap:14px">${medio({ foto: n.foto, video: n.clip ? URL.createObjectURL(n.clip) : n.video }, '', 'revisa')}<label class="b hueco">${I.galeria} Cambiar foto o video<input type="file" accept="image/*,video/*" data-medio hidden></label><div id="carga"></div>${campos(n)}</div>`;
function filasSemana() {
  const s = B.sem, un = s.de && s.de === s.a, n = [...new Set([...nombresDeFerias(), ...s.dias.filter(Boolean)])];
  return `<div class="filas">${ORDEN.filter(i => !un || i === diaSemana(s.de)).map(i => `<label class="fila-dia"><span>${DIAS[i]}</span>${B.otra === i ? `<input data-otra="${i}" maxlength="40" placeholder="Nombre de la feria">`
    : `<select data-feria="${i}"><option value="">Libre</option>${n.map(x => `<option ${x === s.dias[i] ? 'selected' : ''}>${esc(x)}</option>`).join('')}<option value="+">Otra feria…</option></select>`}</label>`).join('')}</div>
    <div class="dos"><label class="c"><span>Llego a las</span><input type="time" id="abre" value="${esc(s.abre)}"></label><label class="c"><span>Me voy a las</span><input type="time" id="cierra" value="${esc(s.cierra)}"></label></div>`;
}
function enlazarSemana() {
  const s = B.sem;
  V.querySelectorAll('[data-feria]').forEach(e => { e.onchange = () => { const i = +e.dataset.feria; if (e.value !== '+') { s.dias[i] = e.value; return; } B.otra = i; repintar(); $('[data-otra]').focus(); }; });
  const o = $('[data-otra]'); if (o) { o.oninput = () => { s.dias[B.otra] = o.value.trim(); }; o.onchange = () => { delete B.otra; setTimeout(repintar, 150); }; }
  for (const k of ['abre', 'cierra', 'de', 'a']) { const e = $('#' + k); if (e) e.onchange = () => { s[k] = e.value; if (k === 'de' || k === 'a') repintar(); }; }
}
const mismoLugar = () => { const y = scrollY; pintar(); scrollTo(0, y); };
const repintar = () => { if (B?.sem) mismoLugar(); };
// El audio que suena hoy en el catálogo, y las formas de cambiarlo.
function cajaAudio(n) {
  const suena = n.voz || audioProducto(n), propio = n.voz || audioPropio(n);
  return `<section class="oye"><h2>Audio del catálogo</h2><p>${n.voz ? 'Audio nuevo. Se cambia cuando guardes.' : propio ? 'Este es el que suena hoy. Si cambió el precio, grábalo de nuevo.' : suena ? 'Hoy suena este, con la voz de la app.' : 'Todavía no tiene audio propio. Lo lee la voz del celular de cada cliente.'}</p>
    ${suena ? '<audio controls id="previa"></audio>' : ''}<button class="b hueco" data-grabar>${I.mic} ${propio ? 'Grabar de nuevo' : 'Grabar mi voz'}</button>
    <label class="b hueco">Elegir un audio del celular<input type="file" accept="audio/*" id="archivo" hidden></label>
    <details class="escribe" ${B.escribe ? 'open' : ''}><summary>Escribir lo que dice la voz de la app</summary><div><label class="c"><span>Lo que dice</span><textarea id="dice" maxlength="400">${esc(n.dice ?? (n.nombre ? guion(n) : ''))}</textarea></label>
      <label class="c"><span>Elige la voz</span><select id="cual">${VOCES.map(([k, t]) => `<option value="${k}" ${k === (B.cual ?? VOCES[0][0]) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <button class="b" data-decir>Crear este audio</button><div id="prog"></div><p class="nota">La primera vez baja la voz a este celular (97 MB). Hazlo con wifi.</p></div></details>
    ${propio ? '<button class="texto" data-quitar-audio>Quitar este audio</button>' : ''}</section>`;
}
function editarProducto(pid) {
  const p = datos.estado.productos.find(x => x.id === pid); if (!p) return;
  B = { es: true, nuevo: { ...p, ...cambios[pid] } }; ir('editar');
}
const vacio = () => ({ id: id(), cat: 'poleras', nombre: '', precio: 0, foto: '', desc: '', nuevo: true });
const textoTel = () => tel === 0 ? 'Todavía no hay celulares con avisos activados. Se activan en la app de clientes.' : tel === 1 ? '1 celular recibe tus avisos.' : tel > 1 ? `${tel} celulares reciben tus avisos.` : '';

/* ---------- lo que pasa después de pintar cada pantalla ---------- */
const A = {
  productos() { V.querySelectorAll('[data-mover]').forEach(m => { m.onchange = () => {
    if (m.value !== '+') return anotarCambio(m.dataset.mover, { cat: m.value });
    editarProducto(m.dataset.mover); B.nuevo.catNueva = ''; mismoLugar(); $('#catNueva').focus();
  }; }); },
  secciones() { V.querySelectorAll('[data-juntar]').forEach(e => { e.onchange = () => { e.closest('section').lastElementChild.innerHTML = e.value ? `<button class="b rojo todo" data-confirma-juntar="${esc(e.dataset.juntar)}" data-con="${esc(e.value)}">Pasar todo a ${esc(nombreSeccion(e.value))}</button>` : ''; }; }); },
  paso1: enlazar, paso2: previaNueva, paso3: previaNueva, paso4: previaNueva,
  inicio() { B = null; enlazar(); telefonos(llaves().publicar).then(l => { tel = l.length; const e = $('#tel'); if (e) e.textContent = textoTel(); }).catch(() => {}); },
  novedad() { const a = $('#previa'); if (a) a.src = URL.createObjectURL(B.audio); const m = $('details.mas'); if (m) m.ontoggle = () => { B.mas = m.open; }; $('#texto').oninput = e => { B.texto = e.target.value; B.tocado = true; if (B.voz !== 'app') B.otros.app = null; else if (B.audio) { B.audio = null; $('.oye')?.remove(); } }; const c = $('#cual'); if (c) c.onchange = () => { B.cual = +c.value; B.audio = null; pintar(); }; },
  editar() {
    const barra = () => { const e = $('.barra-guardar', V); if (!e || pag !== 'editar') return; e.classList.toggle('falta', cambiado()); $('b', e).textContent = textoEditar(); };
    V.firstElementChild.addEventListener('input', () => setTimeout(barra)); if ($('#agotado')) $('#agotado').onchange = e => { B.nuevo.agotado = e.target.checked || undefined; barra(); };
    enlazar(); const n = B.nuevo, a = $('#previa'), r = !n.voz && audioProducto(n);
    if (n.voz) a.src = URL.createObjectURL(n.voz); else if (a) media(r).then(u => { a.src = u; }).catch(() => aviso('No se pudo bajar el audio'));
    $('.escribe').ontoggle = e => { B.escribe = e.target.open; }; $('#dice').oninput = e => { n.dice = e.target.value; }; $('#cual').onchange = e => { B.cual = +e.target.value; };
    $('#archivo').onchange = async e => { const f = e.target.files[0]; if (!f) return; aviso('Leyendo el audio…'); try { n.voz = await deArchivo(f); mismoLugar(); aviso('Audio listo. Guarda para cambiarlo.'); } catch (x) { aviso(x.message, 5000); } };
  },
  calendario: enlazarSemana, cambio: enlazarSemana,
  cartel: dibujarCartel,
};
function enlazar() {
  V.querySelectorAll('[data-medio]').forEach(e => { e.onchange = () => { if (e.files[0]) recibirMedio(e.files[0]); }; });
  const n = B?.nuevo; if (!n || !$('#nombre')) return;
  $('#nombre').oninput = e => { n.nombre = e.target.value; }; $('#desc').oninput = e => { n.desc = e.target.value; }; 
  if ($('#cat')) $('#cat').onchange = e => { if (e.target.value !== '+') { n.cat = e.target.value; return; } n.catNueva = ''; mismoLugar(); $('#catNueva').focus(); };
  if ($('#catNueva')) {
    $('#catNueva').oninput = e => { n.catNueva = e.target.value; };
    $('#catNueva').onchange = () => { const x = n.catNueva?.trim() && parecida(n.catNueva); if (!x) return; n.cat = x.id; delete n.catNueva; setTimeout(() => { if (B?.nuevo === n && $('#catNueva')) mismoLugar(); aviso(`Ya tienes la sección ${x.nombre}. Lo puse ahí.`); }, 150); };
  }
  $('#precio').oninput = e => { n.precio = +e.target.value.replace(/\D/g, ''); }; $('#precio').onblur = e => { e.target.value = n.precio ? plata(n.precio) : ''; };
}
function previaNueva() { enlazar(); const a = $('#previa'); if (a && B.nuevo.voz) a.src = URL.createObjectURL(B.nuevo.voz); }
// Foto o video recién sacado. En "editar" reemplaza al que había; si no, empieza un producto nuevo.
let recibiendo = false;
async function recibirMedio(f) {
  if (recibiendo) return; recibiendo = true;
  const edita = pag === 'editar' && B?.nuevo, n = edita || vacio(), en = pag, caja = $('#carga');
  try {
    let clip = null, portada;
    if (f.type.startsWith('video/')) {
      caja.innerHTML = '<progress max="1" value="0"></progress><p class="nota">Preparando el video. No salgas de esta pantalla.</p>';
      ({ clip, portada } = await achicarVideo(f, v => { const e = $('progress', caja); if (e) e.value = v; }));
    } else try { portada = await achicarFoto(f); } catch { throw new Error('No pude leer esa foto. Prueba con otra.'); }
    if (pag !== en) return;
    n.blob = portada; n.foto = URL.createObjectURL(portada); n.clip = clip; delete n.video;
    if (edita) mismoLugar(); else { B = { alta: true, nuevo: n }; ir('paso2'); }
  } catch (e) { console.warn(e); caja.innerHTML = ''; aviso(e.message, 5000); } finally { recibiendo = false; }
}
function revisar(n) { if (!n.nombre.trim()) throw new Error('Ponle un nombre al producto'); if (!n.precio) throw new Error('Falta el precio'); if (n.catNueva !== undefined && !n.catNueva.trim()) throw new Error('Ponle nombre a la sección, o elige una que ya existe'); }
async function listoProducto(n, dice = () => {}) {
  const { blob, clip, voz, ...p } = n; delete p.catNueva; const sk = llaves().publicar;
  if (blob) p.foto = await subirMedia(sk, blob);
  if (voz) p.audio = await subirMedia(sk, voz);
  if (clip) p.video = await subirMedia(sk, clip, v => dice(`Subiendo el video ${Math.round(v * 100)}%`));
  p.nombre = p.nombre.trim(); return p;
}

/* ---------- escuchar desde la lista ---------- */
const parlante = new Audio();
const pintarParlantes = () => V?.querySelectorAll('[data-oir-prod]').forEach(b => { const va = !parlante.paused && parlante.dataset.id === b.dataset.oirProd; b.innerHTML = va ? I.pausa : I.parlante; b.setAttribute('aria-pressed', va); });
for (const e of ['play', 'pause', 'ended']) parlante.addEventListener(e, pintarParlantes);
async function oirProducto(b, pid) {
  if (parlante.dataset.id === pid && !parlante.paused) return parlante.pause();
  const r = audioProducto(datos.estado.productos.find(x => x.id === pid)); if (!r) return aviso('Este producto todavía no tiene audio. Toca Editar para grabarlo.');
  parlante.dataset.id = pid; try { parlante.src = await media(r); await parlante.play(); } catch { aviso('No se pudo reproducir el audio'); }
}

/* ---------- acciones ---------- */
let rec = null, dejarDictar = null;
async function terminarGrabacion() {
  const r = rec; rec = null; clearInterval(r.t);
  let a = null; try { a = await r.g.parar(); } catch (e) { aviso(e.message); }
  if (pag === 'novedad' && B) { B.audio = a; return pintar(); }
  if (['editar', 'paso2'].includes(pag) && B?.nuevo) { if (a) B.nuevo.voz = a; return mismoLugar(); }
}
document.addEventListener('click', async ev => {
  let b = ev.target.closest('.panel button'); if (!b || !V?.contains(b)) return; const d = b.dataset;
  if (d.ir === 'faltar') { B = nueva('sin'); B.falto = []; const h = proximos(8).find(f => feriaPlaneada(f) && !falta(f)); if (h) B.falto.push(h); B.texto = textoFalta(); return ir('novedad'); }
  if (d.ir) { if (rec) await terminarGrabacion(); return ir(d.ir); }
  if (d.falto) { B.falto = B.falto.includes(d.falto) ? B.falto.filter(x => x !== d.falto) : [...B.falto, d.falto].sort(); if (!B.tocado) { B.texto = textoFalta(); if (B.voz === 'app') B.audio = null; } return mismoLugar(); }
  if (d.siVoy) return ocupado(b, 'Guardando…', async () => { const e = copia(); e.faltas = (e.faltas || []).filter(x => x !== d.siVoy); await guardar(e); aviso('Listo, ese día sí vas'); mismoLugar(); });
  if (d.quitarNov) { if (!d.seguro) { d.seguro = 1; b.textContent = 'Toca otra vez'; return; } return ocupado(b, 'Quitando…', async () => { const e = copia(), n = e.novedades.find(x => x.id === d.quitarNov); e.novedades = e.novedades.filter(x => x !== n); const p = e.productos.find(x => x.id === n?.producto); if (p && !e.novedades.some(x => x.producto === p.id)) delete p.nuevo; await guardar(e); aviso('Aviso quitado y guardado'); mismoLugar(); }); }
  if (d.agotar) return anotarCambio(d.agotar, { agotado: !({ ...datos.estado.productos.find(x => x.id === d.agotar), ...cambios[d.agotar] }).agotado });
  if ('deshacer' in d) { cambios = {}; mismoLugar(); return aviso('Quedó como estaba'); }
  if ('guardarLista' in d) return ocupado(b, 'Guardando…', async () => {
    const van = cambios, e = copia();
    for (const p of e.productos) { Object.assign(p, van[p.id]); if (!p.agotado) delete p.agotado; }
    await guardar(e); cambios = {}; hecho = subido(); mismoLugar();
  });
  if (d.avisar) { B = nueva('mia'); B.producto = d.avisar; return ir('novedad'); }
  if ('catLista' in d) { delete B.nuevo.catNueva; return mismoLugar(); }
  if (d.renombrar || d.confirmaJuntar) return ocupado(b, 'Guardando…', async () => {
    const e = copia(), de = d.renombrar || d.confirmaJuntar; let con = d.con;
    if (d.renombrar) {
      const n = limpiar($('#s-' + de).value); if (!n) throw new Error('Ponle un nombre a la sección');
      const igual = parecida(n, e, de); if (igual) con = igual.id; else e.secciones.find(x => x.id === de).nombre = n;
    }
    const nom = con && nombreSeccion(con); if (con) juntar(de, con, e); await guardar(e); aviso(con ? `Quedó todo junto en ${nom}` : 'Nombre guardado y subido'); pintar();
  });
  if ('atras' in d) return history.back();
  if ('a4' in d) { try { revisar(B.nuevo); } catch (e) { return aviso(e.message); } return ir('paso4'); }
  if ('decirSolo' in d) return ocupado(b, 'Creando…', async () => { const x = B; x.nuevo.voz = await decir(guion(x.nuevo), VOCES[0][0]); if (B === x && pag === 'paso4') mismoLugar(); });
  if ('publicarAlta' in d) return ocupado(b, 'Publicando…', async () => {
    const x = B, p = await listoProducto(x.nuevo, t => { if (b.isConnected) b.textContent = t; }), e = copia(); if (x.nuevo.catNueva) p.cat = asegurar(x.nuevo.catNueva, e); e.productos.unshift(p);
    if (d.publicarAlta) return lanzar(e, p, p.audio ? '' : `Llegó a mi puesto: ${p.nombre}, a ${plata(p.precio)}.${p.desc ? ' ' + p.desc : ''}`, p.audio || null);
    await guardar(e); B = { res: { callado: true } }; ir('enviado');
  });
  if ('sugerir' in d) {
    const p = datos.estado.productos.find(x => x.id === B.producto);
    const f = proximaFeria(), q = f && cuando(f.fecha); B.texto = `¡Hola! Aquí Don Nano. Llegó ${p.nombre.replace(/^./, c => c.toLowerCase())}, a ${plata(p.precio)}. ${f ? `Nos vemos ${q === 'hoy' || q === 'mañana' ? q : 'el ' + q} en la feria de ${f.feria}.` : 'Te espero en la feria.'}`; B.audio = B.voz === 'app' ? null : B.audio; return pintar();
  }
  if ('dictar' in d) {
    if (dejarDictar) return dejarDictar();
    const antes = B.texto ? B.texto.trim() + ' ' : ''; b.innerHTML = I.parar + ' Te escucho…';
    dejarDictar = dictar(t => { B.texto = antes + t; B.tocado = true; const x = $('#texto'); if (x) x.value = B.texto; }, err => { dejarDictar = null; if (err && err !== 'no-speech' && err !== 'aborted') aviso(err === 'not-allowed' ? 'Falta permiso para usar el micrófono' : 'No se pudo dictar. Escríbelo.'); if (pag === 'novedad') { if (B.voz === 'app') B.audio = null; pintar(); } }); return;
  }
  if (d.voz) { if (rec) await terminarGrabacion(); if (B.voz !== d.voz) { B.otros[B.voz] = B.audio; B.voz = d.voz; B.audio = B.otros[d.voz] || null; } pintar(); return scrollTo(0, 0); }
  if ('grabar' in d) {
    if (rec) return terminarGrabacion();
    let g; try { g = await grabar(); } catch { return aviso('Falta permiso para usar el micrófono'); }
    if (pag === 'novedad' && B.audio) { B.audio = null; pintar(); scrollTo(0, 0); b = $('[data-grabar]'); }
    const ini = Date.now(); b.classList.add('grabando'); b.innerHTML = b.matches('.graba') ? `<span class="bola">${I.parar}</span><b id="gt"></b><small>Toca cuando termines</small>` : `${I.parar}<span id="gt"></span>`;
    const tic = () => { const s = Math.floor((Date.now() - ini) / 1000), e = $('#gt'); if (e) e.textContent = `Te escucho… ${s} s`; if (s >= MAX_SEG && rec) terminarGrabacion(); };
    rec = { g, t: setInterval(tic, 300) }; tic(); return;
  }
  if ('decir' in d) return ocupado(b, 'Creando…', async () => { const x = B; x.nuevo.voz = await decir($('#dice').value, x.cual ?? VOCES[0][0]); if (B === x && pag === 'editar') { mismoLugar(); aviso('Audio listo. Guarda para cambiarlo.'); } });
  if ('quitarAudio' in d) { if (B.nuevo.voz) delete B.nuevo.voz; else B.nuevo.audio = ''; return mismoLugar(); }
  if ('oirProd' in d) return oirProducto(b, d.oirProd);
  if ('crear' in d) return ocupado(b, 'Creando…', crearVoz);
  if ('publicar' in d) return ocupado(b, 'Publicando…', () => publicar(b));
  if (d.cambio !== undefined) { const i = +d.cambio || 0; B = { i, sem: i ? structuredClone(semanas()[i]) : { ...structuredClone(semanas()[0]), de: hoy(), a: '' } }; return ir('cambio'); }
  if ('guardarSem' in d) return ocupado(b, 'Guardando…', async () => {
    const x = B.sem, cambio = pag === 'cambio';
    if (x.abre >= x.cierra) throw new Error('La hora de irte tiene que ser después de la de llegada');
    if (cambio && !x.de) throw new Error('Pon desde qué fecha');
    if (cambio && x.a && x.a < x.de) throw new Error('La fecha final tiene que ser después de la primera');
    const e = copia(); if (cambio) { if (B.i) e.semanas[B.i] = x; else e.semanas.push(x); } else e.semanas[0] = x;
    // Los cambios cortos mandan sobre los que quedan para siempre.
    e.semanas = [e.semanas[0], ...e.semanas.slice(1).sort((p, q) => !!p.a - !!q.a || p.de.localeCompare(q.de))];
    await guardar(e); B = null; aviso(cambio ? 'Cambio guardado y subido' : 'Semana guardada y subida'); ir('inicio');
  });
  if ('quitarSem' in d) return ocupado(b, 'Quitando…', async () => { const e = copia(); e.semanas.splice(B.i, 1); await guardar(e); B = null; aviso('Cambio quitado'); ir('inicio'); });
  if (d.editar !== undefined) return editarProducto(d.editar);
  if ('guardarProd' in d) return ocupado(b, 'Guardando…', async () => {
    if (rec) await terminarGrabacion();
    revisar(B.nuevo); const voz = B.nuevo.voz; const p = await listoProducto(B.nuevo, t => { if (b.isConnected) b.textContent = t; }), e = copia(), i = e.productos.findIndex(x => x.id === p.id); if (B.nuevo.catNueva) p.cat = asegurar(B.nuevo.catNueva, e);
    if (i < 0) e.productos.unshift(p); else e.productos[i] = p;
    delete cambios[p.id];
    if (d.guardarProd === 'audio' && voz) { b.textContent = 'Avisando…'; return lanzar(e, e.productos.find(x => x.id === p.id), '', p.audio); }
    if (d.guardarProd === 'sin') { b.textContent = 'Avisando…'; return lanzar(e, e.productos.find(x => x.id === p.id), `Llegó a mi puesto: ${p.nombre}, a ${plata(p.precio)}.${p.desc ? ' ' + p.desc : ''}`, null); }
    await guardar(e);
    if (d.guardarProd === 'audio') { B = nueva('mia'); B.producto = p.id; return ir('novedad'); }
    B = null; hecho = subido(); ir('productos');
  });
  if ('borrar' in d) { if (!d.seguro) { d.seguro = 1; b.textContent = 'Toca otra vez para quitarlo'; return; } return ocupado(b, 'Quitando…', async () => { const e = copia(); e.productos = e.productos.filter(x => x.id !== B.nuevo.id); e.novedades = e.novedades.filter(x => x.producto !== B.nuevo.id); await guardar(e); aviso('Quitado del catálogo y guardado'); ir('productos'); }); }
  if ('guardarDatos' in d) return ocupado(b, 'Guardando…', async () => {
    const w = $('#whatsapp').value.trim(), n = w.replace(/\D/g, ''); if (w && n.length < 8) throw new Error('Revisa el número de WhatsApp');
    const e = copia(); e.puesto = { lugar: $('#lugar').value.trim(), whatsapp: !n ? '-' : '+' + (n.length === 9 ? '56' + n : n.length === 8 ? '569' + n : n), nota: $('#nota').value.trim() }; await guardar(e); aviso('Datos guardados y subidos'); ir('inicio');
  });
  if ('bajar' in d) { const a = document.createElement('a'); a.href = $('#cartel').toDataURL('image/png'); a.download = 'cartel-don-nano.png'; a.click(); return; }
  if ('salir' in d) { if (!d.seguro) { d.seguro = 1; b.textContent = 'Toca otra vez. Para volver necesitas el enlace privado'; return; } localStorage.removeItem('dn-clave'); location.reload(); }
});
async function decir(texto, voz) {
  if (!texto.trim()) throw new Error('Primero escribe o dicta el mensaje');
  const caja = $('#prog'); caja.innerHTML = '<progress max="1" value="0"></progress><p class="nota"></p>';
  const T = { bajando: 'Bajando la voz', preparando: 'Preparando la voz', hablando: 'Creando el audio' };
  return sintetizar(texto, voz, (e, v) => { $('progress', caja).value = v; $('p', caja).textContent = `${T[e]}${e === 'preparando' ? '…' : ` ${Math.round(v * 100)}%`}`; }).finally(() => { caja.innerHTML = ''; });
}
async function crearVoz() {
  const b = B; b.audio = await decir(b.texto, b.cual);
  if (pag === 'novedad' && B === b) pintar();
}
const lista = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ', ni el ' + l.at(-1);
const tituloFalta = () => `No voy el ${lista(B.falto.map(f => `${DIAS[diaSemana(f)].toLowerCase()} ${+f.slice(8)}`))}`;
function textoFalta() {
  if (!B.falto.length) return '';
  const v = Array.from(proximos(30)).find(f => f > B.falto.at(-1) && !falta(f) && feriaPlaneada(f)), x = v && feriaPlaneada(v);
  return `Hola, soy Don Nano. No voy a ir a la feria el ${lista(B.falto.map(f => `${fechaLarga(f)}, en ${feriaPlaneada(f).feria}`))}.${x ? ` Nos vemos el ${fechaLarga(v)} en ${x.feria}.` : ''}`;
}
async function publicar(b) {
  if (B.falto && !B.falto.length) throw new Error('Marca qué días no vas');
  if (B.voz === 'app' && !B.texto.trim()) throw new Error('Escribe o dicta el mensaje');
  if (rec) await terminarGrabacion();
  if (!B.audio && B.voz !== 'sin') { if (B.voz === 'mia') throw new Error('Falta grabar tu voz. Si no quieres audio, toca “Sin audio”'); await crearVoz(); b = $('[data-publicar]'); if (b) { b.disabled = true; b.textContent = 'Publicando…'; } }
  const e = copia(), p = e.productos.find(x => x.id === B.producto);
  if (B.falto) e.faltas = [...new Set([...(e.faltas || []), ...B.falto])];
  await lanzar(e, p, B.texto.trim(), B.voz === 'sin' ? null : B.audio, B.falto && tituloFalta());
}
// Publica la novedad (con o sin audio) y manda el aviso a los celulares.
async function lanzar(e, p, texto, audio, titulo = '') {
  const L = llaves();
  if (p) { p.nuevo = true; delete p.agotado; }
  const ref = !audio ? '' : typeof audio === 'string' ? audio : await subirMedia(L.publicar, audio);
  if (p && ref) p.audio = ref; // queda también en el parlante del catálogo
  const n = { id: id(), producto: p?.id || '', titulo: titulo || p?.nombre || 'Mensaje de Don Nano', texto, audio: ref, ts: Date.now() };
  e.novedades.unshift(n); await guardar(e);
  const res = await avisarATodos(L, { id: n.id, titulo: p ? `${p.nombre}, ${plata(p.precio)}` : n.titulo, texto: n.texto.slice(0, 220) || (audio ? 'Toca para escuchar a Don Nano.' : 'Toca para verlo.'), audio: !!audio, foto: !p || p.foto?.startsWith('m:') ? '' : p.foto }).catch(x => ({ error: x.message }));
  B = { res }; ir('enviado');
}

/* ---------- cartel ---------- */
export async function dibujarCartel() {
  const c = $('#cartel'), x = c.getContext('2d'), W = c.width, { default: qr } = await import('../vendor/qr.js');
  await Promise.all([document.fonts.load('60px Bowlby'), document.fonts.load('700 40px Hanken')]);
  const im = new Image(); im.src = MARCA; await im.decode();
  x.fillStyle = '#141211'; x.fillRect(0, 0, W, c.height); x.fillStyle = '#e2a948'; x.fillRect(0, 640, W, c.height - 640);
  x.globalCompositeOperation = 'lighten'; x.drawImage(im, W / 2 - 235, 20, 470, 470); x.globalCompositeOperation = 'source-over';
  x.textAlign = 'center'; x.fillStyle = '#e2a948'; x.font = '124px Bowlby'; x.fillText('Don Nano', W / 2, 600);
  x.fillStyle = '#141211'; x.font = '66px Bowlby'; x.fillText('Escucha las novedades', W / 2, 752); x.fillText('antes de venir', W / 2, 830);
  const q = qr(0, 'M'); q.addData(URL_APP); q.make(); const n = q.getModuleCount(), t = Math.floor(620 / n), l = t * n, ox = (W - l) / 2, oy = 925;
  x.fillStyle = '#fff'; x.beginPath(); x.roundRect(ox - 46, oy - 46, l + 92, l + 92, 34); x.fill(); x.fillStyle = '#141211';
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (q.isDark(i, j)) x.fillRect(ox + j * t, oy + i * t, t, t);
  x.font = '750 42px Hanken'; x.fillText('Apunta la cámara de tu celular al código', W / 2, 1662);
}
