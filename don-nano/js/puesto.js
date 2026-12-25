// App del puesto (administrador). Se abre con el enlace privado #clave=... y queda guardada en ese teléfono.
import { $, aviso } from './util.js';
import { datos, iniciar, alCambiar } from './datos.js';
import { claveValida, entrar, refrescar, sePuedeInterrumpir, porGuardar } from './panel.js';
import { prepararVersion } from './version.js';
import { prepararInstalar, esIOS } from './instalar.js';

const vista = $('#vista');
const leer = t => { const k = t.match(/clave=([\w-]{32})(?![\w-])/)?.[1]; return k && claveValida(k) ? k : ''; };
function tomarClave() {
  if (!location.hash.startsWith('#clave=')) return;
  const k = leer(location.hash);
  if (!k) { history.replaceState(null, '', './'); return aviso('Ese enlace no es válido'); }
  if (localStorage.getItem('dn-clave') !== k) { localStorage.setItem('dn-clave', k); aviso('Listo: este teléfono maneja el puesto'); }
  // En iPhone la app instalada no comparte memoria con Safari: se instala con el enlace completo.
  if (esIOS) $('link[rel=manifest]')?.remove(); else history.replaceState(null, '', './');
}
function sinClave() {
  vista.innerHTML = `<div class="panel"><h1>Esta app es de Don Nano</h1><p>Para entrar, abre el enlace privado en este celular o pégalo aquí.</p>
    <label class="c"><span>Enlace privado</span><input id="enlace" autocomplete="off" autocapitalize="off" spellcheck="false"></label><button class="b todo" id="entrar">Entrar</button>
    <a class="b hueco" href="../don-nano/">Ir a la app de clientes</a></div>`;
  $('#entrar').onclick = () => { const k = leer($('#enlace').value); if (!k) return aviso('Ese enlace no es válido'); localStorage.setItem('dn-clave', k); arrancar(); };
}
let listo = false;
async function arrancar() {
  if (!localStorage.getItem('dn-clave')) return sinClave();
  if (listo) return entrar(vista);
  listo = true;
  let dentro = false;
  alCambiar(() => { if (dentro) refrescar(); else { dentro = true; entrar(vista); } });
  await iniciar();
}
tomarClave(); arrancar();
addEventListener('hashchange', () => { tomarClave(); arrancar(); });
prepararInstalar({ id: 'puesto', nombre: 'Mi puesto' });
let insiste = 0;
prepararVersion({ libre: sePuedeInterrumpir, alPedir: () => {
  if (!porGuardar() || Date.now() - insiste < 6000) return true;
  insiste = Date.now(); aviso('Tienes algo sin guardar. Guárdalo primero, o toca Actualizar otra vez para perderlo.', 6000); return false;
} });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.warn);
