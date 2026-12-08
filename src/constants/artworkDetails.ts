import type { Category } from '../types';

export type SoundscapeId =
  | 'temple-bowls'
  | 'forest-chimes'
  | 'sacred-drone'
  | 'celestial-pad'
  | 'gentle-rain'
  | 'flow-harp'
  | 'koto-chimes'
  | 'oud-fifths'
  | 'tanpura-drone'
  | 'marimba-breeze'
  | 'aegean-lyre';

export const COLLECTION_SOUNDSCAPE: Record<string, { id: SoundscapeId; name: string }> = {
  japan: { id: 'koto-chimes', name: 'Koto Pentatonic & Bamboo' },
  morocco: { id: 'oud-fifths', name: 'Warm Oud & Courtyard Fifths' },
  india: { id: 'tanpura-drone', name: 'Sacred Tanpura & Sitar Harmonics' },
  mexico: { id: 'marimba-breeze', name: 'Warm Marimba & Evening Breeze' },
  greece: { id: 'aegean-lyre', name: 'Aegean Lyre & Sea Air' },
};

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
  // World Collections
  'still-pond-nelum': 'Broad Sri Lankan water-lotus petals resting peacefully across an eight-fold still pond.',
  'sakura-crest': 'Ten notched cherry-blossom petals arranged in a gentle, meditative Japanese mon crest.',
  'asanoha-star-lattice': 'Traditional Japanese hemp-leaf geometry woven into twelve-fold interlocking star facets.',
  'courtyard-tile': 'Calm eight-fold Moroccan courtyard star tilework with generous shapes for an unhurried pause.',
  'marrakech-zellige-star': 'An intricate sixteen-fold zellige mosaic of interlocking stars, kites, and carved arches.',
  'morning-rangoli': 'Welcoming dawn doorstep rangoli petals and droplets designed for a peaceful morning reset.',
  'sacred-kolam-weave': 'Rhythmic twelve-fold South Indian kolam loops and woven geometric chambers.',
  'talavera-bloom': 'Soft eight-fold Puebla ceramic petals echoing hand-painted Mexican Talavera pottery.',
  'puebla-ceramic-rosette': 'Ornate twelve-fold Talavera rosette with crowned blossoms, arches, and fine beaded rims.',
  'cycladic-sun': 'Sun-washed eight-fold Aegean rays framed by a classic Cycladic meander border.',
  'aegean-meander-ring': 'Sixteen-fold Greek-key meander corridors and radiating solar facets inspired by the Aegean.',

  // Expanded World Collections
  'seigaiha-wave': 'Overlapping Japanese ocean wave arcs radiating outward in calm eight-fold stillness.',
  'kiku-chrysanthemum': 'Twelve-fold imperial chrysanthemum petals layered in serene autumn harmony.',
  'kyoto-lantern': 'Soft paper-lantern arches and rounded garden scallops for an unhurried evening pause.',
  'kumiko-lattice': 'Precision Japanese wooden kumiko joinery woven into twelve-fold geometric chambers.',
  'shoji-blossom-vault': 'Intricate shoji lattice panels framing sixteen-fold cherry blossoms for deep focus.',
  'imperial-mon-wheel': 'Heirloom Japanese family-crest geometry with cascading sakura petals and pearl rings.',

  'riad-fountain': 'Tranquil courtyard fountain arches and gentle ripples inspired by Moroccan riads.',
  'fez-star-medallion': 'Balanced eight-fold Fez ceramic starwork with clean diamond pockets and beaded rims.',
  'atlas-archway': 'Twelve-fold horseshoe arches and mountain chevrons arranged in steady radial rhythm.',
  'casablanca-mosaic': 'Hand-cut zellige star tessellations interwoven with pointed courtyard arches.',
  'chefchaouen-bloom': 'Cool mountain-town floral starwork framed by sixteen-fold ceramic tiles and beads.',
  'alhambra-star-vault': 'A monumental sixteen-fold star mosaic inspired by classical Moorish ceiling vaults.',

  'diya-lamp-ring': 'Warm clay-lamp teardrops and gentle lotus petals celebrating quiet evening light.',
  'jaipur-jharokha': 'Ornate ten-fold Rajasthani balcony arches and crowned stone tracery.',
  'paisley-courtyard': 'Flowing teardrop motifs and scalloped courtyard borders crafted for calm focus.',
  'temple-yantra-bloom': 'Twelve-fold sacred yantra triangles blooming outward through harmonic lotus petals.',
  'varanasi-lotus-wheel': 'Ceremonial sixteen-fold river lotus tiers framed by temple arches and pearl garlands.',
  'madurai-kolam-sanctum': 'Dense South Indian kolam weaves and woven geometric sanctuaries for deep immersion.',

  'cempasuchil-petal': 'Generous marigold petals unfolding in warm, welcoming eight-fold symmetry.',
  'oaxaca-sun-tile': 'Radiant ten-fold Oaxacan ceramic sunbeams ringed by hand-painted crowns.',
  'papel-picado-ring': 'Delicate cut-paper chevrons, diamonds, and scalloped festoons arranged in a circle.',
  'guadalajara-glaze': 'Twelve-fold glazed botanical petals and teardrop flourishes inspired by Jalisco pottery.',
  'aztec-solar-stone': 'Sixteen-fold carved solar rays, stepped chevrons, and ceremonial geometric rings.',
  'puebla-cathedral-tile': 'Heirloom Talavera dome tilework of crowned blossoms, arches, and fine trellis filigree.',

  'olive-wreath': 'Peaceful eight-fold Mediterranean olive leaves and soft coastal scallops.',
  'santorini-dome': 'Clean island arches and classical meander borders inspired by Cycladic chapels.',
  'delphi-sun-disc': 'Twelve-fold Apolline sunbeams radiating calmly from a steady solar center.',
  'minoan-rosette': 'Ancient Cretan palace rosettes interlaced with Aegean meanders and scalloped petals.',
  'parthenon-frieze-wheel': 'Sixteen-fold classical temple meanders, carved arches, and crowned stone friezes.',
  'aegean-compass-vault': 'An expansive sixteen-fold maritime sun compass ringed by Greek-key geometry.',

  // Gentle
  'lotus-dawn': 'Soft opening petals inspired by first light resting over a still pond.',
  'quiet-circle': 'Open concentric bands designed to slow your breath in just a few gentle strokes.',
  'first-star': 'An eight-pointed evening star radiating calm clarity from a steady center.',
  'seed-of-calm': 'Simple geometric petals unfolding outward like ripples from a single quiet thought.',
  'nelum-bloom': 'A Sri Lankan water-lotus motif with wide, welcoming petals for an unhurried pause.',
  'single-breath': 'Minimalist rings spaced for slow inhaling and exhaling as you fill each band.',
  'jasmine-whisper': 'Delicate night-blooming jasmine contours with generous space to rest your eyes.',
  moonrise: 'Luminous lunar arcs and soft scallops echoing a peaceful twilight horizon.',
  'bodhi-leaf': 'Inspired by the sacred Bo tree leaf, with broad, sheltering curves for a calm breath.',
  'crescent-tide': 'Gentle lunar crescents orbiting a still center like calm evening tides.',
  'pebble-ripples': 'Rhythmic chevrons and quiet bands expanding outward like ripples from a stone.',
  'frangipani-bloom': 'Soft temple-flower teardrops arranged in wide, unhurried botanical symmetry.',
  'horizon-calm': 'Clean horizon bands crowned with soft waves for an unhurried, five-minute exhale.',
  'sunlit-petal': 'Warm morning rays opening outward from a gentle solar core.',
  'cinnamon-blossom': 'Delicate spice-island blooms shaped with broad, welcoming petals.',
  'moss-garden': 'Soft garden stonework and rounded moss arcs for quiet grounding.',

  // Balanced
  'morning-bloom': 'Layered garden petals opening in balanced rhythm, ideal for a ten-minute reset.',
  'sandakada-pahana': 'Inspired by ancient Sri Lankan moonstones, with rhythmic lotus and flame-like bands.',
  'golden-ratio': 'Interlocking diamonds and harmonic arcs tuned to a naturally soothing proportion.',
  solstice: 'Warm solar rays alternating with quiet shadow pockets in steady radial balance.',
  'still-water': 'Clean terraced rings that mirror the serene symmetry of a windless lake.',
  'fern-wheel': 'Unfurling woodland fronds arranged in a gentle botanical wheel.',
  'kandyan-liyawel': 'Flowing Kandyan vine-and-lotus rhythms crafted for steady, meditative coloring.',
  'vesica-calm': 'Overlapping sacred lenses forming a tranquil geometric sanctuary.',
  'temple-torana': 'Pointed ogee temple arches and pearl beads framing a serene lotus sanctuary.',
  'ember-chevron': 'Interlocking chevrons and diamonds pulsing gently outward in warm geometric harmony.',
  'eclipse-halo': 'Lunar crescent crowns and soft solar rays balanced around a quiet center.',
  'monsoon-drops': 'Delicate teardrop leaves catching the first cool drops of a tropical rain.',
  'stone-zen': 'Raked sand geometry and quiet terraced bands inspired by stillness gardens.',
  'mihintale-steps': 'Tiered temple crowns and graceful arches echoing the tranquil ascent of Mihintale.',
  'prism-weave': 'Interlaced geometric facets that catch color like hand-cut stained glass.',
  'helios-wheel': 'Radiant solar flares balanced by cool lunar crescents along a golden wheel.',

  // Intricate
  'stained-glass-lotus': 'Luminous cathedral-like botanical chambers waiting for rich, jewel-toned fills.',
  'sigiriya-lotus': 'Fine lotus filigree honoring the fresco gardens and water pavilions of Sigiriya.',
  'sri-yantra-echo': 'Nested triangles and harmonic lenses inviting deep concentration and inner stillness.',
  starfield: 'A constellation of faceted points and tiny celestial beads across a night wheel.',
  'banyan-shade': 'Dense canopy layers of overlapping leaves and sheltered botanical alcoves.',
  'pethikada-bloom': 'Traditional Sri Lankan temple-cloth floral borders woven into an intricate mandala.',
  'aurora-wheel': 'Sweeping ribbons of polar light captured in finely divided radial arcs.',
  'open-sky': 'Crisp architectural rings subdivided into hundreds of crisp, airy facets.',
  'kandy-esala': 'Ceremonial Kandyan arches, flame chevrons, and pearl borders woven for deep focus.',
  'sacred-torus': 'Layered geometric chevrons, lenses, and diamonds echoing a living torus field.',
  'lunar-chronicle': 'Phases of the moon ringed by fine stardust beads and celestial ogee arches.',
  'dewdrop-canopy': 'Cascading teardrop petals and scalloped fronds arranged in lush botanical symmetry.',
  'galle-lace': 'Inspired by intricate Beeralu bobbin lace of coastal Galle, woven in fine radial filigree.',
  'harmonic-lattice': 'A luminous geometric web of woven diamonds and resonant arcs.',
  'equinox-corona': 'A radiant solar corona ringed by eclipse arcs and finely beaded starlight.',
  'quiet-pavilion': 'Crisp architectural symmetry and airy negative space for calm, steady focus.',

  // Deep Focus
  'anuradhapura-moonstone': 'An heirloom-scale moonstone mandala with intricate concentric carvings meant for zooming in.',
  'thousand-petals': 'A Sahasrara-inspired lotus of cascading inner and outer petals for unhurried immersion.',
  'metatrons-hush': 'Sacred geometric lattices and crystalline star chambers for prolonged mindful focus.',
  'nebula-garden': 'Expansive cosmic dust rings and star clusters unfolding across twenty-fold symmetry.',
  'polonnaruwa-wheel': 'Inspired by the stone lotus baths and carved friezes of ancient Polonnaruwa.',
  'dalada-halo': 'A ceremonial halo of fine petals, scallops, and pearl beads crafted for deep stillness.',
  'cathedral-rose': 'A grand rose-window mandala of finely leaded tracery and radiant symmetry.',
  'midnight-orchard': 'Lush nocturnal blooms layered with delicate seeds and filigree for long quiet evenings.',
  'ruwanwelisaya-halo': 'A monumental mandala of temple arches, sacred teardrops, flame chevrons, and pearl tiers.',
  'constellation-vault': 'Hundreds of crescent chambers, star spikes, and cosmic beads crafted for deep immersion.',
  'labyrinth-bloom': 'Dense chevron corridors and faceted diamonds inviting slow, meditative zooming.',
  'rainforest-crown': 'An intricate canopy of teardrops, scalloped ferns, and arched blossoms for long quiet sessions.',
  'kelaniya-lotus': 'A ceremonial tapestry of temple crowns, lotus tiers, and sacred pearl garlands.',
  'supernova-rose': 'Hundreds of radiant solar rays and lunar orbs unfolding into deep cosmic stillness.',
  'crystal-cathedral': 'A dense stained-glass vault of woven lattices and pointed chambers made for zooming in.',
  'bamboo-sanctuary': 'Woven garden trellises layered with drooping leaves and blossoms for prolonged relaxation.',
};

export function getArtworkDetail(id: string, category: Category, collectionId?: string): ArtworkDetail {
  const sc = (collectionId ? COLLECTION_SOUNDSCAPE[collectionId] : undefined) ?? CATEGORY_SOUNDSCAPE[category];
  return {
    description: DESCRIPTIONS[id] ?? 'A balanced radial mandala crafted for slow, mindful coloring.',
    soundscape: sc.id,
    soundscapeName: sc.name,
  };
}
