// Piezas que comparten la app de clientes y la app del puesto.
import { $, esc } from './util.js';
import { media } from './datos.js';
import { RAIZ } from './config.js';
import { I } from './iconos.js';

export const MARCA = RAIZ + 'img/marca.webp';
export const img = (ref, alt = '', c = '') => `<img ${c && `class="${c}"`} alt="${esc(alt)}" ${ref?.startsWith('m:') ? `data-ref="${esc(ref)}"` : `src="${esc(!ref ? MARCA : ref.startsWith('blob:') ? ref : RAIZ + ref)}"`}>`;
// Foto del producto y, si tiene, su video encima. El video se baja recién cuando está a la vista.
export const medio = (p, alt = '', c = '') => p?.video ? `<span class="medio ${c}">${img(p.foto, alt)}<video muted loop playsinline data-video="${esc(p.video)}"></video></span>` : img(p?.foto, alt, c);
const alaVista = new IntersectionObserver(l => l.forEach(async ({ target: v, isIntersecting: si }) => {
  if (!si) return v.pause();
  if (!v.src) try { v.src = await media(v.dataset.video); } catch { return; }
  v.play().then(() => { v.classList.add('va'); }).catch(() => {});
}));
export function cargarFotos(e) {
  e.querySelectorAll('img[data-ref]').forEach(async i => { try { i.src = await media(i.dataset.ref); i.removeAttribute('data-ref'); } catch { i.src = MARCA; } });
  e.querySelectorAll('video[data-video]').forEach(v => alaVista.observe(v));
}

export function abrirHoja(html) {
  const hoja = $('#hoja');
  hoja.innerHTML = `<button class="cerrar" data-cerrar aria-label="Cerrar">${I.cerrar}</button><div class="hoja">${html}</div>`;
  cargarFotos(hoja); if (!hoja.open) hoja.showModal(); hoja.scrollTop = 0;
}
$('#hoja').addEventListener('click', e => { const h = $('#hoja'); if (e.target === h || e.target.closest('[data-cerrar]')) h.close(); });
