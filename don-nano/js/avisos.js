// Notificaciones: cada teléfono deja su dirección cifrada y solo Don Nano puede leerla y escribirle.
import { DUENO, VAPID, CARTERO, URL_APP } from './config.js';
import { nip44, generateSecretKey, verifyEvent, getPublicKey } from '../vendor/nostr.js';
import { consultar, publicar, firmar, CAJA } from './datos.js';
import { url64, de64, a64 } from './util.js';

const ETIQ = 'donnano-telefono';
export const hayAvisos = () => 'PushManager' in window && 'Notification' in window && 'serviceWorker' in navigator;
const suscripcion = async () => (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
// Activos de verdad: hay permiso, el teléfono está suscrito y su dirección quedó anotada para Don Nano.
export const avisosActivos = async () => {
  if (!hayAvisos() || Notification.permission !== 'granted') return false;
  const s = await suscripcion(); return !!s && localStorage.getItem('dn-anotado') === s.endpoint;
};
function miLlave() {
  let k = localStorage.getItem('dn-tel');
  if (!k) { k = url64(generateSecretKey()); localStorage.setItem('dn-tel', k); }
  return de64(k);
}
async function dejarDireccion(contenido) {
  const sk = miLlave();
  const c = nip44.encrypt(JSON.stringify(contenido), nip44.getConversationKey(sk, DUENO));
  return publicar(firmar(sk, ETIQ, c, [['t', ETIQ]]));
}
const conLimite = (p, ms, txt) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error(txt)), ms))]);
export async function activarAvisos() {
  if (Notification.permission !== 'granted' && await Notification.requestPermission() !== 'granted') return 'bloqueado';
  const r = await conLimite(navigator.serviceWorker.ready, 15000, 'La app no terminó de cargar. Ciérrala, ábrela de nuevo e intenta otra vez.');
  let s = await r.pushManager.getSubscription();
  if (s && url64(s.options.applicationServerKey || new ArrayBuffer(0)) !== VAPID) { await s.unsubscribe(); s = null; }
  if (!s) try { s = await conLimite(r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: de64(VAPID) }), 25000, 'El servicio de avisos de Google no respondió. Revisa tu conexión.'); }
  catch (e) { throw new Error(e.name === 'AbortError' ? 'El servicio de avisos de Google rechazó este teléfono. Actualiza Chrome e intenta de nuevo.' : e.message); }
  const j = s.toJSON();
  let n = 0; for (let i = 0; i < 3 && !n; i++) n = await dejarDireccion({ e: j.endpoint, k: j.keys });
  if (!n) throw new Error('No pudimos anotar este teléfono. Revisa tu conexión.');
  localStorage.setItem('dn-anotado', j.endpoint); localStorage.setItem('dn-avisos', Date.now());
  return 'ok';
}
export async function apagarAvisos() {
  localStorage.removeItem('dn-anotado'); localStorage.removeItem('dn-avisos'); localStorage.setItem('dn-apagado', 1);
  await (await suscripcion())?.unsubscribe(); await dejarDireccion({});
}
// Al abrir la app: si ya hay permiso pero falta algo, lo completa solo. Una vez al día vuelve a anotar el teléfono.
export async function repararAvisos() {
  if (!hayAvisos() || Notification.permission !== 'granted' || localStorage.getItem('dn-apagado')) return false;
  if (!await avisosActivos() || Date.now() - (+localStorage.getItem('dn-avisos') || 0) > 864e5) await activarAvisos();
  return avisosActivos();
}
// Aviso en la barra hecho por el mismo teléfono: sirve de prueba y de respaldo cuando la app está abierta.
export async function avisoLocal(titulo, texto, tag, novedad = '') {
  if (!hayAvisos() || Notification.permission !== 'granted') return;
  const r = await navigator.serviceWorker.ready; if ((await r.getNotifications({ tag })).length) return;
  await r.showNotification(titulo, { body: texto, icon: 'icons/icon-192.png', badge: 'icons/badge.png', tag, silent: false, vibrate: [120, 60, 120, 60, 240], lang: 'es-CL', data: { id: novedad } });
}

/* ---------- lado de Don Nano ---------- */
export async function telefonos(sk) {
  const evs = (await consultar([{ kinds: [CAJA], '#t': [ETIQ], limit: 500 }])).filter(verifyEvent);
  const porAutor = new Map();
  for (const e of evs) if ((porAutor.get(e.pubkey)?.created_at || 0) < e.created_at) porAutor.set(e.pubkey, e);
  const lista = new Map();
  for (const e of porAutor.values()) try {
    const d = JSON.parse(nip44.decrypt(e.content, nip44.getConversationKey(sk, e.pubkey)));
    if (d.e && d.k?.auth && d.k?.p256dh) lista.set(d.e, d);
  } catch { /* no es para nosotros */ }
  return [...lista.values()];
}

const te = new TextEncoder();
const junta = (...p) => { const r = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { r.set(x, i); i += x.length; } return r; };
const hkdf = async (sal, ikm, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));

// Cifrado estándar de Web Push (RFC 8291, aes128gcm).
export async function cifrar(texto, { p256dh, auth }) {
  const ua = de64(p256dh), par = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const as = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
  const secreto = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, par.privateKey, 256));
  const ikm = await hkdf(de64(auth), secreto, junta(te.encode('WebPush: info\0'), ua, as), 32);
  const sal = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(sal, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(sal, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']), junta(te.encode(texto), new Uint8Array([2]))));
  return junta(sal, new Uint8Array([0, 0, 16, 0, as.length]), as, c);
}
export async function credencial(origen, dVapid) {
  const pub = de64(VAPID);
  const k = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: url64(pub.slice(1, 33)), y: url64(pub.slice(33)), d: url64(dVapid) }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const p = [{ typ: 'JWT', alg: 'ES256' }, { aud: origen, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: URL_APP }].map(o => url64(te.encode(JSON.stringify(o)))).join('.');
  const f = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, te.encode(p));
  return `vapid t=${p}.${url64(f)}, k=${VAPID}`;
}
export async function avisarATodos(llaves, mensaje) {
  const lista = await telefonos(llaves.publicar), cred = {}, texto = JSON.stringify(mensaje);
  const envios = [];
  for (const t of lista) try {
    const o = new URL(t.e).origin; cred[o] ||= await credencial(o, llaves.avisos);
    envios.push({ destino: t.e, credencial: cred[o], cuerpo: a64(await cifrar(texto, t.k)) });
  } catch { /* dirección dañada */ }
  let ok = 0, fallas = 0;
  for (let i = 0; i < envios.length; i += 50) {
    const r = await fetch(CARTERO, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ envios: envios.slice(i, i + 50) }) });
    if (!r.ok) throw new Error('El servicio de avisos no respondió (' + r.status + ')');
    for (const s of (await r.json()).estados) s >= 200 && s < 300 ? ok++ : fallas++;
  }
  return { ok, fallas, total: lista.length };
}
export const mismaLlave = sk => getPublicKey(sk) === DUENO;
