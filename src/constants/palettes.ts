export interface Palette {
  id: string;
  name: string;
  colors: readonly string[];
  custom?: boolean;
  updatedAt?: number;
}

/** Curated, low-stimulation palettes (8 swatches each). */
export const PALETTES: readonly Palette[] = [
  {
    id: 'earth-clay',
    name: 'Earth & Clay',
    colors: ['#C87A5B', '#D9A57B', '#E8C9A0', '#A65D48', '#7C5A43', '#9C8B6E', '#C9B79C', '#5E4B3C'],
  },
  {
    id: 'botanical-calm',
    name: 'Botanical Calm',
    colors: ['#7FA087', '#A8C3A0', '#5F7F6A', '#D6CFA3', '#8FB3B0', '#4E6B5C', '#C7D8C2', '#B4A57A'],
  },
  {
    id: 'midnight-zen',
    name: 'Midnight Zen',
    colors: ['#3E4A6B', '#5C6F99', '#8796C2', '#B9C3E0', '#6B5B8C', '#A08DB8', '#2F3A55', '#D4C9A8'],
  },
  {
    id: 'warm-paper-ink',
    name: 'Warm Paper & Ink',
    colors: ['#2C2926', '#5A524A', '#8C7F70', '#B8A992', '#D8CBB3', '#A34E3A', '#C89B5A', '#6F7D6B'],
  },
  {
    id: 'sunset-lotus',
    name: 'Sunset Lotus',
    colors: ['#E3A587', '#D97C6A', '#F0C9A0', '#B5677A', '#8E5A7E', '#F2DEC4', '#C9897B', '#6E4A5E'],
  },
];

export const DEFAULT_PALETTE_ID = PALETTES[0]!.id;

export function getPalette(
  id: string,
  customPalettes: readonly Palette[] = [],
  regionPalette?: Palette | null,
): Palette {
  if (regionPalette && regionPalette.id === id) return regionPalette;
  return customPalettes.find((p) => p.id === id) ?? PALETTES.find((p) => p.id === id) ?? PALETTES[0]!;
}
