import type {
  CharacterDef,
  CharacterId,
  CharacterStats,
  CosmeticTrailDef,
  GltfCatalogEntry,
  HoverboardDef,
  PetDef,
  SkinDef,
} from './types';

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'runner',
    name: 'Kai "Dash" Mercer',
    role: 'Street Sprinter',
    tagline: 'Atlet parkour cepat dengan keseimbangan kecepatan & magnet koin.',
    price: 0,
    modelFile: 'player.glb',
    baseStats: { speed: 78, jump: 76, magnet: 70, luck: 72 },
    primaryHex: '#0EA5E9',
    secondaryHex: '#0F172A',
    accentHex: '#F97316',
  },
  {
    id: 'ninja',
    name: 'Kurogane Ryu',
    role: 'Shadow Acrobat',
    tagline: 'Master lompatan tinggi & gulungan gesit menembus rintangan sempit.',
    price: 1200,
    modelFile: 'ninja.glb',
    baseStats: { speed: 84, jump: 94, magnet: 68, luck: 80 },
    primaryHex: '#6366F1',
    secondaryHex: '#111827',
    accentHex: '#EC4899',
  },
  {
    id: 'robot',
    name: 'Aegis MK-IV',
    role: 'Cybernetic Titan',
    tagline: 'Unit android bermagnet koin ekstrem & stabilitas kecepatan penuh.',
    price: 2400,
    modelFile: 'robot.glb',
    baseStats: { speed: 92, jump: 74, magnet: 96, luck: 88 },
    primaryHex: '#10B981',
    secondaryHex: '#1E293B',
    accentHex: '#38BDF8',
  },
  {
    id: 'fictor',
    name: 'Fictor',
    role: 'Street Rebel',
    tagline: 'Model blocky gaya Roblox berjaket FICTOR hitam, ripped jeans, rambut ungu-merah bergoyang & rantai silver.',
    price: 0,
    modelFile: 'character_fictor.glb',
    baseStats: { speed: 88, jump: 86, magnet: 82, luck: 90 },
    primaryHex: '#141418',
    secondaryHex: '#3B6EA5',
    accentHex: '#9333EA',
  },
  {
    id: 'anime',
    name: 'Sora Kazuki',
    role: 'Anime Striker',
    tagline: 'Model cel-shaded anime bermata tajam, rambut runcing biru-emas & jubah petarung dinamis.',
    price: 0,
    modelFile: 'anime_hero.glb',
    baseStats: { speed: 90, jump: 95, magnet: 80, luck: 88 },
    primaryHex: '#2563EB',
    secondaryHex: '#0F172A',
    accentHex: '#FACC15',
  },
  {
    id: 'roblox',
    name: 'BloxRunner',
    role: 'Roblox Obby',
    tagline: 'Karakter blocky gaya Roblox ikonik untuk parkur 3D Obby Level 1-50 & Subway Surf.',
    price: 0,
    modelFile: 'roblox_char.glb',
    baseStats: { speed: 84, jump: 92, magnet: 78, luck: 85 },
    primaryHex: '#EF4444',
    secondaryHex: '#1D4ED8',
    accentHex: '#FACC15',
  },
  {
    id: 'spider',
    name: 'Spider-Hero',
    role: 'Web Avenger',
    tagline: 'Pahlawan berkekuatan jaring laba-laba merah-biru dengan tembakan jaring & lompatan super!',
    price: 0,
    modelFile: 'spider_hero.glb',
    baseStats: { speed: 95, jump: 96, magnet: 88, luck: 92 },
    primaryHex: '#DC2626',
    secondaryHex: '#1D4ED8',
    accentHex: '#F8FAFC',
  },
];

export const SKINS: SkinDef[] = [
  {
    id: 'runner_default',
    characterId: 'runner',
    name: 'Cobalt Jacket',
    price: 0,
    primaryHex: '#0EA5E9',
    secondaryHex: '#0F172A',
    accentHex: '#F97316',
    description: 'Jaket lari urban biru elektrik & aksen oranye.',
  },
  {
    id: 'runner_solar',
    characterId: 'runner',
    name: 'Solar Flare',
    price: 650,
    primaryHex: '#F59E0B',
    secondaryHex: '#18181B',
    accentHex: '#FEF08A',
    description: 'Setelan emas-oranye edisi grand prix siang hari.',
  },
  {
    id: 'runner_crimson',
    characterId: 'runner',
    name: 'Crimson Nitro',
    price: 1100,
    primaryHex: '#EF4444',
    secondaryHex: '#09090B',
    accentHex: '#38BDF8',
    description: 'Seragam karbon merah balap berkecepatan tinggi.',
  },
  {
    id: 'ninja_default',
    characterId: 'ninja',
    name: 'Midnight Shinobi',
    price: 0,
    primaryHex: '#6366F1',
    secondaryHex: '#111827',
    accentHex: '#EC4899',
    description: 'Jubah malam indigo dengan syal neon magenta.',
  },
  {
    id: 'ninja_ivory',
    characterId: 'ninja',
    name: 'White Ronin',
    price: 900,
    primaryHex: '#E2E8F0',
    secondaryHex: '#1E293B',
    accentHex: '#06B6D4',
    description: 'Armor shinobi putih salju dengan bilah biru kristal.',
  },
  {
    id: 'robot_default',
    characterId: 'robot',
    name: 'Emerald Core',
    price: 0,
    primaryHex: '#10B981',
    secondaryHex: '#1E293B',
    accentHex: '#38BDF8',
    description: 'Sasis titanium dengan reaktor inti zamrud.',
  },
  {
    id: 'robot_obsidian',
    characterId: 'robot',
    name: 'Obsidian Mecha',
    price: 1400,
    primaryHex: '#F43F5E',
    secondaryHex: '#0F172A',
    accentHex: '#FBBF24',
    description: 'Pelindung gelap tempur dengan inti laser merah.',
  },
  {
    id: 'fictor_default',
    characterId: 'fictor',
    name: 'Fictor Original',
    price: 0,
    primaryHex: '#141418',
    secondaryHex: '#3B6EA5',
    accentHex: '#9333EA',
    description: 'Jaket hitam FICTOR stripe merah-hijau, ripped jeans, rambut ungu-merah & boots.',
  },
  {
    id: 'fictor_crimson',
    characterId: 'fictor',
    name: 'Crimson Rebel',
    price: 950,
    primaryHex: '#1F1218',
    secondaryHex: '#1E293B',
    accentHex: '#EF4444',
    description: 'Edisi malam jaket gelap dengan aksen merah menyala & jeans gelap.',
  },
  {
    id: 'anime_default',
    characterId: 'anime',
    name: 'Azure Shonen',
    price: 0,
    primaryHex: '#2563EB',
    secondaryHex: '#0F172A',
    accentHex: '#FACC15',
    description: 'Jaket anime biru dengan syal emas & rambut cel-shaded tajam.',
  },
  {
    id: 'anime_sakura',
    characterId: 'anime',
    name: 'Sakura Blade',
    price: 850,
    primaryHex: '#EC4899',
    secondaryHex: '#1E1B4B',
    accentHex: '#67E8F9',
    description: 'Setelan anime merah muda sakura dengan efek cel cyan.',
  },
  {
    id: 'roblox_default',
    characterId: 'roblox',
    name: 'Classic Noob Hero',
    price: 0,
    primaryHex: '#2563EB',
    secondaryHex: '#16A34A',
    accentHex: '#FACC15',
    description: 'Tampilan blocky klasik kuning-biru-hijau ikonik Obby Parkour.',
  },
  {
    id: 'roblox_street',
    characterId: 'roblox',
    name: 'Red Hoodie Blox',
    price: 700,
    primaryHex: '#EF4444',
    secondaryHex: '#1E293B',
    accentHex: '#F8FAFC',
    description: 'Karakter Roblox hoodie merah jalanan dengan topi hitam.',
  },
  {
    id: 'roblox_dragon',
    characterId: 'roblox',
    name: 'Dragon Master',
    price: 1200,
    primaryHex: '#7F1D1D',
    secondaryHex: '#0F172A',
    accentHex: '#F59E0B',
    description: 'Armor sisik naga merah-emas terinspirasi bos Master Naga Roblox.',
  },
  {
    id: 'fictor_sultan',
    characterId: 'fictor',
    name: 'Sultan Kota',
    price: 1500,
    primaryHex: '#FACC15',
    secondaryHex: '#18181B',
    accentHex: '#38BDF8',
    description: 'Setelan emas sultan paling mencolok di Downtown Kota 3D.',
  },
  {
    id: 'fictor_gamer',
    characterId: 'fictor',
    name: 'Street Gamer',
    price: 600,
    primaryHex: '#10B981',
    secondaryHex: '#0F172A',
    accentHex: '#A855F7',
    description: 'Hoodie neon hijau-ungu buat nongkrong & joget di Grove Street.',
  },
  {
    id: 'spider_default',
    characterId: 'spider',
    name: 'Spider Merah-Biru',
    price: 0,
    primaryHex: '#DC2626',
    secondaryHex: '#1D4ED8',
    accentHex: '#F8FAFC',
    description: 'Kostum klasik merah-biru dengan pola jaring hitam & lensa putih tajam.',
  },
  {
    id: 'spider_shadow',
    characterId: 'spider',
    name: 'Spider Bayangan',
    price: 900,
    primaryHex: '#0F172A',
    secondaryHex: '#1E293B',
    accentHex: '#F8FAFC',
    description: 'Kostum hitam symbiote misterius dengan jaring perak berkilau.',
  },
  {
    id: 'spider_gold',
    characterId: 'spider',
    name: 'Spider Emas',
    price: 1600,
    primaryHex: '#B91C1C',
    secondaryHex: '#FACC15',
    accentHex: '#FEF08A',
    description: 'Kostum armor merah-emas bertenaga tinggi untuk melawan Master Naga.',
  },
  {
    id: 'spider_cyber',
    characterId: 'spider',
    name: 'Spider Cyber Neon',
    price: 1100,
    primaryHex: '#0284C7',
    secondaryHex: '#0F172A',
    accentHex: '#38BDF8',
    description: 'Setelan futuristik biru neon dengan peluncur jaring plasma.',
  },
];

export const HOVERBOARDS: HoverboardDef[] = [
  {
    id: 'board_sky',
    name: 'Skyline Glider',
    price: 0,
    speedBonusPct: 8,
    primaryHex: '#38BDF8',
    glowHex: '#0EA5E9',
    description: 'Hoverboard standar anti-benturan pertama.',
  },
  {
    id: 'board_magma',
    name: 'Magma Thruster',
    price: 750,
    speedBonusPct: 14,
    primaryHex: '#F97316',
    glowHex: '#EF4444',
    description: 'Papan jet pendorong api dengan akselerasi tinggi.',
  },
  {
    id: 'board_cyber',
    name: 'Cyber Pulse X',
    price: 1400,
    speedBonusPct: 20,
    primaryHex: '#A855F7',
    glowHex: '#EC4899',
    description: 'Hoverboard plasma ganda untuk mode Cyberpunk & Space.',
  },
  {
    id: 'board_gold',
    name: 'Apex Sovereign',
    price: 2500,
    speedBonusPct: 28,
    primaryHex: '#FACC15',
    glowHex: '#FEF08A',
    description: 'Papan juara berlapis emas dengan daya dorong maksimal.',
  },
];

export const PETS: PetDef[] = [
  {
    id: 'pet_pup',
    name: 'Sparky Drone',
    species: 'drone_pup',
    price: 500,
    buffType: 'coin_magnet',
    buffLabel: 'Jangkauan Magnet',
    baseBuffPct: 15,
    primaryHex: '#38BDF8',
    accentHex: '#FDE047',
  },
  {
    id: 'pet_fox',
    name: 'Kitsune Volt',
    species: 'cyber_fox',
    price: 1200,
    buffType: 'coin_bonus',
    buffLabel: 'Bonus Koin',
    baseBuffPct: 18,
    primaryHex: '#F97316',
    accentHex: '#FFF7ED',
  },
  {
    id: 'pet_owl',
    name: 'Astro Owl',
    species: 'astro_owl',
    price: 1600,
    buffType: 'xp_bonus',
    buffLabel: 'Bonus XP',
    baseBuffPct: 20,
    primaryHex: '#A855F7',
    accentHex: '#67E8F9',
  },
  {
    id: 'pet_cub',
    name: 'Frost Cub',
    species: 'ice_cub',
    price: 2100,
    buffType: 'luck_bonus',
    buffLabel: 'Bonus Skor & Lucky Drop',
    baseBuffPct: 22,
    primaryHex: '#E0F2FE',
    accentHex: '#0284C7',
  },
];

export const COSMETIC_TRAILS: CosmeticTrailDef[] = [
  {
    id: 'trail_cyan',
    name: 'Aero Stream',
    price: 0,
    trailHex: '#38BDF8',
    description: 'Jejak angin biru jernih.',
  },
  {
    id: 'trail_plasma',
    name: 'Plasma Violet',
    price: 600,
    trailHex: '#C084FC',
    description: 'Jejak energi ungu kosmik.',
  },
  {
    id: 'trail_amber',
    name: 'Hyper Gold',
    price: 1100,
    trailHex: '#FBBF24',
    description: 'Jejak kilat keemasan saat sprint.',
  },
  {
    id: 'trail_emerald',
    name: 'Matrix Matrix',
    price: 1400,
    trailHex: '#34D399',
    description: 'Partikel digital zamrud.',
  },
];

export const GLTF_MODEL_CATALOG: GltfCatalogEntry[] = [
  { key: 'player', filename: 'player.glb', category: 'character', label: 'Runner Character' },
  { key: 'ninja', filename: 'ninja.glb', category: 'character', label: 'Ninja Character' },
  { key: 'robot', filename: 'robot.glb', category: 'character', label: 'Robot Character' },
  { key: 'fictor', filename: 'character_fictor.glb', category: 'character', label: 'Fictor Character' },
  { key: 'anime', filename: 'anime_hero.glb', category: 'character', label: 'Anime Character' },
  { key: 'roblox', filename: 'roblox_char.glb', category: 'character', label: 'Roblox Character' },
  { key: 'coin', filename: 'coin.glb', category: 'coin', label: 'Gold Coin' },
  { key: 'train', filename: 'train.glb', category: 'obstacle', label: 'Express Train' },
  { key: 'bus', filename: 'bus.glb', category: 'obstacle', label: 'City Bus' },
  { key: 'barrier', filename: 'barrier.glb', category: 'obstacle', label: 'Road Barrier' },
  { key: 'city', filename: 'city.glb', category: 'map', label: 'City Environment' },
  { key: 'desert', filename: 'desert.glb', category: 'map', label: 'Desert Environment' },
  { key: 'forest', filename: 'forest.glb', category: 'map', label: 'Forest Environment' },
];

export function getCharacterDef(id: CharacterId): CharacterDef {
  return CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];
}

export function getSkinDef(id: string): SkinDef {
  return SKINS.find((s) => s.id === id) || SKINS[0];
}

export function getHoverboardDef(id: string): HoverboardDef {
  return HOVERBOARDS.find((h) => h.id === id) || HOVERBOARDS[0];
}

export function getPetDef(id: string | null): PetDef | null {
  if (!id) return null;
  return PETS.find((p) => p.id === id) || null;
}

export function getTrailDef(id: string): CosmeticTrailDef {
  return COSMETIC_TRAILS.find((t) => t.id === id) || COSMETIC_TRAILS[0];
}

export function getComputedCharacterStats(id: CharacterId, level: number): CharacterStats {
  const base = getCharacterDef(id).baseStats;
  const bonus = Math.max(0, level - 1) * 3;
  return {
    speed: Math.min(100, base.speed + bonus),
    jump: Math.min(100, base.jump + bonus),
    magnet: Math.min(100, base.magnet + bonus),
    luck: Math.min(100, base.luck + bonus),
  };
}

export function getCharacterUpgradeCost(currentLevel: number): number {
  return 250 + currentLevel * 200;
}

export function getPetUpgradeCost(currentLevel: number): number {
  return 200 + currentLevel * 180;
}
