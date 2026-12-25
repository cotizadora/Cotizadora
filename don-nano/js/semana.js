// La semana de feria: se repite siempre igual, salvo los cambios que tienen fecha.
import { hoy, sumar, diaSemana } from './util.js';
import { datos } from './datos.js';

export const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const ORDEN = [1, 2, 3, 4, 5, 6, 0];
// La primera es la semana de siempre. Las demás valen desde "de" hasta "a" (sin "a", en adelante).
export const SEMANAS_INICIALES = [{ de: '', a: '', abre: '10:00', cierra: '15:00', dias: ['Villa Sur', '', 'San Joaquín', 'La Victoria', 'Villa Sur', 'San Joaquín', 'La Victoria'] }];
export const semanas = () => datos.estado.semanas;
// Días en que iba a ir y avisó que no.
export const falta = f => !!datos.estado.faltas?.includes(f);
export const faltas = () => (datos.estado.faltas || []).filter(f => f >= hoy()).sort();
export function feriaPlaneada(f) {
  const s = semanas().findLast(x => (!x.de || x.de <= f) && (!x.a || f <= x.a)), feria = s?.dias[diaSemana(f)];
  return feria ? { fecha: f, feria, abre: s.abre, cierra: s.cierra } : null;
}
export const feriaDe = f => falta(f) ? null : feriaPlaneada(f);
export const proximos = (n = 7) => Array.from({ length: n }, (_, i) => sumar(hoy(), i));
export const proximaFeria = () => proximos(60).map(feriaDe).find(Boolean) || null;
// Cambios que todavía no empiezan, para contarlos con tiempo.
export const cambiosPorVenir = () => semanas().filter(x => x.de > hoy()).sort((x, y) => x.de.localeCompare(y.de));
export const nombresDeFerias = () => [...new Set(semanas().flatMap(x => x.dias).filter(Boolean))];
