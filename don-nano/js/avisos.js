// Notificaciones: cada teléfono deja su dirección cifrada y solo Don Nano puede leerla y escribirle.
import { DUENO, VAPID, CARTERO, URL_APP } from './config.js';
import { nip44, generateSecretKey, verifyEvent, getPublicKey } from '../vendor/nostr.js';
import { consultar, publicar, firmar, CAJA } from './datos.js';
import { url64, de64, a64 } from './util.js';

const ETIQ = 'donnano-telefono';
export const hayAvisos = () => 'PushManager' in window && 'Notification' in window && 'serviceWorker' in navigator;
export const avisosActivos = async () => {
  if (!hayAvisos() || Notification.permission !== 'granted') return false;
  const r = await navigator.serviceWorker.getRegistration(); return !!(await r?.pushManager.getSubscription());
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
export async function activarAvisos() {
  if (await Notification.requestPermission() !== 'granted') return 'bloqueado';
  const r = await navigator.serviceWorker.ready;
  let s = await r.pushManager.getSubscription();
  if (s && url64(s.options.applicationServerKey || new ArrayBuffer(0)) !== VAPID) { await s.unsubscribe(); s = null; }
  s ||= await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: de64(VAPID) });
  const j = s.toJSON();
  if (!await dejarDireccion({ e: j.endpoint, k: j.keys })) throw new Error('sin conexión');
  localStorage.setItem('dn-avisos', Date.now());
  return 'ok';
}
export async function apagarAvisos() {
  const r = await navigator.serviceWorker.getRegistration(), s = await r?.pushManager.getSubscription();
  await s?.unsubscribe(); await dejarDireccion({}); localStorage.removeItem('dn-avisos');
}
// Renueva la dirección una vez por semana por si el navegador la cambió.
export async function renovar() {
  if (await avisosActivos() && Date.now() - (+localStorage.getItem('dn-avisos') || 0) > 7 * 864e5) await activarAvisos();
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
