import type { Category } from '../types';

export type SoundscapeId = 'temple-bowls' | 'forest-chimes' | 'sacred-drone' | 'celestial-pad' | 'gentle-rain' | 'flow-harp';

export interface ArtworkDetail {
  description: string;
  soundscape: SoundscapeId;
  soundscapeName: string;
}

export const CATEGORY_SOUNDSCAPE: Record<Category, { id: SoundscapeId; name: string }> = {
  'heritage-lanka': { id: 'temple-bowls', name: 'Temple Singing Bowls' },
  botanical: { id: 'forest-chimes', name: 'Forest Breeze & Bamboo Chimes' },
  'sacred-geometry': { id: 'sacred-drone', name: 'Harmonic Crystal Drone' },
  celestial: { id: 'celestial-pad', name: 'Starlight Ambient Pad' },
  minimalist: { id: 'gentle-rain', name: 'Soft Rain & Warm Hum' },
};

const DESCRIPTIONS: Record<string, string> = {
  // Gentle
  'lotus-dawn': 'Soft opening petals inspired by first light resting over a still pond.',
  'quiet-circle': 'Open concentric bands designed to slow your breath in just a few gentle strokes.',
  'first-star': 'An eight-pointed evening star radiating calm clarity from a steady center.',
  'seed-of-calm': 'Simple geometric petals unfolding outward like ripples from a single quiet thought.',
  'nelum-bloom': 'A Sri Lankan water-lotus motif with wide, welcoming petals for an unhurried pause.',
  'single-breath': 'Minimalist rings spaced for slow inhaling and exhaling as you fill each band.',
  'jasmine-whisper': 'Delicate night-blooming jasmine contours with generous space to rest your eyes.',
  moonrise: 'Luminous lunar arcs and soft scallops echoing a peaceful twilight horizon.',

  // Balanced
  'morning-bloom': 'Layered garden petals opening in balanced rhythm, ideal for a ten-minute reset.',
  'sandakada-pahana': 'Inspired by ancient Sri Lankan moonstones, with rhythmic lotus and flame-like bands.',
  'golden-ratio': 'Interlocking diamonds and harmonic arcs tuned to a naturally soothing proportion.',
  solstice: 'Warm solar rays alternating with quiet shadow pockets in steady radial balance.',
  'still-water': 'Clean terraced rings that mirror the serene symmetry of a windless lake.',
  'fern-wheel': 'Unfurling woodland fronds arranged in a gentle botanical wheel.',
  'kandyan-liyawel': 'Flowing Kandyan vine-and-lotus rhythms crafted for steady, meditative coloring.',
  'vesica-calm': 'Overlapping sacred lenses forming a tranquil geometric sanctuary.',

  // Intricate
  'stained-glass-lotus': 'Luminous cathedral-like botanical chambers waiting for rich, jewel-toned fills.',
  'sigiriya-lotus': 'Fine lotus filigree honoring the fresco gardens and water pavilions of Sigiriya.',
  'sri-yantra-echo': 'Nested triangles and harmonic lenses inviting deep concentration and inner stillness.',
  starfield: 'A constellation of faceted points and tiny celestial beads across a night wheel.',
  'banyan-shade': 'Dense canopy layers of overlapping leaves and sheltered botanical alcoves.',
  'pethikada-bloom': 'Traditional Sri Lankan temple-cloth floral borders woven into an intricate mandala.',
  'aurora-wheel': 'Sweeping ribbons of polar light captured in finely divided radial arcs.',
  'open-sky': 'Crisp architectural rings subdivided into hundreds of crisp, airy facets.',

  // Deep Focus
  'anuradhapura-moonstone': 'An heirloom-scale moonstone mandala with intricate concentric carvings meant for zooming in.',
  'thousand-petals': 'A Sahasrara-inspired lotus of cascading inner and outer petals for unhurried immersion.',
  'metatrons-hush': 'Sacred geometric lattices and crystalline star chambers for prolonged mindful focus.',
  'nebula-garden': 'Expansive cosmic dust rings and star clusters unfolding across twenty-fold symmetry.',
  'polonnaruwa-wheel': 'Inspired by the stone lotus baths and carved friezes of ancient Polonnaruwa.',
  'dalada-halo': 'A ceremonial halo of fine petals, scallops, and pearl beads crafted for deep stillness.',
  'cathedral-rose': 'A grand rose-window mandala of finely leaded tracery and radiant symmetry.',
  'midnight-orchard': 'Lush nocturnal blooms layered with delicate seeds and filigree for long quiet evenings.',
};

export function getArtworkDetail(id: string, category: Category): ArtworkDetail {
  const sc = CATEGORY_SOUNDSCAPE[category];
  return {
    description: DESCRIPTIONS[id] ?? 'A balanced radial mandala crafted for slow, mindful coloring.',
    soundscape: sc.id,
    soundscapeName: sc.name,
  };
}
