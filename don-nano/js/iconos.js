const t = (d, x = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${x}>${d}</svg>`;
export const I = {
  play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 3.6v16.8a1 1 0 0 0 1.5.86l14-8.4a1 1 0 0 0 0-1.72l-14-8.4A1 1 0 0 0 6 3.6z"/></svg>',
  pausa: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="4" y="3" width="6" height="18" rx="1.5"/><rect x="14" y="3" width="6" height="18" rx="1.5"/></svg>',
  novedades: t('<path d="M3 13v-1a9 9 0 0 1 18 0v1"/><rect x="2.5" y="13" width="5" height="8" rx="2"/><rect x="16.5" y="13" width="5" height="8" rx="2"/>'),
  catalogo: t('<path d="M8 3 2.5 6.5 5 11l2-1v11h10V10l2 1 2.500-4.500L16 3a4 4 0 0 1-8 0z"/>'),
  calendario: t('<rect x="3" y="5" width="18" height="16" rx="2.500"/><path d="M3 10h18M8 2.500V7M16 2.500V7"/>'),
  panel: t('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2.200"/><circle cx="8" cy="17" r="2.200"/>'),
  mic: t('<rect x="9" y="2.500" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3.500"/>'),
  parlante: t('<path d="M4 9.500v5h3.500L12.500 19V5L7.500 9.500z" fill="currentColor"/><path d="M16 9a4.200 4.200 0 0 1 0 6M18.800 6.200a8.200 8.200 0 0 1 0 11.600"/>'),
  parar: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2.500"/></svg>',
  campana: t('<path d="M6 9a6 6 0 0 1 12 0c0 6 2.500 7 2.500 7h-17S6 15 6 9zM10 20a2.200 2.200 0 0 0 4 0"/>'),
  megafono: t('<path d="M3 10v4h4l10 5V5L7 10zM20.500 9.500a4 4 0 0 1 0 5"/>'),
  qr: t('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3M21 14v7h-4M14 21v-.010"/>'),
  ajustes: t('<path d="M4 10.500 12 4l8 6.500V20H4z"/><path d="M10 20v-5h4v5"/>'),
  cerrar: t('<path d="M5 5l14 14M19 5 5 19"/>'),
  compartir: t('<circle cx="18" cy="5" r="2.700"/><circle cx="6" cy="12" r="2.700"/><circle cx="18" cy="19" r="2.700"/><path d="m8.400 10.600 7.200-4.200M8.400 13.400l7.200 4.200"/>'),
};
