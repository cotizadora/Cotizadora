// Qué suena en cada producto: la voz de Don Nano si la grabó (o la de su última novedad); si no, el audio de ejemplo.
// Devuelve '' cuando no hay ninguno que sirva, por ejemplo si cambió el precio.
import { datos } from './datos.js';
import { guion } from './util.js';
import { VOCES_EJEMPLO } from './voces-ejemplo.js';
export const audioPropio = p => p.audio ?? datos.estado.novedades.find(n => n.producto === p.id && n.audio)?.audio ?? '';
export const audioProducto = p => audioPropio(p) || (VOCES_EJEMPLO[p.id] === guion(p) ? `audio/productos/${p.id}.mp3` : '');
