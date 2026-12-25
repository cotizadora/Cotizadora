// Deja un video del teléfono en un clip corto, liviano y sin sonido (el audio es la voz de Don Nano), más su foto de portada.
import { achicarFoto } from './voz.js';
export const SEG_VIDEO = 10;
const evento = (e, n, ms = 15000) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('No pude leer ese video')), ms); e.addEventListener(n, () => { clearTimeout(t); res(); }, { once: true }); e.addEventListener('error', () => { clearTimeout(t); rej(new Error('No pude leer ese video. Prueba con otro.')); }, { once: true }); });
export async function achicarVideo(f, progreso = () => {}) {
  if (!globalThis.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) throw new Error('Este celular no puede preparar videos. Usa una foto.');
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = URL.createObjectURL(f);
  try {
    await evento(v, 'loadeddata');
    const k = Math.min(1, 540 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas'), par = n => Math.max(2, Math.round(n * k / 2) * 2);
    c.width = par(v.videoWidth); c.height = par(v.videoHeight); const x = c.getContext('2d');
    const tipo = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
    x.drawImage(v, 0, 0, c.width, c.height);
    const r = new MediaRecorder(c.captureStream(24), { mimeType: tipo, videoBitsPerSecond: 600000 }), p = []; r.ondataavailable = e => e.data.size && p.push(e.data);
    const fin = new Promise(res => { r.onstop = res; }); let portada = null, sigue = true;
    const largo = Math.min(SEG_VIDEO, isFinite(v.duration) ? v.duration : SEG_VIDEO);
    r.start(1000); await v.play();
    await new Promise((res, rej) => {
      const tope = setTimeout(() => rej(new Error('El video demoró demasiado. Prueba con uno más corto.')), 40000);
      const paso = () => {
        if (!sigue) return; x.drawImage(v, 0, 0, c.width, c.height); progreso(Math.min(1, v.currentTime / largo));
        if (!portada && v.currentTime >= Math.min(.6, largo / 2)) portada = new Promise(o => c.toBlob(o, 'image/png'));
        if (v.ended || v.currentTime >= largo) { sigue = false; clearTimeout(tope); return res(); }
        requestAnimationFrame(paso);
      }; paso();
    });
    v.pause(); r.stop(); await fin;
    portada ||= new Promise(o => c.toBlob(o, 'image/png'));
    const clip = new Blob(p, { type: tipo.split(';')[0] }); if (clip.size < 500) throw new Error('No pude leer ese video. Prueba con otro.');
    return { clip, portada: await achicarFoto(await portada) };
  } finally { URL.revokeObjectURL(v.src); }
}
