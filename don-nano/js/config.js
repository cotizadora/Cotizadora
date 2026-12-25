// Sube con cada publicación, junto con `V` en los dos sw.js: así las apps abiertas saben que hay una versión nueva.
export const VERSION = 8;
// Datos públicos de la app. La clave de Don Nano NO va aquí: vive solo en su teléfono.
export const DUENO = '03bf24de82696c5f8b319df8ce185e5ab78f8a95bed1eb73d40347c12f91a336';
export const VAPID = 'BPBZ8zReyhg765YPfoqrPsHAPnREqm_m_gokYd-m8bCEKQ1dUUmO3li78Eu7wLFLk5Ds2rrcMRjNQygj-y3aisY';
export const URL_APP = 'https://cotizadora.github.io/Cotizadora/don-nano/';
export const RAIZ = new URL('../', import.meta.url).href;
export const URL_PUESTO = new URL('../don-nano-puesto/', RAIZ).href;
const prueba = globalThis.localStorage?.getItem('dn-prueba');
// Servidores públicos y gratuitos (Nostr) donde queda guardado lo que publica Don Nano.
export const SERVIDORES = prueba ? JSON.parse(prueba).servidores : [
  'wss://nos.lol', 'wss://relay.primal.net', 'wss://nostr.mom',
  'wss://offchain.pub', 'wss://relay.snort.social', 'wss://relay.nostr.net',
];
// Cartero: reenvía los avisos ya cifrados al servicio de notificaciones de cada teléfono.
export const CARTERO = prueba ? JSON.parse(prueba).cartero : 'https://agendamientos-rosy.vercel.app/api/don-nano/avisos';
export const MODELO_VOZ = 'https://huggingface.co/csukuangfj2/sherpa-onnx-supertonic-tts-int8-2026-03-06/resolve/main/';
export const ORT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/';
// WhatsApp del puesto mientras no se cambie en "Datos del puesto".
export const WHATSAPP = '+56983568435';
