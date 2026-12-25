// Botón "Actualizar" y aviso obligatorio cuando hay una versión nueva publicada.
import { $, aviso } from './util.js';
import { RAIZ, VERSION } from './config.js';
import { conectado } from './datos.js';
import { I } from './iconos.js';

const MARCA = 'dn-actualizo';
// La versión publicada se lee directo de internet, sin pasar por lo guardado en el teléfono.
async function publicada() {
  const r = await fetch(`${RAIZ}js/config.js?revisa=${Date.now()}`, { cache: 'no-store' });
  return r.ok ? +(await r.text()).match(/VERSION = (\d+)/)?.[1] || 0 : 0;
}
// Baja todo de nuevo y vuelve a abrir la app en la misma pantalla.
async function actualizar(v) {
  const usados = performance.getEntriesByType('resource').map(e => e.name).filter(u => u.startsWith(location.origin) && /\.(js|css)$/.test(u));
  const baja = Promise.all([location.pathname, ...new Set(usados)].map(async u => { if (!(await fetch(u, { cache: 'reload' })).ok) throw new Error(u); }));
  await Promise.race([baja, new Promise((_, no) => setTimeout(() => no(new Error('Se demoró demasiado')), 20000))]);
  await (await navigator.serviceWorker?.getRegistration())?.update().catch(console.warn);
  sessionStorage.setItem(MARCA, v);
  history.replaceState(history.state, '', location.pathname + location.hash);
  location.reload();
}

// `libre` dice si se puede interrumpir: nunca se tapa una grabación ni un cambio sin guardar.
export function prepararVersion({ libre = () => true, alPedir = () => true } = {}) {
  const b = $('#refrescar'), antes = +sessionStorage.getItem(MARCA) || 0;
  const normal = `${I.actualizar}<span>Actualizar</span>`;
  sessionStorage.removeItem(MARCA);
  b.innerHTML = normal;
  b.onclick = async () => {
    if (!alPedir()) return;
    b.disabled = true; b.classList.add('gira');
    try { await actualizar(await publicada() || VERSION); }
    catch (e) { console.warn(e); aviso('No hay conexión. Revisa tu internet e intenta de nuevo.', 5000); b.disabled = false; b.classList.remove('gira'); }
  };
  if (antes) conectado.then(ok => aviso(ok ? 'Actualizado. Ya tienes lo último.' : 'La app se actualizó, pero no hay conexión para traer las novedades.', 5000));

  const d = document.createElement('dialog'); d.id = 'nueva'; d.setAttribute('aria-label', 'Versión nueva');
  d.innerHTML = `<div class="hoja"><h2>Hay una versión nueva</h2><p>Actualiza para seguir usando la app. Demora unos segundos y no se borra nada.</p><button class="b todo grande">${I.actualizar} Actualizar ahora</button><p role="alert"></p><button class="b hueco" hidden>Seguir por ahora</button></div>`;
  document.body.append(d);
  const [si, no] = d.querySelectorAll('button'), falla = d.querySelector('[role=alert]');
  let nueva = 0, pospuesta = 0, reintento;
  // El botón Atrás del teléfono no la cierra: solo se sale actualizando, o posponiendo si no se pudo.
  d.addEventListener('cancel', e => e.preventDefault());
  d.addEventListener('close', () => { if (nueva && !pospuesta) d.showModal(); });
  si.onclick = async () => {
    si.disabled = true; si.textContent = 'Actualizando…'; falla.textContent = '';
    try { await actualizar(nueva); }
    catch (e) { console.warn(e); falla.textContent = 'No se pudo actualizar. Revisa tu internet e intenta de nuevo.'; si.disabled = false; si.innerHTML = `${I.actualizar} Actualizar ahora`; no.hidden = false; }
  };
  no.onclick = () => { pospuesta = Date.now(); d.close(); };
  async function revisar() {
    if (d.open || document.visibilityState !== 'visible' || Date.now() - pospuesta < 6e5) return;
    const v = await publicada().catch(() => 0); if (v <= VERSION || d.open) return;
    if (!libre()) { clearTimeout(reintento); reintento = setTimeout(revisar, 10000); return; }
    nueva = v; pospuesta = 0; no.hidden = antes < v; // si ya lo intentó y no resultó, no queda atrapado
    d.showModal();
  }
  setTimeout(revisar, 1500); setInterval(revisar, 3e5);
  document.addEventListener('visibilitychange', revisar); addEventListener('online', revisar);
}
