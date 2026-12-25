// Piezas que comparten la app de clientes y la app del puesto.
import { $, esc, hoy, sumar, diaSemana, fechaLarga, MESES } from './util.js';
import { datos, media } from './datos.js';
import { RAIZ } from './config.js';
import { I } from './iconos.js';

export const MARCA = RAIZ + 'img/marca.webp';
export const img = (ref, alt = '', c = '') => `<img ${c && `class="${c}"`} alt="${esc(alt)}" ${ref?.startsWith('m:') ? `data-ref="${esc(ref)}"` : `src="${esc(!ref ? MARCA : ref.startsWith('blob:') ? ref : RAIZ + ref)}"`}>`;
export function cargarFotos(e) { e.querySelectorAll('img[data-ref]').forEach(async i => { try { i.src = await media(i.dataset.ref); i.removeAttribute('data-ref'); } catch { i.src = MARCA; } }); }
export const fechas = (dias = datos.estado.dias) => Object.keys(dias).filter(f => f >= hoy()).sort();

// Dos meses de calendario. Con boton = true, los días se pueden marcar.
export function meses(boton = false, dias = datos.estado.dias) {
  const h = hoy(); let [a, m] = [+h.slice(0, 4), +h.slice(5, 7)], s = '';
  for (let k = 0; k < 2; k++) {
    const pre = `${a}-${String(m).padStart(2, '0')}-`, tot = new Date(Date.UTC(a, m, 0)).getUTCDate(), hueco = (diaSemana(pre + '01') + 6) % 7;
    s += `<section class="mes"><h2>${MESES[m - 1]}</h2><div class="dias">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => `<span class="n">${x}</span>`).join('')}${'<span></span>'.repeat(hueco)}`;
    for (let d = 1; d <= tot; d++) {
      const f = pre + String(d).padStart(2, '0'), si = !!dias[f], c = `${si ? 'si' : ''} ${f < h ? 'paso' : ''} ${f === h ? 'hoy' : ''}`;
      s += boton && f >= h ? `<button class="${c}" data-dia="${f}" aria-pressed="${si}" aria-label="${fechaLarga(f)}">${d}</button>` : `<span class="${c}">${d}</span>`;
    }
    s += '</div></section>'; if (++m > 12) { m = 1; a++; }
  }
  return s;
}

export function abrirHoja(html) {
  const hoja = $('#hoja');
  hoja.innerHTML = `<button class="cerrar" data-cerrar aria-label="Cerrar">${I.cerrar}</button><div class="hoja">${html}</div>`;
  cargarFotos(hoja); if (!hoja.open) hoja.showModal(); hoja.scrollTop = 0;
}
$('#hoja').addEventListener('click', e => { const h = $('#hoja'); if (e.target === h || e.target.closest('[data-cerrar]')) h.close(); });
