// Piezas que comparten la app de clientes y la app del puesto.
import { $, esc } from './util.js';
import { media } from './datos.js';
import { RAIZ } from './config.js';
import { I } from './iconos.js';

export const MARCA = RAIZ + 'img/marca.webp';
export const img = (ref, alt = '', c = '') => `<img ${c && `class="${c}"`} alt="${esc(alt)}" ${ref?.startsWith('m:') ? `data-ref="${esc(ref)}"` : `src="${esc(!ref ? MARCA : ref.startsWith('blob:') ? ref : RAIZ + ref)}"`}>`;
export function cargarFotos(e) { e.querySelectorAll('img[data-ref]').forEach(async i => { try { i.src = await media(i.dataset.ref); i.removeAttribute('data-ref'); } catch { i.src = MARCA; } }); }
export function abrirHoja(html) {
  const hoja = $('#hoja');
  hoja.innerHTML = `<button class="cerrar" data-cerrar aria-label="Cerrar">${I.cerrar}</button><div class="hoja">${html}</div>`;
  cargarFotos(hoja); if (!hoja.open) hoja.showModal(); hoja.scrollTop = 0;
}
$('#hoja').addEventListener('click', e => { const h = $('#hoja'); if (e.target === h || e.target.closest('[data-cerrar]')) h.close(); });
