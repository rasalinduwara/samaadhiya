export interface WorldCollectionDef {
  id: string;
  country: string;
  title: string;
  culturalNote: string;
  accentColor: string;
  defaultPalette: readonly string[];
}

export const WORLD_COLLECTIONS: readonly WorldCollectionDef[] = [
  {
    id: 'sri-lanka',
    country: 'Sri Lanka',
    title: 'Lanka Heritage',
    culturalNote: 'Inspired by ancient Sri Lankan moonstones, still-pond water lotuses, and carved temple stone rings.',
    accentColor: '#C87A5B',
    defaultPalette: ['#C87A5B', '#D9A57B', '#7FA087', '#A65D48', '#E3C89A', '#5E4B3C'],
  },
  {
    id: 'japan',
    country: 'Japan',
    title: 'Japanese Harmony',
    culturalNote: 'Rooted in quiet sakura crests and traditional asanoha hemp-leaf lattice geometry.',
    accentColor: '#C98B8B',
    defaultPalette: ['#D9A7A7', '#8B9E8B', '#4A5A70', '#E6D8C3', '#B56D6D', '#6F7863'],
  },
  {
    id: 'morocco',
    country: 'Morocco',
    title: 'Moroccan Zellige',
    culturalNote: 'Echoing hand-cut courtyard tilework and interlocking geometric star mosaics from Marrakech.',
    accentColor: '#4E7A82',
    defaultPalette: ['#4E7A82', '#C9885B', '#D9B87A', '#2F4E5C', '#A85B45', '#E2D5BE'],
  },
  {
    id: 'india',
    country: 'India',
    title: 'Indian Kolam',
    culturalNote: 'Drawn from dawn doorstep rangoli blossoms and rhythmic woven kolam symmetry.',
    accentColor: '#C98A4B',
    defaultPalette: ['#C98A4B', '#B55D5B', '#7E9472', '#D9B77A', '#7A5B7A', '#E6D2B5'],
  },
  {
    id: 'mexico',
    country: 'Mexico',
    title: 'Mexican Talavera',
    culturalNote: 'Inspired by Puebla ceramic rosettes, warm terracotta clay, and folk botanical tilework.',
    accentColor: '#506D96',
    defaultPalette: ['#506D96', '#C87456', '#D9AD6A', '#6F9480', '#9E5346', '#E5D7BF'],
  },
  {
    id: 'greece',
    country: 'Greece',
    title: 'Aegean Geometry',
    culturalNote: 'Shaped by sun-washed Cycladic forms and classical stepped meander borders of the Aegean.',
    accentColor: '#5A7D9A',
    defaultPalette: ['#5A7D9A', '#89A5B8', '#C8B89A', '#3D5870', '#B58D6E', '#E6DFD3'],
  },
];
