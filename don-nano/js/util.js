export const $ = (s, e = document) => e.querySelector(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const plata = n => '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const espera = ms => new Promise(r => setTimeout(r, ms));
export const a64 = b => { let s = ''; b = new Uint8Array(b); for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
export const de64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const url64 = b => a64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// Fechas en hora de Chile, como 'AAAA-MM-DD'.
export const hoy = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(d);
export const sumar = (f, n) => { const d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const D = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const diaSemana = f => new Date(f + 'T12:00:00Z').getUTCDay();
export const fechaLarga = f => `${D[diaSemana(f)]} ${+f.slice(8)} de ${MESES[+f.slice(5, 7) - 1]}`;
export const cuando = f => { const h = hoy(); return f === h ? 'hoy' : f === sumar(h, 1) ? 'mañana' : fechaLarga(f); };
export const hace = ts => {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 2) return 'recién'; if (m < 60) return `hace ${m} min`;
  const f = hoy(new Date(ts)), h = hoy();
  if (f === h) return 'hoy'; if (f === sumar(h, -1)) return 'ayer';
  return fechaLarga(f);
};

// Números a palabras, para que la voz lea bien los precios.
const U = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
const DE = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const CE = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];
const tres = n => n === 100 ? 'cien' : [CE[Math.floor(n / 100)], n % 100 < 30 ? U[n % 100] : DE[Math.floor(n % 100 / 10)] + (n % 10 ? ' y ' + U[n % 10] : '')].filter(Boolean).join(' ');
const apocope = s => s.replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un');
export function enPalabras(n) {
  if (!n) return 'cero';
  const mill = Math.floor(n / 1e6), mil = Math.floor(n % 1e6 / 1000), r = n % 1000;
  return [mill && (mill === 1 ? 'un millón' : apocope(tres(mill)) + ' millones'), mil && (mil === 1 ? 'mil' : apocope(tres(mil)) + ' mil'), r && tres(r)].filter(Boolean).join(' ');
}
export const paraVoz = t => t
  .replace(/\$\s?(\d{1,3}(?:\.\d{3})+|\d+)(\s*pesos)?/g, (_, n) => { n = +n.replace(/\./g, ''); return apocope(enPalabras(n)) + (n % 1e6 === 0 && n ? ' de' : '') + ' pesos'; })
  .replace(/\d{1,3}(?:\.\d{3})+|\d+/g, n => enPalabras(+n.replace(/\./g, '')));

let tAviso;
export function aviso(txt, ms = 3200) {
  const e = $('#aviso'); e.textContent = txt; e.classList.add('ver');
  clearTimeout(tAviso); tAviso = setTimeout(() => e.classList.remove('ver'), ms);
}

// Lo que se dice de un producto cuando Don Nano no lo ha grabado.
export const guion = p => `${p.nombre}, a ${plata(p.precio)}. ${p.desc || ''}`.trim();
