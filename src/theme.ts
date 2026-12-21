import { Platform } from 'react-native';

/** Defter: adaçayı keçe zemin, beyaz polaroid, renkli bantlar */
export const C = {
  felt: '#BFD0B4',
  feltDeep: '#A9BF9D',
  feltLight: '#D5E0CD',
  ink: '#24382B',
  ink2: '#4C6353',
  paper: '#FFFFFF',
  paperLine: '#D9E3EC',
  coral: '#E9826B',
  coralInk: '#A63D28', // beyaz üzerinde okunur mercan
  mustard: '#F2C14E',
  sky: '#8FBFDB',
  danger: '#B3372B',
};

export const F = {
  hand: 'Caveat_700Bold',
  body: 'Figtree_500Medium',
  bold: 'Figtree_700Bold',
  black: 'Figtree_800ExtraBold',
};

export const BOARD_FONTS: { id: string; family: string; name: string; ratio: number; pro?: boolean }[] = [
  { id: 'el', family: 'Caveat_700Bold', name: 'El yazısı', ratio: 0.4 },
  { id: 'sade', family: 'Figtree_800ExtraBold', name: 'Sade', ratio: 0.56 },
  { id: 'serif', family: 'YoungSerif_400Regular', name: 'Kitap', ratio: 0.55, pro: true },
  { id: 'firca', family: 'Pacifico_400Regular', name: 'Fırça', ratio: 0.5, pro: true },
  { id: 'afis', family: 'AmaticSC_700Bold', name: 'Afiş', ratio: 0.34, pro: true },
  { id: 'daktilo', family: 'SpecialElite_400Regular', name: 'Daktilo', ratio: 0.55, pro: true },
  { id: 'modern', family: 'BricolageGrotesque_800ExtraBold', name: 'Modern', ratio: 0.56, pro: true },
];
export const fontOf = (id: string) => BOARD_FONTS.find((f) => f.id === id) ?? BOARD_FONTS[0];

/** Pano zeminleri */
export const BGS: { id: string; color: string; pattern?: 'puan' | 'kare' | 'cizgi'; ink?: string; pro?: boolean }[] = [
  { id: 'adacayi', color: '#BFD0B4' },
  { id: 'kagit', color: '#FBFAF5', pattern: 'kare', ink: '#DCE6E4' },
  { id: 'gul', color: '#F3CFC9' },
  { id: 'gok', color: '#C6DDEA' },
  { id: 'hardal', color: '#F5DB9A', pattern: 'puan', ink: '#FBEBC4' },
  { id: 'mantar', color: '#D8B48A', pattern: 'puan', ink: '#CBA478' },
  { id: 'lila', color: '#D8CFEA', pattern: 'puan', ink: '#E9E3F5', pro: true },
  { id: 'gece', color: '#2B3A55', pattern: 'puan', ink: '#3F5072', pro: true },
  { id: 'orman', color: '#35513F', pattern: 'cizgi', ink: '#3F5E4A', pro: true },
  { id: 'cizgili', color: '#FFFFFF', pattern: 'cizgi', ink: '#CFE0EC', pro: true },
];
export const bgOf = (id: string) => BGS.find((b) => b.id === id) ?? BGS[0];

export const TEXT_COLORS = ['#24382B', '#FFFFFF', '#B3372B', '#E9826B', '#D9A02E', '#3E6C8F', '#6B568A', '#4F7A4A'];

export const shadow = (e = 1) =>
  Platform.select({
    web: { boxShadow: `0 ${2 * e}px ${7 * e}px rgba(36,56,43,.22)` } as object,
    default: { shadowColor: '#1B2B20', shadowOpacity: 0.22, shadowRadius: 4 * e, shadowOffset: { width: 0, height: 2 * e }, elevation: 3 * e },
  });
