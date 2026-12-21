/** Çıkartmalar: beyaz kenarlı kesme çıkartma görünümü. */
const w = (body: string) =>
  `<svg viewBox="-8 -8 116 116" xmlns="http://www.w3.org/2000/svg"><g stroke="#fff" stroke-width="13" stroke-linejoin="round" stroke-linecap="round">${body}</g>${body}</svg>`;
const n = (inner: string) => `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;

export const STICKERS: Record<string, { xml: string; pro?: boolean }> = {
  kiraz: { xml: w(`<circle cx="32" cy="72" r="19" fill="#D8433F"/><circle cx="70" cy="70" r="19" fill="#C93833"/><path d="M68 14q22-6 28 12-20 6-28-12z" fill="#5E9159"/><path d="M34 54Q44 28 68 14Q66 38 70 52" fill="none"/>`).replace('</svg>', '<path d="M34 54Q44 28 68 14Q66 38 70 52" stroke="#4F7A4A" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M22 68q2-7 8-8M60 66q2-7 8-8" stroke="#FFC9C0" stroke-width="4" stroke-linecap="round" fill="none"/></svg>') },
  kalp: { xml: w(`<path d="M50 88C-6 52 8 10 32 14Q46 17 50 30Q54 17 68 14C92 10 106 52 50 88Z" fill="#E2574C"/>`) },
  yildiz: { xml: w(`<path d="M50 6L63 36L95 39L71 60L78 92L50 75L22 92L29 60L5 39L37 36Z" fill="#F2C14E"/>`) },
  gunes: { xml: w(`<path d="M50 2l8 16 16-9 1 18 18 1-9 16 16 8-16 8 9 16-18 1-1 18-16-9-8 16-8-16-16 9-1-18-18-1 9-16-16-8 16-8-9-16 18-1 1-18 16 9z" fill="#F7A072"/><circle cx="50" cy="52" r="20" fill="#FFD98A"/>`) },
  ay: { xml: w(`<path d="M66 8A42 42 0 1 0 92 66A34 34 0 0 1 66 8Z" fill="#8E9BD0"/>`) },
  bulut: { xml: w(`<path d="M26 76a18 18 0 0 1-2-36 24 24 0 0 1 46-8 20 20 0 0 1 6 44z" fill="#CFE4F2"/>`) },
  cicek: { xml: w(`<g fill="#EE8FA8"><circle cx="50" cy="24" r="17"/><circle cx="75" cy="42" r="17"/><circle cx="66" cy="72" r="17"/><circle cx="34" cy="72" r="17"/><circle cx="25" cy="42" r="17"/></g><circle cx="50" cy="51" r="14" fill="#F2C14E"/>`) },
  yaprak: { xml: w(`<path d="M14 88Q8 24 88 10Q92 80 30 78Z" fill="#7FA957"/>`).replace('</svg>', '<path d="M18 86Q44 52 72 28" stroke="#4F7A4A" stroke-width="4" fill="none" stroke-linecap="round"/></svg>') },
  ucak: { xml: w(`<path d="M6 48L94 8L72 90L46 62Z" fill="#5B9BC9"/><path d="M94 8L46 62L42 88L56 72Z" fill="#3E6C8F"/>`) },
  valiz: { xml: w(`<path d="M36 26V12h28v14" fill="none"/><rect x="12" y="26" width="76" height="60" rx="8" fill="#E9826B"/>`).replace('</svg>', '<path d="M36 26V12h28v14" stroke="#7A3F30" stroke-width="6" fill="none"/><path d="M28 26v60M72 26v60" stroke="#B9543F" stroke-width="6"/><circle cx="50" cy="54" r="10" fill="#FFF1C9"/></svg>') },
  kahve: { xml: w(`<path d="M16 36h54v32q0 20-27 20T16 68z" fill="#fff8ec"/><path d="M70 44q22-2 18 16-4 12-20 10" fill="none"/>`).replace('</svg>', '<path d="M16 36h54v32q0 20-27 20T16 68z" fill="#C97B52"/><path d="M70 44q20-2 17 14-3 12-18 11" stroke="#C97B52" stroke-width="7" fill="none"/><path d="M32 26q-6-8 0-16M50 26q-6-8 0-16" stroke="#A9A08C" stroke-width="5" fill="none" stroke-linecap="round"/></svg>') },
  tac: { xml: w(`<path d="M10 80L4 28L30 48L50 14L70 48L96 28L90 80Z" fill="#F2C14E"/>`).replace('</svg>', '<circle cx="50" cy="62" r="7" fill="#D8504A"/><circle cx="26" cy="64" r="5" fill="#5B9BC9"/><circle cx="74" cy="64" r="5" fill="#5B9BC9"/></svg>') },
  anahtar: { xml: w(`<circle cx="30" cy="36" r="22" fill="#D9A02E"/><path d="M44 48L88 90M74 76l10-10M62 65l9-9" fill="none"/>`).replace('</svg>', '<path d="M44 48L88 90M74 76l10-10M62 65l9-9" stroke="#D9A02E" stroke-width="10" fill="none" stroke-linecap="round"/><circle cx="28" cy="34" r="8" fill="#fff"/></svg>'), pro: true },
  madalya: { xml: w(`<path d="M28 6h18l10 30H42zM72 6H54L44 36h14z" fill="#5B9BC9"/><circle cx="50" cy="64" r="28" fill="#F2C14E"/>`).replace('</svg>', '<path d="M50 46l6 12 13 1-10 9 3 13-12-7-12 7 3-13-10-9 13-1z" fill="#D9A02E"/></svg>'), pro: true },
  kamera: { xml: w(`<path d="M32 26l6-12h24l6 12h20q6 0 6 6v46q0 6-6 6H12q-6 0-6-6V32q0-6 6-6z" fill="#35513F"/><circle cx="50" cy="54" r="20" fill="#CFE4F2"/>`).replace('</svg>', '<circle cx="50" cy="54" r="11" fill="#3E6C8F"/><circle cx="82" cy="38" r="4" fill="#F2C14E"/></svg>'), pro: true },
  ampul: { xml: w(`<path d="M34 70q0-10-8-18a30 30 0 1 1 48 0q-8 8-8 18z" fill="#FFE29A"/><path d="M36 76h28v8q0 8-14 8t-14-8z" fill="#8E93A6"/>`).replace('</svg>', '<path d="M42 68V46l8 8 8-8v22" stroke="#D9A02E" stroke-width="4" fill="none"/></svg>'), pro: true },
  gokkusagi: { xml: w(`<path d="M6 78A44 44 0 0 1 94 78H72A22 22 0 0 0 28 78Z" fill="#E9826B"/>`).replace('</svg>', '<path d="M14 78A36 36 0 0 1 86 78" stroke="#F2C14E" stroke-width="8" fill="none"/><path d="M22 78A28 28 0 0 1 78 78" stroke="#7FB3D5" stroke-width="8" fill="none"/></svg>'), pro: true },
  tik: { xml: w(`<circle cx="50" cy="50" r="42" fill="#5E9159"/>`).replace('</svg>', '<path d="M30 52l14 14 28-32" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>') },
  balon: { xml: w(`<path d="M50 6C18 6 14 46 38 62L42 72H58L62 62C86 46 82 6 50 6Z" fill="#E9826B"/><rect x="40" y="80" width="20" height="14" rx="3" fill="#A47A5E"/>`).replace('</svg>', '<path d="M50 6C36 18 38 50 46 70M50 6C64 18 62 50 54 70" stroke="#FFF1C9" stroke-width="5" fill="none"/><path d="M42 72v8M58 72v8" stroke="#7A5540" stroke-width="3"/></svg>'), pro: true },
  isilti: { xml: n(`<path d="M50 4Q54 46 96 50Q54 54 50 96Q46 54 4 50Q46 46 50 4Z" fill="#fff"/><path d="M84 6q2 12 14 14-12 2-14 14-2-12-14-14 12-2 14-14z" fill="#FFE29A"/>`) },
  ok: { xml: n(`<path d="M10 22Q50 14 66 62" stroke="#24382B" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M46 52L68 68L78 42" stroke="#24382B" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`) },
  halka: { xml: n(`<path d="M80 22Q40 4 16 32Q-4 72 44 88Q96 92 94 50Q88 10 36 14" stroke="#D8504A" stroke-width="5" fill="none" stroke-linecap="round"/>`) },
  cizgi: { xml: n(`<path d="M4 46q12-14 23 0t23 0 23 0 23 0M4 64q12-14 23 0t23 0 23 0 23 0" stroke="#E9826B" stroke-width="6" fill="none" stroke-linecap="round"/>`) },
  raptiye: { xml: n(`<path d="M50 56L46 96" stroke="#8E93A6" stroke-width="5" stroke-linecap="round"/><ellipse cx="51" cy="52" rx="24" ry="13" fill="#B93A35"/><path d="M38 48L42 22H62L64 48Q51 56 38 48Z" fill="#D8504A"/><ellipse cx="52" cy="21" rx="19" ry="10" fill="#E9736C"/>`) },
};

/** Washi bantlar: zemin rengi + desen */
export type Tape = { base: string; kind: 'duz' | 'cizgi' | 'puan' | 'kare' | 'zikzak' | 'kalp'; ink: string; pro?: boolean };
export const TAPES: Record<string, Tape> = {
  mercan: { base: '#E9826B', kind: 'cizgi', ink: '#F6B3A3' },
  hardal: { base: '#F2C14E', kind: 'puan', ink: '#FFF1C9' },
  gok: { base: '#8FBFDB', kind: 'kare', ink: '#C5E0EF' },
  krem: { base: '#FFF1DC', kind: 'cizgi', ink: '#E9C9A4' },
  yesil: { base: '#5E8A68', kind: 'puan', ink: '#A9CDA6' },
  pembe: { base: '#F2A9B8', kind: 'kalp', ink: '#FFE3E9', pro: true },
  lila: { base: '#B3A5DB', kind: 'zikzak', ink: '#E3DCF7', pro: true },
  gece: { base: '#2F3E63', kind: 'puan', ink: '#F2C14E', pro: true },
};
