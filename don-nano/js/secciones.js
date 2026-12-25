// Secciones del catálogo. Poleras y Cocina son fijas; las demás nacen al agregar un producto y se van solas si quedan vacías.
import { datos } from './datos.js';
import { id } from './util.js';
export const FIJAS = [{ id: 'poleras', nombre: 'Poleras' }, { id: 'cocina', nombre: 'Cocina' }];
export const extras = (e = datos.estado) => [...(e.secciones || [])].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
export const todas = (e = datos.estado) => [...FIJAS, ...extras(e)];
export const cuantos = (s, e = datos.estado) => e.productos.filter(p => p.cat === s).length;
export const nombreSeccion = i => todas().find(s => s.id === i)?.nombre || '';
export const limpiar = n => n.trim().replace(/\s+/g, ' ').replace(/^./, c => c.toUpperCase());
// Dos nombres son el mismo si solo cambian mayúsculas, tildes, espacios o el plural: "Collar" y "collares".
const raiz = n => n.toLowerCase().normalize('NFD').replace(/[^a-z0-9 ]/g, '').trim().split(/\s+/).map(p => p.length > 3 ? p.replace(/s$/, '').replace(/e$/, '') : p).join(' ');
export const parecida = (nombre, e = datos.estado, salvo = '') => todas(e).find(s => s.id !== salvo && raiz(s.nombre) === raiz(nombre));
// Devuelve el id de la sección con ese nombre; la crea en el estado e si no existe.
export function asegurar(nombre, e) {
  const s = parecida(nombre, e); if (s) return s.id;
  const n = { id: 's' + id(), nombre: limpiar(nombre) }; e.secciones = [...(e.secciones || []), n]; return n.id;
}
export function juntar(de, a, e) { for (const p of e.productos) if (p.cat === de) p.cat = a; e.secciones = (e.secciones || []).filter(s => s.id !== de); }
