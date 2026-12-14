export type AppThemeId =
  | 'engineering_dark'
  | 'blueprint_navy'
  | 'cad_light'
  | 'warm_paper'
  | 'submerged_era'
  | 'particle_flow'
  | 'matilda_3d'
  | 'terrarium_orb'
  | 'aurora_glass'
  | 'underwave'
  | 'cyberdeck_2077'
  | 'minecraft'
  | 'minecraft_fireplace'
  | 'blockworld'
  | 'v2'
  | 'v2_dark';

export type FontFamilyId =
  | 'arial'
  | 'arnie'
  | 'inter'
  | 'plus_jakarta'
  | 'roboto'
  | 'poppins'
  | 'nunito'
  | 'quicksand'
  | 'chakra_petch'
  | 'pixelify_sans'
  | 'silkscreen'
  | 'jetbrains_mono';

export type FontSizeId = 'small' | 'medium' | 'large' | 'xlarge';

export interface ThemeConfig {
  id: AppThemeId;
  name: string;
  description: string;
  accentName: string;
  category: 'dark' | 'light';
  bgPage: string;
  bgCard: string;
  bgCardSubtle: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentHover: string;
  accentText: string;
  accentBadge: string;
  gridStyle: string;
}

export const THEME_CONFIGS: Record<AppThemeId, ThemeConfig> = {
  engineering_dark: {
    id: 'engineering_dark',
    name: 'Engineering Slate',
    description: 'Original dark drafting workspace with crisp amber highlights.',
    accentName: 'Blueprint Amber',
    category: 'dark',
    bgPage: '#0b1120',
    bgCard: '#0f172a',
    bgCardSubtle: '#162033',
    border: '#1e293b',
    textPrimary: '#f8fafc',
    textSecondary: '#cbd5e1',
    textMuted: '#94a3b8',
    accent: '#f59e0b',
    accentHover: '#d97706',
    accentText: '#0f172a',
    accentBadge: 'rgba(245, 158, 11, 0.16)',
    gridStyle: 'rgba(56, 189, 248, 0.06)',
  },
  blueprint_navy: {
    id: 'blueprint_navy',
    name: 'Cobalt Blueprint',
    description: 'Deep drafting blue surface with luminous cyan technical lines.',
    accentName: 'Drafting Cyan',
    category: 'dark',
    bgPage: '#061224',
    bgCard: '#0a1c36',
    bgCardSubtle: '#102749',
    border: '#1d3b66',
    textPrimary: '#f0f9ff',
    textSecondary: '#bae6fd',
    textMuted: '#7dd3fc',
    accent: '#38bdf8',
    accentHover: '#0284c7',
    accentText: '#082f49',
    accentBadge: 'rgba(56, 189, 248, 0.18)',
    gridStyle: 'rgba(56, 189, 248, 0.12)',
  },
  cad_light: {
    id: 'cad_light',
    name: 'Architectural Paper',
    description: 'High-contrast daylight CAD sheet for bright study environments.',
    accentName: 'Cobalt Ink',
    category: 'light',
    bgPage: '#f1f5f9',
    bgCard: '#ffffff',
    bgCardSubtle: '#e2e8f0',
    border: '#cbd5e1',
    textPrimary: '#0f172a',
    textSecondary: '#334155',
    textMuted: '#64748b',
    accent: '#0284c7',
    accentHover: '#0369a1',
    accentText: '#ffffff',
    accentBadge: 'rgba(2, 132, 199, 0.12)',
    gridStyle: 'rgba(15, 23, 42, 0.06)',
  },
  warm_paper: {
    id: 'warm_paper',
    name: 'Vellum Drafting Sheet',
    description: 'Soft warm cream paper tone designed for long exam reading.',
    accentName: 'Burnt Ochre',
    category: 'light',
    bgPage: '#f8f5ee',
    bgCard: '#fffdf8',
    bgCardSubtle: '#f0eadc',
    border: '#dfd5c0',
    textPrimary: '#1c1917',
    textSecondary: '#44403c',
    textMuted: '#78716c',
    accent: '#b45309',
    accentHover: '#92400e',
    accentText: '#ffffff',
    accentBadge: 'rgba(180, 83, 9, 0.12)',
    gridStyle: 'rgba(120, 113, 108, 0.08)',
  },
  submerged_era: {
    id: 'submerged_era',
    name: 'Submerged Era 3D',
    description: 'Interactive underwater 3D diorama with bioluminescent teal tones.',
    accentName: 'Abyssal Mint',
    category: 'dark',
    bgPage: '#041418',
    bgCard: '#082026',
    bgCardSubtle: '#0d2d35',
    border: '#164e59',
    textPrimary: '#ecfeff',
    textSecondary: '#a5f3fc',
    textMuted: '#67e8f9',
    accent: '#38d9a9',
    accentHover: '#20c997',
    accentText: '#042f2e',
    accentBadge: 'rgba(56, 217, 169, 0.18)',
    gridStyle: 'rgba(56, 217, 169, 0.08)',
  },
  particle_flow: {
    id: 'particle_flow',
    name: 'Particle Field 3D',
    description: 'Reactive 3D particle system with dynamic dual-color atmosphere.',
    accentName: 'Ion Sky',
    category: 'dark',
    bgPage: '#040714',
    bgCard: '#0c1228',
    bgCardSubtle: '#141d3d',
    border: '#23315e',
    textPrimary: '#f8fafc',
    textSecondary: '#cbd5e1',
    textMuted: '#94a3b8',
    accent: '#38bdf8',
    accentHover: '#0ea5e9',
    accentText: '#041226',
    accentBadge: 'rgba(56, 189, 248, 0.2)',
    gridStyle: 'rgba(56, 189, 248, 0.08)',
  },
  matilda_3d: {
    id: 'matilda_3d',
    name: 'Matilda 3D Studio',
    description: 'Warm coral & twilight 3D studio scene.',
    accentName: 'Terracotta Coral',
    category: 'dark',
    bgPage: '#160f16',
    bgCard: '#221822',
    bgCardSubtle: '#2f212f',
    border: '#493349',
    textPrimary: '#fdf2f8',
    textSecondary: '#fbcfe8',
    textMuted: '#d8b4fe',
    accent: '#e07a68',
    accentHover: '#cf6452',
    accentText: '#1c0c0a',
    accentBadge: 'rgba(224, 122, 104, 0.2)',
    gridStyle: 'rgba(224, 122, 104, 0.08)',
  },
  terrarium_orb: {
    id: 'terrarium_orb',
    name: 'Terrarium Orb 3D',
    description: 'Floating botanical glass orb with calm emerald highlights.',
    accentName: 'Moss Emerald',
    category: 'dark',
    bgPage: '#06140f',
    bgCard: '#0c221a',
    bgCardSubtle: '#133126',
    border: '#1e4d3c',
    textPrimary: '#ecfdf5',
    textSecondary: '#a7f3d0',
    textMuted: '#6ee7b7',
    accent: '#10b981',
    accentHover: '#059669',
    accentText: '#022c22',
    accentBadge: 'rgba(16, 185, 129, 0.18)',
    gridStyle: 'rgba(16, 185, 129, 0.08)',
  },
  aurora_glass: {
    id: 'aurora_glass',
    name: 'Aurora 3D Glass',
    description: 'Northern lights spatial backdrop with frosted dark indigo panels.',
    accentName: 'Aurora Violet',
    category: 'dark',
    bgPage: '#070919',
    bgCard: '#0f1330',
    bgCardSubtle: '#181e47',
    border: '#2c3573',
    textPrimary: '#eef2ff',
    textSecondary: '#c7d2fe',
    textMuted: '#818cf8',
    accent: '#818cf8',
    accentHover: '#6366f1',
    accentText: '#0f172a',
    accentBadge: 'rgba(129, 140, 248, 0.2)',
    gridStyle: 'rgba(129, 140, 248, 0.08)',
  },
  underwave: {
    id: 'underwave',
    name: 'Underwave GX',
    description: 'Crimson trace circuits and nocturnal neon drift.',
    accentName: 'GX Crimson',
    category: 'dark',
    bgPage: '#09060e',
    bgCard: '#130c1c',
    bgCardSubtle: '#1e122b',
    border: '#3b1b3e',
    textPrimary: '#fff1f2',
    textSecondary: '#fecdd3',
    textMuted: '#fda4af',
    accent: '#fa1e4e',
    accentHover: '#e11d48',
    accentText: '#ffffff',
    accentBadge: 'rgba(250, 30, 78, 0.2)',
    gridStyle: 'rgba(250, 30, 78, 0.09)',
  },
  cyberdeck_2077: {
    id: 'cyberdeck_2077',
    name: 'Cyberdeck 2077',
    description: 'Animated wallpaper, matrix cascade, and reactive synth audio.',
    accentName: 'Night City Yellow',
    category: 'dark',
    bgPage: '#08090d',
    bgCard: '#11141c',
    bgCardSubtle: '#191e2b',
    border: '#353c24',
    textPrimary: '#fefce8',
    textSecondary: '#fef08a',
    textMuted: '#a3e635',
    accent: '#eaea22',
    accentHover: '#d4d417',
    accentText: '#09090b',
    accentBadge: 'rgba(234, 234, 34, 0.18)',
    gridStyle: 'rgba(234, 234, 34, 0.08)',
  },
  minecraft: {
    id: 'minecraft',
    name: 'Minecraft GX',
    description: 'Block-crafted Overworld & Deepslate Opera GX mod bundled in the repo with pixel backdrop and reactive audio.',
    accentName: 'Creeper Emerald',
    category: 'dark',
    bgPage: '#0c110d',
    bgCard: '#141c15',
    bgCardSubtle: '#1c271d',
    border: '#324a34',
    textPrimary: '#f2f7f2',
    textSecondary: '#c7d9c7',
    textMuted: '#8ba68e',
    accent: '#52c445',
    accentHover: '#3ea332',
    accentText: '#071406',
    accentBadge: 'rgba(82, 196, 69, 0.18)',
    gridStyle: 'rgba(82, 196, 69, 0.08)',
  },
  minecraft_fireplace: {
    id: 'minecraft_fireplace',
    name: 'Minecraft Sound: Fireplace',
    description: "Port of Starmt19's Opera GX sound mod — a voxel spruce cabin with a lit brick hearth, mantle candles and a sleeping orange fox.",
    accentName: 'Hearth Ember',
    category: 'dark',
    bgPage: '#100b08',
    bgCard: '#1a120d',
    bgCardSubtle: '#241912',
    border: '#4a3222',
    textPrimary: '#fdf6ec',
    textSecondary: '#e7d2bd',
    textMuted: '#b6977b',
    accent: '#f59e0b',
    accentHover: '#d97706',
    accentText: '#140b04',
    accentBadge: 'rgba(245, 158, 11, 0.2)',
    gridStyle: 'rgba(245, 158, 11, 0.08)',
  },
  blockworld: {
    id: 'blockworld',
    name: 'Blockworld Voxel',
    description: 'A blocky night landscape with square panels, hard bevels and grass-green light.',
    accentName: 'Grass Block',
    category: 'dark',
    bgPage: '#07071a',
    bgCard: 'rgba(18, 16, 42, 0.9)',
    bgCardSubtle: 'rgba(27, 24, 64, 0.92)',
    border: '#3a3170',
    textPrimary: '#f4f2ff',
    textSecondary: '#c9c4ea',
    textMuted: '#8f88bd',
    accent: '#7ed94a',
    accentHover: '#66c236',
    accentText: '#0b1a04',
    accentBadge: 'rgba(126, 217, 74, 0.16)',
    gridStyle: 'rgba(139, 92, 246, 0.10)',
  },
  v2: {
    id: 'v2',
    name: 'Fluent 2 Daylight',
    description: 'Frosted acrylic daylight skin with 2.5D pointer tilt and sheen.',
    accentName: 'Fluent Azure',
    category: 'light',
    bgPage: '#eef4fb',
    bgCard: '#ffffff',
    bgCardSubtle: '#e6eff9',
    border: '#c7d9ee',
    textPrimary: '#0f172a',
    textSecondary: '#334155',
    textMuted: '#64748b',
    accent: '#0f6cbd',
    accentHover: '#115ea3',
    accentText: '#ffffff',
    accentBadge: 'rgba(15, 108, 189, 0.14)',
    gridStyle: 'rgba(15, 108, 189, 0.06)',
  },
  v2_dark: {
    id: 'v2_dark',
    name: 'Fluent 2 Mica Dark',
    description: 'Dark translucent mica surfaces with tunable blur, tilt, and gradient.',
    accentName: 'Fluent Sky',
    category: 'dark',
    bgPage: '#09111e',
    bgCard: '#101c2f',
    bgCardSubtle: '#162640',
    border: '#253b5e',
    textPrimary: '#f8fafc',
    textSecondary: '#cbd5e1',
    textMuted: '#94a3b8',
    accent: '#479ef5',
    accentHover: '#2886de',
    accentText: '#041427',
    accentBadge: 'rgba(71, 158, 245, 0.2)',
    gridStyle: 'rgba(71, 158, 245, 0.08)',
  },
};

export const THEME_LIST: ThemeConfig[] = Object.values(THEME_CONFIGS);

export interface FontOption {
  id: FontFamilyId;
  name: string;
  category: string;
  description: string;
  sample: string;
  familyCss: string;
}

export const FONT_OPTIONS: FontOption[] = [
  {
    id: 'arial',
    name: 'Arial Standard',
    category: 'Sans-Serif',
    description: 'Clean universal sans-serif matching printed PRC exam booklets.',
    sample: 'Determine the ultimate moment capacity Mu of the reinforced concrete beam.',
    familyCss: 'Arial, "Helvetica Neue", Helvetica, sans-serif',
  },
  {
    id: 'arnie',
    name: 'Arnie Drafting Hand',
    category: 'Handwritten',
    description: 'Warm engineering lettering style used for section headers and titles.',
    sample: 'Situation 1 — A simply supported beam carries a uniform load w.',
    familyCss: '"Architects Daughter", "Plus Jakarta Sans", sans-serif',
  },
  {
    id: 'inter',
    name: 'Inter UI',
    category: 'Modern Sans',
    description: 'Neutral geometric sans tuned for long reading sessions and tables.',
    sample: 'Factor of safety against overturning shall not be less than 2.0.',
    familyCss: 'Inter, system-ui, -apple-system, sans-serif',
  },
  {
    id: 'plus_jakarta',
    name: 'Plus Jakarta Sans',
    category: 'Modern Sans',
    description: 'Balanced contemporary humanist sans with open counters.',
    sample: 'Compute the discharge Q through the trapezoidal open channel.',
    familyCss: '"Plus Jakarta Sans", Inter, sans-serif',
  },
  {
    id: 'roboto',
    name: 'Roboto',
    category: 'Neo-Grotesque',
    description: 'Crisp Android & web standard with clear numeral distinction.',
    sample: 'Soil unit weight γ = 18.6 kN/m³, friction angle φ = 32°.',
    familyCss: 'Roboto, Arial, sans-serif',
  },
  {
    id: 'poppins',
    name: 'Poppins',
    category: 'Geometric',
    description: 'Friendly rounded geometric forms for crisp card headings.',
    sample: 'Find the azimuth of line AB from the closed traverse bearings.',
    familyCss: 'Poppins, Arial, sans-serif',
  },
  {
    id: 'nunito',
    name: 'Nunito',
    category: 'Rounded Sans',
    description: 'Soft rounded terminals reducing visual fatigue during marathons.',
    sample: 'Check shear capacity Vc + Vs against factored shear Vu.',
    familyCss: 'Nunito, Arial, sans-serif',
  },
  {
    id: 'quicksand',
    name: 'Quicksand',
    category: 'Display Sans',
    description: 'Light airy geometric proportions for calm focus.',
    sample: 'Evaluate the definite integral from x = 0 to x = 4.',
    familyCss: 'Quicksand, Arial, sans-serif',
  },
  {
    id: 'chakra_petch',
    name: 'Chakra Petch',
    category: 'Technical',
    description: 'Square-chamfered cybernetic typeface matching CAD & Cyberdeck skins.',
    sample: 'STRESS σ = P/A + My/I ≤ 0.60 Fy',
    familyCss: '"Chakra Petch", sans-serif',
  },
  {
    id: 'pixelify_sans',
    name: 'Pixelify Sans (Minecraft)',
    category: 'Voxel Display',
    description: 'Crisp square-pixel typography crafted to match the Minecraft Opera GX mod.',
    sample: 'LVL 64 · Solve 25 MSTC items before sunset.',
    familyCss: '"Pixelify Sans", "Plus Jakarta Sans", sans-serif',
  },
  {
    id: 'silkscreen',
    name: 'Silkscreen Pixel',
    category: 'Pixel',
    description: 'Blocky pixel lettering taken from the Blockworld theme — wide, so give it room.',
    sample: 'SITUATION 3 — FIND THE ULTIMATE MOMENT MU',
    familyCss: '"Silkscreen", "Chakra Petch", sans-serif',
  },
  {
    id: 'jetbrains_mono',
    name: 'JetBrains Mono',
    category: 'Monospace',
    description: 'Tabular fixed-width font for aligned coordinates and equations.',
    sample: 'N = 142.85 kN | E = 200,000 MPa | L = 6.00 m',
    familyCss: '"JetBrains Mono", ui-monospace, monospace',
  },
];

export interface FontSizeOption {
  id: FontSizeId;
  name: string;
  scalePercent: number;
}

export const FONT_SIZE_OPTIONS: FontSizeOption[] = [
  { id: 'small', name: 'Compact', scalePercent: 88 },
  { id: 'medium', name: 'Standard', scalePercent: 100 },
  { id: 'large', name: 'Comfortable', scalePercent: 112 },
  { id: 'xlarge', name: 'High Visibility', scalePercent: 125 },
];
