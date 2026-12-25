// Botón "Instalar": solo se ve mientras la app no está instalada en este teléfono.
import { $, aviso } from './util.js';
import { abrirHoja } from './piezas.js';

export const instalada = () => ['standalone', 'fullscreen', 'minimal-ui'].some(m => matchMedia(`(display-mode: ${m})`).matches) || navigator.standalone === true;
export const esIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let ficha = {}, pregunta = null;

export function comoInstalar(motivo = '') {
  abrirHoja(`<img src="icons/icon-192.png" width="84" height="84" alt="" style="border-radius:20px"><h2>Instala ${ficha.nombre}</h2>${motivo && `<p>${motivo}</p>`}
    ${esIOS ? '<ol class="pasos"><li>Abre esta página en Safari.</li><li>Toca el botón Compartir, el cuadrado con la flecha.</li><li>Elige <b>Agregar a inicio</b>.</li></ol>'
      : '<ol class="pasos"><li>Abre esta página en Chrome.</li><li>Toca los tres puntos de arriba a la derecha.</li><li>Elige <b>Instalar app</b> o <b>Agregar a pantalla de inicio</b>.</li></ol>'}`);
}
export async function prepararInstalar(f) {
  ficha = f;
  const b = $('#instalar'), marca = 'dn-instalada-' + f.id;
  const ya = () => { localStorage.setItem(marca, 1); pregunta = null; b.hidden = true; };
  // Chrome solo ofrece instalar cuando la app NO está. Si la ofrece, se borró del teléfono y el botón vuelve.
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); if (instalada()) return; pregunta = e; localStorage.removeItem(marca); b.hidden = false; });
  addEventListener('appinstalled', () => { ya(); aviso(`${f.nombre} quedó en tu pantalla de inicio`); f.alInstalar?.(); });
  b.onclick = async () => {
    if (!pregunta) return comoInstalar();
    const p = pregunta; pregunta = null; p.prompt();
    if ((await p.userChoice).outcome === 'accepted') ya();
  };
  if (instalada()) return ya();
  b.hidden = 'onbeforeinstallprompt' in window && !!localStorage.getItem(marca);
  const l = await navigator.getInstalledRelatedApps?.().catch(() => []);
  if (l?.length && !pregunta) ya();
}
