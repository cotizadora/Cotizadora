// Audio de las novedades: grabar la voz, generarla y dejar todo en MP3 liviano que suena en cualquier teléfono.
import { paraVoz } from './util.js';
export const VOCES = [[7, 'Voz de Nano'], [9, 'Voz ronca'], [0, 'Voz de mujer']];
export const MAX_SEG = 60;
let trabajador;
export function sintetizar(texto, voz, progreso) {
  trabajador ||= new Worker(new URL('./voz-trabajador.js', import.meta.url), { type: 'module' });
  return new Promise((res, rej) => {
    const falla = m => { trabajador?.terminate(); trabajador = null; rej(new Error(m)); };
    trabajador.onmessage = async ({ data: d }) => {
      if (d.etapa === 'listo') { try { res(await aMp3(d.audio, d.hz)); } catch (e) { rej(e); } }
      else if (d.etapa === 'error') falla(d.msg);
      else progreso(d.etapa, d.v);
    };
    trabajador.onerror = e => falla(e.message || 'Este teléfono no pudo crear la voz');
    trabajador.postMessage({ texto: paraVoz(texto), voz });
  });
}
async function aMp3(m, hz) {
  const HZ = 24000, of = new OfflineAudioContext(1, Math.ceil(m.length / hz * HZ), HZ), b = of.createBuffer(1, m.length, hz);
  b.copyToChannel(m, 0); const s = of.createBufferSource(); s.buffer = b; s.connect(of.destination); s.start();
  const x = (await of.startRendering()).getChannelData(0);
  // Recorta silencios de los extremos y empareja el volumen.
  let max = 0; for (const v of x) max = Math.max(max, Math.abs(v)); if (max < .004) throw new Error('No se escuchó nada en la grabación');
  const u = max * .03; let i = 0, f = x.length - 1; while (Math.abs(x[i]) < u) i++; while (Math.abs(x[f]) < u) f--;
  i = Math.max(0, i - 2400); f = Math.min(x.length, f + 4800);
  const g = Math.min(8, .92 / max), pcm = Int16Array.from(x.subarray(i, f), v => Math.max(-1, Math.min(1, v * g)) * 32767);
  const { Mp3Encoder } = await import('../vendor/lame.js'), e = new Mp3Encoder(1, HZ, 48), p = [];
  for (let k = 0; k < pcm.length; k += 1152) { const r = e.encodeBuffer(pcm.subarray(k, k + 1152)); if (r.length) p.push(new Uint8Array(r)); }
  const r = e.flush(); if (r.length) p.push(new Uint8Array(r));
  return new Blob(p, { type: 'audio/mpeg' });
}
// Un audio guardado en el teléfono (por ejemplo, uno de WhatsApp).
export async function deArchivo(f) {
  const c = new AudioContext(); let a;
  try { a = await c.decodeAudioData(await f.arrayBuffer()); } catch { throw new Error('No pude leer ese audio. Prueba con otro.'); } finally { c.close(); }
  if (a.duration > MAX_SEG + 1) throw new Error(`Ese audio dura más de ${MAX_SEG} segundos. Elige uno más corto.`);
  return aMp3(a.getChannelData(0), a.sampleRate);
}
export async function grabar() {
  const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const r = new MediaRecorder(st), p = []; r.ondataavailable = e => e.data.size && p.push(e.data); r.start(500);
  const fin = new Promise(res => { r.onstop = () => { st.getTracks().forEach(t => t.stop()); res(new Blob(p, { type: r.mimeType })); }; });
  return { parar: async () => { if (r.state !== 'inactive') r.stop(); const b = await fin, c = new AudioContext(); try { const a = await c.decodeAudioData(await b.arrayBuffer()); return await aMp3(a.getChannelData(0), a.sampleRate); } finally { c.close(); } } };
}
const RV = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
export const puedeDictar = !!RV;
export function dictar(alTexto, alFinal) {
  const r = new RV(); r.lang = 'es-CL'; r.interimResults = true; r.continuous = false;
  r.onresult = e => alTexto([...e.results].map(x => x[0].transcript).join(' ')); r.onerror = e => alFinal(e.error); r.onend = () => alFinal(); r.start();
  return () => r.stop();
}
export async function achicarFoto(f) {
  const b = await createImageBitmap(f), l = Math.min(b.width, b.height), c = document.createElement('canvas'); c.width = c.height = 800;
  c.getContext('2d').drawImage(b, (b.width - l) / 2, (b.height - l) / 2, l, l, 0, 0, 800, 800);
  let bl = await new Promise(r => c.toBlob(r, 'image/webp', .76)); if (bl.type !== 'image/webp') bl = await new Promise(r => c.toBlob(r, 'image/jpeg', .76));
  return bl;
}
