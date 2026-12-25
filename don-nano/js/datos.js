// Estado de la app: parte de semilla.json y se actualiza en vivo con lo que publica Don Nano.
import { DUENO, SERVIDORES, RAIZ } from './config.js';
import { finalizeEvent, verifyEvent } from '../vendor/nostr.js';
import { a64, de64, hoy, id, espera } from './util.js';
import { SEMANAS_INICIALES } from './semana.js';

const TIPO = 30078, ESTADO = 'donnano/estado', TROZO = 44000;
export const datos = { estado: null, deNube: false };
const oyentes = new Set();
export const alCambiar = f => oyentes.add(f);

/* ---------- conexión ---------- */
const con = new Map();
function conectar(url) {
  let c = con.get(url);
  if (c) return c;
  c = { url, ws: null, subs: new Map(), oks: new Map(), listo: null, fallas: 0 };
  con.set(url, c);
  const abrir = () => {
    if (con.get(url) !== c) return; // la reemplazó una conexión nueva
    c.listo = new Promise(res => {
      let ws; try { ws = new WebSocket(url); } catch { return res(false); }
      c.ws = ws;
      const t = setTimeout(() => { res(false); try { ws.close(); } catch {} }, 9000);
      ws.onopen = () => { clearTimeout(t); c.fallas = 0; res(true); for (const [k, s] of c.subs) ws.send(JSON.stringify(['REQ', k, ...s.filtros])); };
      ws.onmessage = m => {
        let d; try { d = JSON.parse(m.data); } catch { return; }
        if (d[0] === 'EVENT') c.subs.get(d[1])?.ev(d[2]);
        else if (d[0] === 'EOSE') c.subs.get(d[1])?.fin(url);
        else if (d[0] === 'CLOSED') { c.subs.get(d[1])?.fin(url); }
        else if (d[0] === 'OK') { c.oks.get(d[1])?.(d[2], d[3]); }
      };
      ws.onclose = () => {
        clearTimeout(t); res(false);
        for (const s of c.subs.values()) s.fin(url);
        c.fallas++;
        setTimeout(() => { if (document.visibilityState === 'visible' || c.subs.size) abrir(); }, Math.min(60000, 2000 * 2 ** c.fallas));
      };
    });
  };
  abrir();
  return c;
}
// Al volver a la app se conecta de nuevo: tras un rato en segundo plano, Android deja conexiones que parecen vivas y no reciben nada.
let oculta = 0;
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') { oculta = Date.now(); return; }
  const rato = Date.now() - oculta > 30000;
  for (const [u, c] of [...con]) if (c.ws && (c.ws.readyState > 1 || (rato && !c.oks.size))) { const s = c.subs; con.delete(u); c.subs = new Map(); try { c.ws.close(); } catch {} const n = conectar(u); for (const [k, v] of s) n.subs.set(k, v); }
});

// Escucha un filtro en todos los servidores. Devuelve cómo dejar de escuchar.
function escuchar(filtros, ev, fin = () => {}) {
  const k = id();
  for (const u of SERVIDORES) {
    const c = conectar(u);
    c.subs.set(k, { filtros, ev, fin });
    if (c.ws?.readyState === 1) c.ws.send(JSON.stringify(['REQ', k, ...filtros]));
  }
  return () => { for (const c of con.values()) if (c.subs.delete(k) && c.ws?.readyState === 1) c.ws.send(JSON.stringify(['CLOSE', k])); };
}

export async function consultar(filtros, ms = 7000) {
  const v = new Map(), fines = new Set();
  await new Promise(res => {
    const t = setTimeout(fin, ms); let salir;
    function fin() { clearTimeout(t); salir?.(); res(); }
    salir = escuchar(filtros, e => v.set(e.id, e), u => { fines.add(u); if (fines.size >= SERVIDORES.length) fin(); });
  });
  return [...v.values()].filter(verifyEvent);
}

export async function publicar(ev) {
  const una = async u => {
    const c = conectar(u);
    if (!await c.listo || c.ws.readyState !== 1) return false;
    return new Promise(res => {
      const t = setTimeout(() => { c.oks.delete(ev.id); res(false); }, 12000);
      c.oks.set(ev.id, (ok, msg) => { clearTimeout(t); c.oks.delete(ev.id); res(ok || /duplicate|replaced|newer/i.test(msg || '')); });
      c.ws.send(JSON.stringify(['EVENT', ev]));
    });
  };
  const r = await Promise.all(SERVIDORES.map(una));
  return r.filter(Boolean).length;
}
export const firmar = (sk, d, content, tags = []) =>
  finalizeEvent({ kind: TIPO, created_at: Math.floor(Date.now() / 1000), tags: [['d', d], ...tags], content }, sk);
export const CAJA = TIPO;

/* ---------- estado ---------- */
const guardado = () => { try { return JSON.parse(localStorage.getItem('dn-estado')); } catch { return null; } };
let ultimo = 0;

function poner(estado, nube) {
  estado.semanas ||= structuredClone(SEMANAS_INICIALES);
  datos.estado = estado; datos.deNube = nube; for (const f of oyentes) f(); }

// Se cumple cuando algún servidor ya mandó lo último, o con false si no hay conexión.
let avisaConectado;
export const conectado = new Promise(r => { avisaConectado = r; });

export async function iniciar() {
  setTimeout(avisaConectado, 12000, false);
  const g = guardado();
  if (g) { ultimo = g.t; poner(g.estado, true); }
  else {
    const s = await (await fetch(RAIZ + 'semilla.json')).json();
    if (!datos.estado) poner(s, false);
  }
  escuchar([{ kinds: [TIPO], authors: [DUENO], '#d': [ESTADO] }], e => {
    if (e.pubkey !== DUENO || e.created_at <= ultimo || !verifyEvent(e)) return;
    let estado; try { estado = JSON.parse(e.content); } catch { return; }
    ultimo = e.created_at;
    localStorage.setItem('dn-estado', JSON.stringify({ t: ultimo, estado }));
    poner(estado, true);
  }, u => { if (con.get(u)?.ws?.readyState === 1) avisaConectado(true); });
}

export async function guardarEstado(sk, estado) {
  const resto = { ...estado }; delete resto.dias; // "dias" era el calendario antiguo
  const limpio = { ...resto, faltas: (estado.faltas || []).filter(f => f >= hoy()), secciones: (estado.secciones || []).filter(s => estado.productos.some(p => p.cat === s.id)), novedades: estado.novedades.slice(0, 25), semanas: estado.semanas.filter((s, i) => !i || !s.a || s.a >= hoy()) };
  const ev = finalizeEvent({ kind: TIPO, created_at: Math.max(Math.floor(Date.now() / 1000), ultimo + 1), tags: [['d', ESTADO]], content: JSON.stringify(limpio) }, sk);
  if (ev.content.length > 60000) throw new Error('El catálogo quedó demasiado grande. Borra productos antiguos.');
  const n = await publicar(ev);
  if (!n) throw new Error('No se pudo guardar. Revisa tu conexión e intenta de nuevo.');
  if (ev.created_at > ultimo) { ultimo = ev.created_at; localStorage.setItem('dn-estado', JSON.stringify({ t: ultimo, estado: limpio })); poner(limpio, true); }
  return n;
}

/* ---------- fotos y audios ---------- */
// Una referencia es una ruta normal ('img/x.webp') o 'm:<id>:<trozos>:<tipo>' si la subió Don Nano.
const urls = new Map();
export async function subirMedia(sk, blob, progreso = () => {}) {
  const b = a64(await blob.arrayBuffer()), mid = id(), n = Math.ceil(b.length / TROZO), ref = `m:${mid}:${n}:${blob.type.split(';')[0]}`;
  let sig = 0, hechos = 0;
  const fila = async () => {
    while (sig < n) {
      const i = sig++, ev = firmar(sk, `donnano/m/${mid}/${i}`, b.slice(i * TROZO, (i + 1) * TROZO));
      let ok = 0; for (let k = 0; k < 3 && !ok; k++) { if (k) await espera(1500 * k); ok = await publicar(ev); }
      if (!ok) throw new Error('Se cortó la subida. Revisa tu conexión e intenta de nuevo.');
      progreso(++hechos / n); await espera(150);
    }
  };
  await Promise.all([fila(), fila()]);
  await (await caches.open('dn-media')).put(rutaMedia(mid), new Response(blob));
  urls.set(ref, Promise.resolve(URL.createObjectURL(blob)));
  return ref;
}
const rutaMedia = mid => RAIZ + 'media/' + mid;

export function media(ref) {
  if (!ref) return Promise.resolve('');
  if (!ref.startsWith('m:')) return Promise.resolve(ref.startsWith('blob:') ? ref : RAIZ + ref);
  if (!urls.has(ref)) { const p = bajar(ref); urls.set(ref, p); p.catch(() => urls.delete(ref)); }
  return urls.get(ref);
}
async function bajar(ref) {
  const [, mid, n, tipo] = ref.split(':'), cache = await caches.open('dn-media');
  const r = await cache.match(rutaMedia(mid));
  if (r) return URL.createObjectURL(await r.blob());
  const partes = new Array(+n);
  await new Promise((res, rej) => {
    const t = setTimeout(() => { salir(); rej(new Error('No se pudo bajar')); }, 25000 + n * 1000);
    const salir = escuchar([{ kinds: [TIPO], authors: [DUENO], '#d': partes.fill(null).map((_, i) => `donnano/m/${mid}/${i}`) }], e => {
      const i = +e.tags.find(x => x[0] === 'd')?.[1].split('/').pop();
      if (!(i < partes.length) || partes[i] || e.pubkey !== DUENO || !verifyEvent(e)) return;
      partes[i] = e.content;
      if (partes.every(Boolean)) { clearTimeout(t); queueMicrotask(() => salir()); res(); }
    });
  });
  const blob = new Blob([de64(partes.join(''))], { type: tipo });
  await cache.put(rutaMedia(mid), new Response(blob));
  return URL.createObjectURL(blob);
}
