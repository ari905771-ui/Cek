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
    id: 'spider',
    name: 'Spiderme',
    role: 'Pahlawan Utama Kota',
    tagline: 'Pahlawan utama berkekuatan jaring laba-laba Merah-Biru hasil perubahan Fictor (Geng Arie)!',
    price: 0,
    modelFile: 'spider_hero.glb',
    baseStats: { speed: 96, jump: 97, magnet: 88, luck: 94 },
    primaryHex: '#DC2626',
    secondaryHex: '#1D4ED8',
    accentHex: '#F8FAFC',
  },
  {
    id: 'fictor',
    name: 'Fictor (Geng Arie)',
    role: 'Ketua Geng Arie',
    tagline: 'Karakter utama Geng Arie berjaket custom ARIE hitam-emas sebelum berubah menjadi Spiderme!',
    price: 0,
    modelFile: 'character_fictor.glb',
    baseStats: { speed: 90, jump: 88, magnet: 84, luck: 92 },
    primaryHex: '#111827',
    secondaryHex: '#1E3A8A',
    accentHex: '#FACC15',
  },
  {
    id: 'roblox',
    name: 'Cten Amarta',
    role: 'Kapten Tameng Bintang',
    tagline: 'Pahlawan tameng bundar merah-putih-biru dengan jurus lempar tameng & komando kota.',
    price: 0,
    modelFile: 'roblox_char.glb',
    baseStats: { speed: 89, jump: 91, magnet: 82, luck: 90 },
    primaryHex: '#1D4ED8',
    secondaryHex: '#DC2626',
    accentHex: '#F8FAFC',
  },
  {
    id: 'runner',
    name: 'Hulek',
    role: 'Raksasa Hijau Pemecah Aspal',
    tagline: 'Titan otot hijau zamrud dengan celana sobek ungu & hantaman keras ke aspal kota!',
    price: 0,
    modelFile: 'player.glb',
    baseStats: { speed: 86, jump: 98, magnet: 76, luck: 84 },
    primaryHex: '#16A34A',
    secondaryHex: '#7E22CE',
    accentHex: '#4ADE80',
  },
  {
    id: 'robot',
    name: 'Ironion',
    role: 'Armor Reaktor Merah-Emas',
    tagline: 'Baju zirah logam merah-emas dengan reaktor dada biru bercahaya & pendorong jet!',
    price: 0,
    modelFile: 'robot.glb',
    baseStats: { speed: 95, jump: 92, magnet: 96, luck: 90 },
    primaryHex: '#B91C1C',
    secondaryHex: '#FACC15',
    accentHex: '#38BDF8',
  },
  {
    id: 'venom',
    name: 'Vidoom',
    role: 'Symbiote Hitam Ganas',
    tagline: 'Symbiote Vidoom hitam berlambang laba-laba putih raksasa & kekuatan tempur brutal.',
    price: 0,
    modelFile: 'venom_hero.glb',
    baseStats: { speed: 97, jump: 96, magnet: 90, luck: 94 },
    primaryHex: '#09090B',
    secondaryHex: '#1E1B4B',
    accentHex: '#F8FAFC',
  },
  {
    id: 'anime',
    name: 'Thoor',
    role: 'Dewa Petir Berjubah',
    tagline: 'Pahlawan petir berjubah merah & palu petir raksasa siap memukul geng ninja.',
    price: 0,
    modelFile: 'anime_hero.glb',
    baseStats: { speed: 91, jump: 94, magnet: 82, luck: 88 },
    primaryHex: '#1E293B',
    secondaryHex: '#DC2626',
    accentHex: '#38BDF8',
  },
  {
    id: 'ninja',
    name: 'Blak Panter',
    role: 'Ksatria Cakar Kinetik',
    tagline: 'Kostum hitam vibranium bertopeng telinga kucing & cakar energi ungu menyala.',
    price: 0,
    modelFile: 'ninja.glb',
    baseStats: { speed: 96, jump: 95, magnet: 84, luck: 90 },
    primaryHex: '#0F172A',
    secondaryHex: '#1E1B4B',
    accentHex: '#A855F7',
  },
  {
    id: 'dokter',
    name: 'Dokter Stren',
    role: 'Penyihir Jubah Merah',
    tagline: 'Ahli sihir kota berjubah merah melayang & jimat mata emas bercahaya.',
    price: 0,
    modelFile: 'dokter_stren.glb',
    baseStats: { speed: 88, jump: 93, magnet: 95, luck: 96 },
    primaryHex: '#1E3A8A',
    secondaryHex: '#B91C1C',
    accentHex: '#FACC15',
  },
];

export interface HeroSkillMeta {
  name: string;
  shortLabel: string;
  description: string;
  cooldownSec: number;
  colorHex: string;
}

export const HERO_SKILLS: Record<CharacterId, HeroSkillMeta> = {
  spider: {
    name: 'Jaring Ledak Metro',
    shortLabel: 'Jaring X',
    description: 'Ledakan 8 jaring listrik yang menarik & melumpuhkan musuh sekitar.',
    cooldownSec: 4.5,
    colorHex: '#38BDF8',
  },
  fictor: {
    name: 'Serbuan Geng Arie',
    shortLabel: 'Serbuan',
    description: 'Dash cepat Geng Arie + gelombang kejut emas & boost kecepatan lari.',
    cooldownSec: 4.0,
    colorHex: '#FACC15',
  },
  roblox: {
    name: 'Lempar Tameng Bintang',
    shortLabel: 'Tameng',
    description: 'Melempar tameng bintang bumerang menembus barisan musuh lalu kembali.',
    cooldownSec: 4.2,
    colorHex: '#EF4444',
  },
  runner: {
    name: 'Gempa Aspal Hulek',
    shortLabel: 'Gempa',
    description: 'Hantaman tinju ganda meretakkan aspal & mementalkan semua musuh.',
    cooldownSec: 5.5,
    colorHex: '#22C55E',
  },
  robot: {
    name: 'Laser Reaktor Unibeam',
    shortLabel: 'Unibeam',
    description: 'Menembakkan sinar laser plasma biru jarak jauh menembus banyak target.',
    cooldownSec: 4.8,
    colorHex: '#0EA5E9',
  },
  venom: {
    name: 'Taring Symbiote Vidoom',
    shortLabel: 'Taring',
    description: 'Memunculkan 8 duri tentakel gelap dari tanah & menyerap +22 HP.',
    cooldownSec: 5.0,
    colorHex: '#A855F7',
  },
  anime: {
    name: 'Petir Langit Bifrost',
    shortLabel: 'Petir',
    description: 'Memanggil sambaran petir biru-emas dari langit menghantam musuh.',
    cooldownSec: 5.2,
    colorHex: '#60A5FA',
  },
  ninja: {
    name: 'Ledakan Cakar Vibranium',
    shortLabel: 'Kinetik',
    description: 'Sabetan cakar ganda + kubah energi vibranium ungu pemental musuh.',
    cooldownSec: 4.2,
    colorHex: '#C084FC',
  },
  dokter: {
    name: 'Lingkaran Sihir Mandala',
    shortLabel: 'Mandala',
    description: 'Portal sihir emas menembak orb mistis + memulihkan +28 HP.',
    cooldownSec: 5.5,
    colorHex: '#F59E0B',
  },
};

export const SKINS: SkinDef[] = [
  {
    id: 'spider_default',
    characterId: 'spider',
    name: 'Spiderme Merah-Biru',
    price: 0,
    primaryHex: '#DC2626',
    secondaryHex: '#1D4ED8',
    accentHex: '#F8FAFC',
    description: 'Kostum ikonik Spiderme Merah-Biru perubahan langsung dari Fictor (Geng Arie).',
  },
  {
    id: 'spider_shadow',
    characterId: 'spider',
    name: 'Spiderme Bayangan',
    price: 900,
    primaryHex: '#0F172A',
    secondaryHex: '#1E293B',
    accentHex: '#F8FAFC',
    description: 'Kostum hitam symbiote misterius dengan jaring perak berkilau.',
  },
  {
    id: 'spider_gold',
    characterId: 'spider',
    name: 'Spiderme Armor Emas',
    price: 1600,
    primaryHex: '#B91C1C',
    secondaryHex: '#FACC15',
    accentHex: '#FEF08A',
    description: 'Kostum zirah merah-emas bertenaga tinggi untuk melawan Master Naga.',
  },
  {
    id: 'spider_cyber',
    characterId: 'spider',
    name: 'Spiderme Cyber Neon',
    price: 1100,
    primaryHex: '#0284C7',
    secondaryHex: '#0F172A',
    accentHex: '#38BDF8',
    description: 'Setelan futuristik biru neon dengan peluncur jaring plasma.',
  },
  {
    id: 'fictor_default',
    characterId: 'fictor',
    name: 'Fictor Geng Arie Original',
    price: 0,
    primaryHex: '#111827',
    secondaryHex: '#1E3A8A',
    accentHex: '#FACC15',
    description: 'Jaket custom GENG ARIE hitam-emas, celana jeans sobek, rantai & rambut ungu-merah.',
  },
  {
    id: 'fictor_crimson',
    characterId: 'fictor',
    name: 'Geng Arie Merah Malam',
    price: 750,
    primaryHex: '#1F1218',
    secondaryHex: '#0F172A',
    accentHex: '#EF4444',
    description: 'Jaket Geng Arie edisi malam dengan garis merah menyala.',
  },
  {
    id: 'fictor_sultan',
    characterId: 'fictor',
    name: 'Geng Arie Sultan Emas',
    price: 1400,
    primaryHex: '#FACC15',
    secondaryHex: '#18181B',
    accentHex: '#38BDF8',
    description: 'Jaket emas Geng Arie paling mencolok di Downtown Kota 3D.',
  },
  {
    id: 'roblox_default',
    characterId: 'roblox',
    name: 'Cten Amarta Klasik',
    price: 0,
    primaryHex: '#1D4ED8',
    secondaryHex: '#DC2626',
    accentHex: '#F8FAFC',
    description: 'Seragam bintang biru-merah-putih lengkap dengan tameng bundar ikonik.',
  },
  {
    id: 'roblox_street',
    characterId: 'roblox',
    name: 'Cten Amarta Stealth',
    price: 850,
    primaryHex: '#0F172A',
    secondaryHex: '#1D4ED8',
    accentHex: '#94A3B8',
    description: 'Setelan tempur malam biru tua bertameng perak.',
  },
  {
    id: 'runner_default',
    characterId: 'runner',
    name: 'Hulek Zamrud Asli',
    price: 0,
    primaryHex: '#16A34A',
    secondaryHex: '#7E22CE',
    accentHex: '#4ADE80',
    description: 'Raksasa otot hijau zamrud dengan celana pendek ungu robek.',
  },
  {
    id: 'runner_crimson',
    characterId: 'runner',
    name: 'Hulek Merah Amarah',
    price: 1100,
    primaryHex: '#B91C1C',
    secondaryHex: '#18181B',
    accentHex: '#F97316',
    description: 'Varian titan merah menyala dengan kekuatan hantaman aspal ekstra.',
  },
  {
    id: 'robot_default',
    characterId: 'robot',
    name: 'Ironion MK-85 Merah-Emas',
    price: 0,
    primaryHex: '#B91C1C',
    secondaryHex: '#FACC15',
    accentHex: '#38BDF8',
    description: 'Armor zirah klasik merah-emas dengan reaktor dada cyan bercahaya.',
  },
  {
    id: 'robot_obsidian',
    characterId: 'robot',
    name: 'Ironion Stealth Hitam',
    price: 1300,
    primaryHex: '#1E293B',
    secondaryHex: '#94A3B8',
    accentHex: '#EF4444',
    description: 'Zirah tempur gelap dengan inti laser merah menyala.',
  },
  {
    id: 'venom_default',
    characterId: 'venom',
    name: 'Vidoom Hitam Symbiote',
    price: 0,
    primaryHex: '#09090B',
    secondaryHex: '#1E1B4B',
    accentHex: '#F8FAFC',
    description: 'Symbiote hitam mengkilap berlambang laba-laba putih & taring tajam.',
  },
  {
    id: 'venom_carnage',
    characterId: 'venom',
    name: 'Vidoom Merah Ganas',
    price: 1300,
    primaryHex: '#991B1B',
    secondaryHex: '#09090B',
    accentHex: '#FEF08A',
    description: 'Symbiote merah darah dengan aura bertarung menyala.',
  },
  {
    id: 'venom_anti',
    characterId: 'venom',
    name: 'Anti-Vidoom Putih',
    price: 1450,
    primaryHex: '#F8FAFC',
    secondaryHex: '#0F172A',
    accentHex: '#38BDF8',
    description: 'Versi putih berkilau Anti-Vidoom kebal serangan Master Naga.',
  },
  {
    id: 'anime_default',
    characterId: 'anime',
    name: 'Thoor Dewa Petir',
    price: 0,
    primaryHex: '#1E293B',
    secondaryHex: '#DC2626',
    accentHex: '#38BDF8',
    description: 'Zirah Asgard hitam-perak berjubah merah berkibar & palu petir.',
  },
  {
    id: 'anime_sakura',
    characterId: 'anime',
    name: 'Thoor Badai Emas',
    price: 950,
    primaryHex: '#334155',
    secondaryHex: '#991B1B',
    accentHex: '#FACC15',
    description: 'Edisi perang petir emas dengan helm bersayap.',
  },
  {
    id: 'ninja_default',
    characterId: 'ninja',
    name: 'Blak Panter Vibranium',
    price: 0,
    primaryHex: '#0F172A',
    secondaryHex: '#1E1B4B',
    accentHex: '#A855F7',
    description: 'Kostum panther hitam berkilau ungu kinetik dengan cakar tajam.',
  },
  {
    id: 'ninja_ivory',
    characterId: 'ninja',
    name: 'Blak Panter Emas',
    price: 900,
    primaryHex: '#111827',
    secondaryHex: '#312E81',
    accentHex: '#FACC15',
    description: 'Kostum panther gelap berkalung cakar emas.',
  },
  {
    id: 'dokter_default',
    characterId: 'dokter',
    name: 'Dokter Stren Klasik',
    price: 0,
    primaryHex: '#1E3A8A',
    secondaryHex: '#B91C1C',
    accentHex: '#FACC15',
    description: 'Jubah merah melayang, tunik biru mistis & jimat mata emas.',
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
