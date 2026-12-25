// Voz sintetizada dentro del teléfono con Supertonic 2 (modelo abierto, licencia OpenRAIL-M).
// Adaptado del ejemplo web de Supertone Inc. (licencia MIT, ver CREDITOS.md).
import { MODELO_VOZ, ORT } from './config.js';
let ort, M;
const PIEZAS = { dur: ['duration_predictor.int8.onnx', 1521526], tex: ['text_encoder.int8.onnx', 27431318], vec: ['vector_estimator.int8.onnx', 40686657], voc: ['vocoder.int8.onnx', 25977132], idx: ['unicode_indexer.bin', 262144], voz: ['voice.bin', 517168] };
const TOTAL = Object.values(PIEZAS).reduce((n, p) => n + p[1], 0);

async function preparar(progreso) {
  if (M) return;
  const c = await caches.open('dn-voz'), bufs = {}; let listo = 0;
  for (const [k, [f, tam]] of Object.entries(PIEZAS)) {
    let r = await c.match(MODELO_VOZ + f);
    if (!r) {
      const red = await fetch(MODELO_VOZ + f); if (!red.ok) throw new Error('No se pudo bajar la voz');
      const l = red.body.getReader(), partes = []; let n = 0;
      for (;;) { const { done, value } = await l.read(); if (done) break; partes.push(value); n += value.length; progreso('bajando', (listo + n) / TOTAL); }
      const b = new Blob(partes); if (b.size !== tam) throw new Error('La descarga de la voz quedó incompleta');
      await c.put(MODELO_VOZ + f, new Response(b)); r = new Response(b);
    }
    bufs[k] = await r.arrayBuffer(); listo += tam; progreso('bajando', listo / TOTAL);
  }
  progreso('preparando', 0);
  ort = await import(ORT + 'ort.wasm.min.mjs');
  ort.env.wasm.wasmPaths = ORT; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
  const s = {}; for (const k of ['dur', 'tex', 'vec', 'voc']) { s[k] = await ort.InferenceSession.create(new Uint8Array(bufs[k]), { executionProviders: ['wasm'] }); bufs[k] = null; }
  // voice.bin: 6 enteros de 64 bits con las medidas y luego los estilos de las 10 voces.
  const d = new BigInt64Array(bufs.voz.slice(0, 48)), [n, a, b2, , c1, c2] = [...d].map(Number), F = new Float32Array(bufs.voz.slice(48));
  M = { s, idx: new Int32Array(bufs.idx), estilo: i => ({ ttl: new ort.Tensor('float32', F.slice(i * a * b2, (i + 1) * a * b2), [1, a, b2]), dp: new ort.Tensor('float32', F.slice(n * a * b2 + i * c1 * c2, n * a * b2 + (i + 1) * c1 * c2), [1, c1, c2]) }) };
}
const HZ = 44100, BLOQUE = 512 * 6, DIM = 24 * 6;

function limpiar(t) {
  t = t.normalize('NFKD').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').replace(/[–‑—]/g, '-').replace(/[“”]/g, '"').replace(/[‘’´`]/g, "'").replace(/[_[\]|/#→←♥☆♡©\\]/g, ' ').replace(/ ([,.!?;:'])/g, '$1').replace(/\s+/g, ' ').trim();
  return /[.!?;:,'")\]}…»]$/.test(t) ? t : t + '.';
}
function cortar(t, max = 220) {
  const r = []; let a = '';
  for (const f of t.split(/(?<=[.!?…])\s+/)) if (a && a.length + f.length + 1 > max) { r.push(a); a = f; } else a += (a ? ' ' : '') + f;
  if (a) r.push(a); return r;
}
async function decir(texto, estilo, pasos, avance) {
  const { s, idx } = M, t = `<es>${texto}</es>`, L = t.length;
  const ids = new ort.Tensor('int64', BigInt64Array.from(t, c => BigInt(idx[c.charCodeAt(0)] ?? -1)), [1, L]);
  const mt = new ort.Tensor('float32', new Float32Array(L).fill(1), [1, 1, L]);
  const dur = (await s.dur.run({ text_ids: ids, style_dp: estilo.dp, text_mask: mt })).duration.data[0] / 1.02;
  const emb = (await s.tex.run({ text_ids: ids, style_ttl: estilo.ttl, text_mask: mt })).text_emb;
  const n = Math.ceil(Math.floor(dur * HZ) / BLOQUE);
  let x = new Float32Array(DIM * n).map(() => Math.sqrt(-2 * Math.log(Math.max(1e-4, Math.random()))) * Math.cos(2 * Math.PI * Math.random()));
  const ml = new ort.Tensor('float32', new Float32Array(n).fill(1), [1, 1, n]), tot = new ort.Tensor('float32', [pasos], [1]);
  for (let i = 0; i < pasos; i++) {
    x = (await s.vec.run({ noisy_latent: new ort.Tensor('float32', x, [1, DIM, n]), text_emb: emb, style_ttl: estilo.ttl, latent_mask: ml, text_mask: mt, current_step: new ort.Tensor('float32', [i], [1]), total_step: tot })).denoised_latent.data;
    avance((i + 1) / (pasos + 1));
  }
  const w = (await s.voc.run({ latent: new ort.Tensor('float32', x, [1, DIM, n]) })).wav_tts.data;
  return w.slice(0, Math.floor(dur * HZ));
}
onmessage = async ({ data: { texto, voz } }) => {
  const p = (etapa, v) => postMessage({ etapa, v });
  try {
    await preparar(p);
    const est = M.estilo(voz), tr = cortar(limpiar(texto)), out = [];
    for (let i = 0; i < tr.length; i++) { out.push(await decir(tr[i], est, 6, v => p('hablando', (i + v) / tr.length)), new Float32Array(HZ * .28)); }
    const r = new Float32Array(out.reduce((n, a) => n + a.length, 0)); let k = 0; for (const a of out) { r.set(a, k); k += a.length; }
    postMessage({ etapa: 'listo', audio: r, hz: HZ }, [r.buffer]);
  } catch (e) { postMessage({ etapa: 'error', msg: e.message }); }
};
