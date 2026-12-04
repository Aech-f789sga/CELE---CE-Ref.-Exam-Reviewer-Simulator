/**
 * Guild Arena Catalog:
 * - 10 Fantasy Roles (with 50% off-role effectiveness rule)
 * - 10 Fantasy Species (each with exclusive racial passive & racial skills)
 * - 648 Distinct Skills (108 per rarity across 6 rarities:
 *   Common, Rare, Epic, Legendary, Mythical, God Tier)
 */
import type {
  RoleDefinition,
  RoleId,
  SkillBranch,
  SkillDefinition,
  SkillEffectType,
  SkillRarity,
  SpeciesDefinition,
  SpeciesId,
} from './arenaTypes';

export const SKILL_RARITIES: SkillRarity[] = [
  'Common',
  'Rare',
  'Epic',
  'Legendary',
  'Mythical',
  'God Tier',
];

export const RARITY_COLORS: Record<
  SkillRarity,
  { text: string; border: string; bg: string; bar: string }
> = {
  Common: {
    text: 'text-slate-300',
    border: 'border-slate-600/70',
    bg: 'bg-slate-800/60',
    bar: '#94a3b8',
  },
  Rare: {
    text: 'text-sky-300',
    border: 'border-sky-500/60',
    bg: 'bg-sky-950/50',
    bar: '#38bdf8',
  },
  Epic: {
    text: 'text-violet-300',
    border: 'border-violet-500/60',
    bg: 'bg-violet-950/50',
    bar: '#a78bfa',
  },
  Legendary: {
    text: 'text-amber-300',
    border: 'border-amber-500/70',
    bg: 'bg-amber-950/50',
    bar: '#f59e0b',
  },
  Mythical: {
    text: 'text-rose-300',
    border: 'border-rose-500/70',
    bg: 'bg-rose-950/50',
    bar: '#f43f5e',
  },
  'God Tier': {
    text: 'text-yellow-200',
    border: 'border-yellow-400/80',
    bg: 'bg-yellow-950/50',
    bar: '#facc15',
  },
};

export const RARITY_SP_COST: Record<SkillRarity, number> = {
  Common: 1,
  Rare: 2,
  Epic: 4,
  Legendary: 7,
  Mythical: 12,
  'God Tier': 20,
};

export function getSkillSpCost(skill: Pick<SkillDefinition, 'rarity' | 'spCost'>, _currentLevel = 0): number {
  return Math.max(RARITY_SP_COST[skill.rarity], skill.spCost);
}

export const ROLES: RoleDefinition[] = [
  {
    id: 'assassin',
    name: 'Assassin',
    epithet: 'Shadow Duelist',
    summary: 'Extreme burst speed, critical precision, and opening round prompt disruption.',
    masteryName: 'Lethal Tempo',
    masteryDescription: 'Answers submitted under 8s deal +22% bonus strike damage and +12% crit.',
    statBonuses: { hp: 120, mp: 90, atk: 34, def: 10, spd: 32, intel: 14, critPct: 24 },
    starterSkillIds: ['sig_glitch_common', 'sig_execute_common'],
  },
  {
    id: 'fighter',
    name: 'Fighter',
    epithet: 'Vanguard Blade',
    summary: 'Reliable frontline damage, counter-attack mastery, and steady stamina.',
    masteryName: 'Battle Momentum',
    masteryDescription: 'Counter-attacks after an enemy miss gain an additional +25% multiplier.',
    statBonuses: { hp: 200, mp: 85, atk: 28, def: 22, spd: 18, intel: 12, critPct: 14 },
    starterSkillIds: ['sig_strike_common', 'sig_counter_common'],
  },
  {
    id: 'tank',
    name: 'Tank',
    epithet: 'Iron Bastion',
    summary: 'Massive team HP reinforcement, damage deflection wards, and thorns bounce.',
    masteryName: 'Aegis Fortress',
    masteryDescription: 'Starts every match with +180 Team Barrier and +10% passive damage reduction.',
    statBonuses: { hp: 320, mp: 80, atk: 14, def: 38, spd: 8, intel: 10, critPct: 6 },
    starterSkillIds: ['sig_deflect_common', 'sig_bounce_common'],
  },
  {
    id: 'support',
    name: 'Support',
    epithet: 'Guild Tactician',
    summary: 'Broadcasts answer hints to allies, heals squad HP, and replenishes team Mana.',
    masteryName: 'Tactical Link',
    masteryDescription: 'Ally hint and healing skills operate at +20% potency and cost 15% less MP.',
    statBonuses: { hp: 180, mp: 130, atk: 14, def: 18, spd: 16, intel: 26, critPct: 8 },
    starterSkillIds: ['sig_ally_hint_common', 'sig_heal_common'],
  },
  {
    id: 'mage',
    name: 'Mage',
    epithet: 'Arcane Scholar',
    summary: 'Unlocks Oracle answer revelations, personal deductions, and heavy spell strikes.',
    masteryName: 'Grand Theorem',
    masteryDescription: 'Hard and Masterwork questions deal +25% bonus spell damage.',
    statBonuses: { hp: 130, mp: 150, atk: 18, def: 12, spd: 14, intel: 36, critPct: 14 },
    starterSkillIds: ['sig_hint_common', 'sig_reveal_rare'],
  },
  {
    id: 'ranger',
    name: 'Ranger',
    epithet: 'Deadeye Marksman',
    summary: 'Armor-piercing strikes, crisp hints, and sustained rapid-fire precision.',
    masteryName: 'True Ballistics',
    masteryDescription: 'All strikes ignore 20% of opposing team DEF.',
    statBonuses: { hp: 150, mp: 95, atk: 29, def: 14, spd: 26, intel: 18, critPct: 20 },
    starterSkillIds: ['sig_pierce_common', 'sig_hint_common'],
  },
  {
    id: 'paladin',
    name: 'Paladin',
    epithet: 'Oathkeeper Knight',
    summary: 'Combines righteous deflection shields, status cleansing, and sacred strikes.',
    masteryName: 'Sacred Vow',
    masteryDescription: 'Casting a defensive ward also restores +35 Team HP.',
    statBonuses: { hp: 260, mp: 100, atk: 20, def: 30, spd: 12, intel: 16, critPct: 10 },
    starterSkillIds: ['sig_deflect_common', 'sig_cleanse_common'],
  },
  {
    id: 'cleric',
    name: 'Cleric',
    epithet: 'High Priest',
    summary: 'Premier sustained healing, curse purification, and anti-glitch clarity.',
    masteryName: 'Sanctuary Light',
    masteryDescription: 'Team heals cleanse 1 active debuff and grant +10% temporary barrier.',
    statBonuses: { hp: 190, mp: 140, atk: 12, def: 20, spd: 14, intel: 28, critPct: 8 },
    starterSkillIds: ['sig_heal_common', 'sig_cleanse_common'],
  },
  {
    id: 'chronomancer',
    name: 'Chronomancer',
    epithet: 'Time Sovereign',
    summary: 'Accelerates enemy round clocks, resets ally cooldowns, and warps turn tempo.',
    masteryName: 'Temporal Flux',
    masteryDescription: 'Every 3rd round automatically reduces your active skill cooldowns by 1.',
    statBonuses: { hp: 140, mp: 145, atk: 18, def: 14, spd: 28, intel: 30, critPct: 12 },
    starterSkillIds: ['sig_haste_common', 'sig_glitch_common'],
  },
  {
    id: 'berserker',
    name: 'Berserker',
    epithet: 'Crimson Fury',
    summary: 'Unleashes devastating damage spikes and lifesteal as team HP drops.',
    masteryName: 'Bloodline Rage',
    masteryDescription: 'Deals up to +45% bonus damage proportional to missing team HP.',
    statBonuses: { hp: 230, mp: 75, atk: 36, def: 14, spd: 20, intel: 10, critPct: 18 },
    starterSkillIds: ['sig_lifesteal_common', 'sig_strike_common'],
  },
];

export const SPECIES: SpeciesDefinition[] = [
  {
    id: 'human',
    name: 'Human',
    origin: 'Citadel of Sovereign Guilds',
    passiveName: 'Versatile Tactician',
    passiveDescription: '+15 starting MP and +8% bonus damage on all engineering domains.',
    statBonuses: { hp: 80, mp: 25, atk: 8, def: 8, spd: 8, intel: 10, critPct: 4 },
    exclusiveSkillIds: ['race_human_1', 'race_human_2'],
  },
  {
    id: 'elf',
    name: 'High Elf',
    origin: 'Silverleaf Academy',
    passiveName: 'Arcane Sight',
    passiveDescription: '+18 INT and +2s faster cooldown recovery on Scholar/Oracle spells.',
    statBonuses: { hp: 50, mp: 45, atk: 6, def: 6, spd: 14, intel: 18, critPct: 6 },
    exclusiveSkillIds: ['race_elf_1', 'race_elf_2'],
  },
  {
    id: 'dwarf',
    name: 'Mountain Dwarf',
    origin: 'Granite Forgeholds',
    passiveName: 'Runeforged Carapace',
    passiveDescription: '+140 Team HP and 12% passive reduction against counter-attacks.',
    statBonuses: { hp: 140, mp: 10, atk: 10, def: 18, spd: 2, intel: 6, critPct: 2 },
    exclusiveSkillIds: ['race_dwarf_1', 'race_dwarf_2'],
  },
  {
    id: 'dragonkin',
    name: 'Dragonkin',
    origin: 'Obsidian Peaks',
    passiveName: 'Ember Scale',
    passiveDescription: 'Critical strikes inflict 40 bonus burn damage on the enemy team.',
    statBonuses: { hp: 110, mp: 20, atk: 16, def: 12, spd: 8, intel: 8, critPct: 6 },
    exclusiveSkillIds: ['race_dragonkin_1', 'race_dragonkin_2'],
  },
  {
    id: 'demon',
    name: 'Abyssal Demon',
    origin: 'Nether Spire',
    passiveName: 'Soul Siphon',
    passiveDescription: 'First-strike correct answers restore +35 HP to your team.',
    statBonuses: { hp: 70, mp: 30, atk: 15, def: 6, spd: 12, intel: 14, critPct: 8 },
    exclusiveSkillIds: ['race_demon_1', 'race_demon_2'],
  },
  {
    id: 'seraphim',
    name: 'Seraphim',
    origin: 'Aurelian Choir',
    passiveName: 'Celestial Ward',
    passiveDescription: 'Grants +80 Team Barrier on match start and +12% healing output.',
    statBonuses: { hp: 95, mp: 40, atk: 8, def: 14, spd: 10, intel: 14, critPct: 4 },
    exclusiveSkillIds: ['race_seraphim_1', 'race_seraphim_2'],
  },
  {
    id: 'beastkin',
    name: 'Beastkin',
    origin: 'Verdant Steppe',
    passiveName: 'Apex Reflex',
    passiveDescription: '+18 SPD and +8% Critical Strike chance on rapid answers.',
    statBonuses: { hp: 85, mp: 15, atk: 14, def: 8, spd: 18, intel: 6, critPct: 8 },
    exclusiveSkillIds: ['race_beastkin_1', 'race_beastkin_2'],
  },
  {
    id: 'lich',
    name: 'Arch-Lich',
    origin: 'Sunken Ossuary',
    passiveName: 'Phylactery Anchor',
    passiveDescription: 'Huge MP reserve and +14% reflected damage when Mirror Bounce is active.',
    statBonuses: { hp: 45, mp: 60, atk: 10, def: 8, spd: 6, intel: 20, critPct: 5 },
    exclusiveSkillIds: ['race_lich_1', 'race_lich_2'],
  },
  {
    id: 'automaton',
    name: 'Rune Automaton',
    origin: 'Clockwork Foundry',
    passiveName: 'Gyroscopic Logic',
    passiveDescription: 'Glitch debuffs on your screen decay 40% faster; +8 MP per round.',
    statBonuses: { hp: 115, mp: 25, atk: 9, def: 16, spd: 8, intel: 12, critPct: 3 },
    exclusiveSkillIds: ['race_automaton_1', 'race_automaton_2'],
  },
  {
    id: 'fae',
    name: 'Astral Fae',
    origin: 'Starlight Glade',
    passiveName: 'Mirage Weave',
    passiveDescription: 'Enemy glitch and clock-haste hexes last 1.5s longer.',
    statBonuses: { hp: 55, mp: 50, atk: 8, def: 6, spd: 16, intel: 16, critPct: 7 },
    exclusiveSkillIds: ['race_fae_1', 'race_fae_2'],
  },
];

export function getRoleById(roleId: RoleId): RoleDefinition {
  return ROLES.find((r) => r.id === roleId) ?? ROLES[1];
}

export function getSpeciesById(speciesId: SpeciesId): SpeciesDefinition {
  return SPECIES.find((s) => s.id === speciesId) ?? SPECIES[0];
}

/* ==========================================================================
   CURATED SIGNATURE SKILLS + 648-SKILL REGISTRY (108 PER RARITY)
   ========================================================================== */

const SIGNATURE_SKILLS: SkillDefinition[] = [
  // Requested & Core Starter Skills (Common)
  {
    id: 'sig_glitch_common',
    name: 'Phantom Static Veil',
    rarity: 'Common',
    branch: 'Arcane & Sabotage',
    roleId: 'assassin',
    effectType: 'GLITCH_ENEMY',
    manaCost: 22,
    cooldownRounds: 2,
    baseMagnitude: 4,
    durationSeconds: 4,
    spCost: 1,
    maxLevel: 5,
    description: 'Glitches and scrambles the shared question for the enemy team for 4s, giving your squad a headstart.',
  },
  {
    id: 'sig_haste_common',
    name: 'Sandglass Overdrive',
    rarity: 'Common',
    branch: 'Chronomancy',
    roleId: 'chronomancer',
    effectType: 'HASTE_ENEMY_CLOCK',
    manaCost: 24,
    cooldownRounds: 2,
    baseMagnitude: 60,
    durationSeconds: 6,
    spCost: 1,
    maxLevel: 5,
    description: 'Accelerates the enemy round timer by 60% for 6s, pressuring opponents into rushed mistakes.',
  },
  {
    id: 'sig_hint_common',
    name: 'Scholar Margin Note',
    rarity: 'Common',
    branch: 'Support & Wisdom',
    roleId: 'mage',
    effectType: 'HINT_SELF',
    manaCost: 20,
    cooldownRounds: 2,
    baseMagnitude: 1,
    spCost: 1,
    maxLevel: 5,
    description: 'Reveals a governing formula clue and eliminates 1 incorrect choice for you.',
  },
  {
    id: 'sig_ally_hint_common',
    name: 'Telepathic Briefing',
    rarity: 'Common',
    branch: 'Support & Wisdom',
    roleId: 'support',
    effectType: 'HINT_ALLIES',
    manaCost: 26,
    cooldownRounds: 2,
    baseMagnitude: 1,
    spCost: 1,
    maxLevel: 5,
    description: 'Support skill that broadcasts the formula hint and eliminates 1 wrong answer for ALL allies.',
  },
  {
    id: 'sig_deflect_common',
    name: 'Iron Parry Ward',
    rarity: 'Common',
    branch: 'Defense & Reflection',
    roleId: 'tank',
    effectType: 'DEFLECT_SHIELD',
    manaCost: 20,
    cooldownRounds: 2,
    baseMagnitude: 38,
    spCost: 1,
    maxLevel: 5,
    description: 'Erects a deflection ward that reduces the next incoming enemy strike by 38%.',
  },
  {
    id: 'sig_bounce_common',
    name: 'Mirror Thorns Guard',
    rarity: 'Common',
    branch: 'Defense & Reflection',
    roleId: 'tank',
    effectType: 'BOUNCE_THORNS',
    manaCost: 24,
    cooldownRounds: 2,
    baseMagnitude: 35,
    spCost: 1,
    maxLevel: 5,
    description: 'Enchants your team with reflective armor that bounces 35% of received damage back onto the attacker.',
  },
  {
    id: 'sig_strike_common',
    name: 'Vanguard Cleave',
    rarity: 'Common',
    branch: 'Offense',
    roleId: 'fighter',
    effectType: 'POWER_STRIKE',
    manaCost: 18,
    cooldownRounds: 1,
    baseMagnitude: 28,
    spCost: 1,
    maxLevel: 5,
    description: 'Empowers your next correct answer strike with +28% bonus physical damage.',
  },
  {
    id: 'sig_counter_common',
    name: 'Riposte Stance',
    rarity: 'Common',
    branch: 'Offense',
    roleId: 'fighter',
    effectType: 'COUNTER_AMPLIFY',
    manaCost: 20,
    cooldownRounds: 2,
    baseMagnitude: 40,
    spCost: 1,
    maxLevel: 5,
    description: 'Sharpens your counter-attack multiplier by +40% for the current round.',
  },
  {
    id: 'sig_execute_common',
    name: 'Shadow Finisher',
    rarity: 'Common',
    branch: 'Offense',
    roleId: 'assassin',
    effectType: 'EXECUTE_STRIKE',
    manaCost: 22,
    cooldownRounds: 2,
    baseMagnitude: 35,
    spCost: 1,
    maxLevel: 5,
    description: 'Deals +35% bonus execution damage when the enemy team is below 50% HP.',
  },
  {
    id: 'sig_heal_common',
    name: 'Herbweaver Mend',
    rarity: 'Common',
    branch: 'Support & Wisdom',
    roleId: 'support',
    effectType: 'TEAM_HEAL',
    manaCost: 24,
    cooldownRounds: 2,
    baseMagnitude: 140,
    spCost: 1,
    maxLevel: 5,
    description: 'Restores 140 HP to your team banner immediately.',
  },
  {
    id: 'sig_pierce_common',
    name: 'Bodkin Arrow',
    rarity: 'Common',
    branch: 'Offense',
    roleId: 'ranger',
    effectType: 'PIERCE_ARMOR',
    manaCost: 18,
    cooldownRounds: 1,
    baseMagnitude: 45,
    spCost: 1,
    maxLevel: 5,
    description: 'Your next strike pierces 45% of enemy DEF and deflect mitigation.',
  },
  {
    id: 'sig_cleanse_common',
    name: 'Purifying Bell',
    rarity: 'Common',
    branch: 'Support & Wisdom',
    roleId: 'cleric',
    effectType: 'CLEANSE_TEAM',
    manaCost: 18,
    cooldownRounds: 2,
    baseMagnitude: 60,
    spCost: 1,
    maxLevel: 5,
    description: 'Dispels glitch, clock haste, and silence from your team and heals 60 HP.',
  },
  {
    id: 'sig_lifesteal_common',
    name: 'Crimson Fang',
    rarity: 'Common',
    branch: 'Offense',
    roleId: 'berserker',
    effectType: 'LIFESTEAL_STRIKE',
    manaCost: 22,
    cooldownRounds: 2,
    baseMagnitude: 35,
    spCost: 1,
    maxLevel: 5,
    description: 'Your next correct strike converts 35% of damage dealt into team HP.',
  },
  // Signature Higher-Tier Requested Skills
  {
    id: 'sig_reveal_rare',
    name: 'Oracle True Sight',
    rarity: 'Rare',
    branch: 'Support & Wisdom',
    roleId: 'mage',
    effectType: 'REVEAL_ANSWER',
    manaCost: 52,
    cooldownRounds: 4,
    baseMagnitude: 15,
    prereqSkillId: 'sig_hint_common',
    spCost: RARITY_SP_COST.Rare,
    maxLevel: 3,
    description: 'Highlights the exact correct option and empowers your strike by +15%.',
  },
  {
    id: 'sig_glitch_epic',
    name: 'Void Cipher Blackout',
    rarity: 'Epic',
    branch: 'Arcane & Sabotage',
    roleId: 'assassin',
    effectType: 'GLITCH_ENEMY',
    manaCost: 34,
    cooldownRounds: 3,
    baseMagnitude: 7,
    durationSeconds: 7,
    prereqSkillId: 'sig_glitch_common',
    spCost: RARITY_SP_COST.Epic,
    maxLevel: 5,
    description: 'Engulfs the enemy prompt in heavy void static for 7s at round start.',
  },
  {
    id: 'sig_haste_legendary',
    name: 'Chronos Singularity',
    rarity: 'Legendary',
    branch: 'Chronomancy',
    roleId: 'chronomancer',
    effectType: 'HASTE_ENEMY_CLOCK',
    manaCost: 42,
    cooldownRounds: 3,
    baseMagnitude: 140,
    durationSeconds: 10,
    prereqSkillId: 'sig_haste_common',
    spCost: RARITY_SP_COST.Legendary,
    maxLevel: 5,
    description: 'Warps enemy time by +140% speed for 10s, shredding their answer window.',
  },
  {
    id: 'sig_bounce_mythical',
    name: 'Karmic Aegis Reflect',
    rarity: 'Mythical',
    branch: 'Defense & Reflection',
    roleId: 'tank',
    effectType: 'BOUNCE_THORNS',
    manaCost: 40,
    cooldownRounds: 3,
    baseMagnitude: 75,
    prereqSkillId: 'sig_bounce_common',
    spCost: RARITY_SP_COST.Mythical,
    maxLevel: 5,
    description: 'Reflects 75% of incoming strike damage back to the enemy team.',
  },
  {
    id: 'sig_oracle_god',
    name: 'Omniscient Akashic Decree',
    rarity: 'God Tier',
    branch: 'Support & Wisdom',
    roleId: 'universal',
    effectType: 'REVEAL_ANSWER',
    manaCost: 44,
    cooldownRounds: 3,
    baseMagnitude: 30,
    prereqSkillId: 'sig_reveal_rare',
    spCost: RARITY_SP_COST['God Tier'],
    maxLevel: 3,
    description: 'Universal God-Tier art: reveals the exact right answer and grants +30% strike power.',
  },
  {
    id: 'sig_second_wind_rare',
    name: 'Second Wind Decree',
    rarity: 'Rare',
    branch: 'Support & Wisdom',
    roleId: 'universal',
    effectType: 'LOCKOUT_BREAKER',
    manaCost: 30,
    cooldownRounds: 3,
    baseMagnitude: 110,
    spCost: RARITY_SP_COST.Rare,
    maxLevel: 4,
    description: 'Breaks team round lockout and clears wrong-attempt locks so allies can retry, or raises a 110 HP barrier and +20% Strike if un-locked.',
  },
  {
    id: 'sig_mana_conduit_epic',
    name: 'Leyline Choir',
    rarity: 'Epic',
    branch: 'Chronomancy',
    roleId: 'support',
    effectType: 'TEAM_MP_SURGE',
    manaCost: 14,
    cooldownRounds: 3,
    baseMagnitude: 38,
    spCost: RARITY_SP_COST.Epic,
    maxLevel: 5,
    description: 'Channels a shared mana surge that restores 38 MP to every ally on your squad.',
  },
  {
    id: 'sig_chain_overdrive_epic',
    name: 'Spellblade Crescendo',
    rarity: 'Epic',
    branch: 'Offense',
    roleId: 'fighter',
    effectType: 'CHAIN_OVERDRIVE',
    manaCost: 26,
    cooldownRounds: 2,
    baseMagnitude: 28,
    spCost: RARITY_SP_COST.Epic,
    maxLevel: 5,
    description: 'Grants +28% next strike power plus +15% per skill your squad has cast this match (up to +90% combo bonus).',
  },
  {
    id: 'sig_aegis_conv_legendary',
    name: 'Oathkeeper Aegis',
    rarity: 'Legendary',
    branch: 'Defense & Reflection',
    roleId: 'paladin',
    effectType: 'AEGIS_CONVERSION',
    manaCost: 32,
    cooldownRounds: 3,
    baseMagnitude: 62,
    spCost: RARITY_SP_COST.Legendary,
    maxLevel: 5,
    description: 'Arms 62% Deflect and converts 50% of mitigated incoming damage into Team HP plus +15 MP.',
  },
  {
    id: 'sig_scramble_legendary',
    name: 'Labyrinth Cipher',
    rarity: 'Legendary',
    branch: 'Arcane & Sabotage',
    roleId: 'assassin',
    effectType: 'OPTION_SCRAMBLE',
    manaCost: 34,
    cooldownRounds: 3,
    baseMagnitude: 8,
    durationSeconds: 8,
    spCost: RARITY_SP_COST.Legendary,
    maxLevel: 5,
    description: 'Scrambles enemy choice order and masks labels for 8s while halving their active strike buff.',
  },
  {
    id: 'sig_guard_break_mythical',
    name: 'Sundering Shatterlance',
    rarity: 'Mythical',
    branch: 'Offense',
    roleId: 'berserker',
    effectType: 'GUARD_BREAK',
    manaCost: 36,
    cooldownRounds: 3,
    baseMagnitude: 60,
    spCost: RARITY_SP_COST.Mythical,
    maxLevel: 5,
    description: 'Shatters all opposing Barrier, Deflect, and Mirror Bounce wards while empowering your next strike by +60%.',
  },
];

// 20 Racial Exclusive Skills (2 per Species)
const RACIAL_SKILLS: SkillDefinition[] = [
  {
    id: 'race_human_1',
    name: 'Banner of Humanity',
    rarity: 'Rare',
    branch: 'Racial Arts',
    roleId: 'universal',
    speciesOnly: 'human',
    effectType: 'MANA_SURGE',
    manaCost: 10,
    cooldownRounds: 3,
    baseMagnitude: 45,
    spCost: RARITY_SP_COST.Rare,
    maxLevel: 5,
    description: 'Human Exclusive: Rallies resolve to restore 45 MP immediately.',
  },
  {
    id: 'race_human_2',
    name: 'Sovereign Coalition Strike',
    rarity: 'Legendary',
    branch: 'Racial Arts',
    roleId: 'universal',
    speciesOnly: 'human',
    effectType: 'POWER_STRIKE',
    manaCost: 35,
    cooldownRounds: 3,
    baseMagnitude: 65,
    spCost: RARITY_SP_COST.Legendary,
    maxLevel: 5,
    description: 'Human Exclusive: Empowers your next strike by +65% with unified resolve.',
  },
  {
    id: 'race_elf_1',
    name: 'Silverleaf Starlight Clue',
    rarity: 'Rare',
    branch: 'Racial Arts',
    roleId: 'universal',
    speciesOnly: 'elf',
    effectType: 'HINT_ALLIES',
    manaCost: 24,
    cooldownRounds: 2,
    baseMagnitude: 2,
    spCost: RARITY_SP_COST.Rare,
    maxLevel: 5,
    description: 'High Elf Exclusive: Eliminates 2 wrong options and shares arcane insight with allies.',
  },
  {
    id: 'race_elf_2',
    name: 'Astral Akasha Vision',
    rarity: 'Mythical',
    branch: 'Racial Arts',
    roleId: 'universal',
    speciesOnly: 'elf',
    effectType: 'REVEAL_ANSWER',
    manaCost: 48,
    cooldownRounds: 4,
    baseMagnitude: 20,
    spCost: RARITY_SP_COST.Mythical,
    maxLevel: 3,
    description: 'High Elf Exclusive: Unveils the exact correct answer and empowers your strike by +20%.',
  },
  {
    id: 'race_dwarf_1',
    name: 'Granite Fortress Bulwark',
    rarity: 'Rare',
    branch: 'Racial Arts',
    roleId: 'universal',
    speciesOnly: 'dwarf',
    effectType: 'DEFLECT_SHIELD',
    manaCost: 26,
    cooldownRounds: 2,
    baseMagnitude: 60,
    spCost: RARITY_SP_COST.Rare,
    maxLevel: 5,
    description: 'Mountain Dwarf Exclusive: Deflects 60% of the next enemy attack.',
  },
  {
    id: 'race_dwarf_2',
    name: 'Runeforged Thorns Anvil',
    rarity: 'Legendary',
    branch: 'Racial Arts',
    roleId: 'universal',
    speciesOnly: 'dwarf',
    effectType: 'BOUNCE_THORNS',
    manaCost: 32,
    cooldownRounds: 3,
    baseMagnitude: 70,
    spCost: RARITY_SP_COST.Legendary,
    maxLevel: 5,
    description: 'Mountain Dwarf Exclusive: Bounces 70% of incoming damage back at attackers.',
  },
  {
    id: 'race_dragonkin_1',
    name: 'Wyrmfire Breath',
    rarity: 'Epic',
    branch: 'Racial Arts',
    roleId: 'universal',
    speciesOnly: 'dragonkin',
    effectType: 'BURN_DOT',
    manaCost: 30,
    cooldownRounds: 3,
    baseMagnitude: 95,
    spCost: RARITY_SP_COST.Epic,
    maxLevel: 5,
    description: 'Dragonkin Exclusive: Inflicts immediate burn damage and ignites persistent round-end scorch.',
  },
  {
    id: 'race_dragonkin_2',
    name: 'Apex Dragon Sovereign',
    rarity: 'Mythical',
    branch: 'Racial Arts',
    roleId: 'universal',
    speciesOnly: 'dragonkin',
    effectType: 'CRIT_SURGE',
    manaCost: 36,
    cooldownRounds: 3,
    baseMagnitude: 80,
    spCost: RARITY_SP_COST.Mythical,
    maxLevel: 5,
    description: 'Dragonkin Exclusive: Grants +80% critical strike chance on your next strike.',
  },
  {
    id: 'race_demon_1',
    name: 'Abyssal Blood Pact',
    rarity: 'Epic',
    branch: 'Racial Arts',
    roleId: 'universal',
    speciesOnly: 'demon',
    effectType: 'LIFESTEAL_STRIKE',
    manaCost: 28,
    cooldownRounds: 2,
    baseMagnitude: 60,
    spCost: RARITY_SP_COST.Epic,
    maxLevel: 5,
    description: 'Abyssal Demon Exclusive: Steals 60% of your next strike damage as Team HP (+15% Strike).',
  },
  {
    id: 'race_demon_2',
    name: 'Pandemonium Glitch Hex',
    rarity: 'Legendary',
    branch: 'Racial Arts',
    roleId: 'universal',
    speciesOnly: 'demon',
    effectType: 'GLITCH_ENEMY',
    manaCost: 34,
    cooldownRounds: 3,
    baseMagnitude: 8,
    durationSeconds: 8,
    spCost: RARITY_SP_COST.Legendary,
    maxLevel: 5,
    description: 'Abyssal Demon Exclusive: Corrupts enemy question prompt with abyssal static for 8s.',
  },
  {
    id: 'race_seraphim_1',
    name: 'Choir of Restoration',
    rarity: 'Epic',
    branch: 'Racial Arts',
    roleId: 'universal',
    speciesOnly: 'seraphim',
    effectType: 'TEAM_HEAL',
    manaCost: 30,
    cooldownRounds: 3,
    baseMagnitude: 240,
    spCost: RARITY_SP_COST.Epic,
    maxLevel: 5,
    description: 'Seraphim Exclusive: Restores 240 Team HP with radiant grace.',
  },
  {
    id: 'race_seraphim_2',
    name: 'Halo Sanctum Barrier',
    rarity: 'Mythical',
    branch: 'Racial Arts',
    roleId: 'universal',
    speciesOnly: 'seraphim',
    effectType: 'TEAM_BARRIER',
    manaCost: 38,
    cooldownRounds: 3,
    baseMagnitude: 280,
    spCost: RARITY_SP_COST.Mythical,
    maxLevel: 5,
    description: 'Seraphim Exclusive: Shields your team behind a 280 HP celestial barrier.',
  },
  {
    id: 'race_beastkin_1',
    name: 'Primal Ambush Leap',
    rarity: 'Rare',
    branch: 'Racial Arts',
    roleId: 'universal',
    speciesOnly: 'beastkin',
    effectType: 'SPEED_CAST',
    manaCost: 22,
    cooldownRounds: 2,
    baseMagnitude: 45,
    spCost: RARITY_SP_COST.Rare,
    maxLevel: 5,
    description: 'Beastkin Exclusive: Boosts next strike by +45%, refunds 35% MP, and adds +12% crit.',
  },
  {
    id: 'race_beastkin_2',
    name: 'Bloodmoon Frenzy',
    rarity: 'Legendary',
    branch: 'Racial Arts',
    roleId: 'universal',
    speciesOnly: 'beastkin',
    effectType: 'EXECUTE_STRIKE',
    manaCost: 34,
    cooldownRounds: 3,
    baseMagnitude: 85,
    spCost: RARITY_SP_COST.Legendary,
    maxLevel: 5,
    description: 'Beastkin Exclusive: Deals +85% execution damage against foes below 50% HP.',
  },
  {
    id: 'race_lich_1',
    name: 'Soul Drain Vortex',
    rarity: 'Epic',
    branch: 'Racial Arts',
    roleId: 'universal',
    speciesOnly: 'lich',
    effectType: 'MANA_DRAIN',
    manaCost: 24,
    cooldownRounds: 3,
    baseMagnitude: 35,
    spCost: RARITY_SP_COST.Epic,
    maxLevel: 5,
    description: 'Arch-Lich Exclusive: Drains enemy MP, transfers energy to you, and adds +15% Strike.',
  },
  {
    id: 'race_lich_2',
    name: 'Necrotic Mirror Shroud',
    rarity: 'God Tier',
    branch: 'Racial Arts',
    roleId: 'universal',
    speciesOnly: 'lich',
    effectType: 'BOUNCE_THORNS',
    manaCost: 40,
    cooldownRounds: 3,
    baseMagnitude: 85,
    spCost: RARITY_SP_COST['God Tier'],
    maxLevel: 5,
    description: 'Arch-Lich Exclusive: Rebounds 85% of all incoming strike damage back to the enemy.',
  },
  {
    id: 'race_automaton_1',
    name: 'Chrono-Gear Reset',
    rarity: 'Epic',
    branch: 'Racial Arts',
    roleId: 'universal',
    speciesOnly: 'automaton',
    effectType: 'COOLDOWN_RESET',
    manaCost: 26,
    cooldownRounds: 4,
    baseMagnitude: 2,
    spCost: RARITY_SP_COST.Epic,
    maxLevel: 4,
    description: 'Rune Automaton Exclusive: Resets 2 rounds of cooldown on all other equipped skills.',
  },
  {
    id: 'race_automaton_2',
    name: 'Aegis Stasis Protocol',
    rarity: 'Mythical',
    branch: 'Racial Arts',
    roleId: 'universal',
    speciesOnly: 'automaton',
    effectType: 'STASIS_GUARD',
    manaCost: 42,
    cooldownRounds: 4,
    baseMagnitude: 78,
    spCost: RARITY_SP_COST.Mythical,
    maxLevel: 5,
    description: 'Rune Automaton Exclusive: Deflects 78% of the next hit, adds Barrier HP, and clears Glitch/Silence.',
  },
  {
    id: 'race_fae_1',
    name: 'Glamour Clock Mirage',
    rarity: 'Rare',
    branch: 'Racial Arts',
    roleId: 'universal',
    speciesOnly: 'fae',
    effectType: 'HASTE_ENEMY_CLOCK',
    manaCost: 26,
    cooldownRounds: 3,
    baseMagnitude: 90,
    durationSeconds: 7,
    spCost: RARITY_SP_COST.Rare,
    maxLevel: 5,
    description: 'Astral Fae Exclusive: Accelerates enemy timer by 90% for 7s.',
  },
  {
    id: 'race_fae_2',
    name: 'Feywild Silence Domain',
    rarity: 'God Tier',
    branch: 'Racial Arts',
    roleId: 'universal',
    speciesOnly: 'fae',
    effectType: 'DOMAIN_EXPANSION',
    manaCost: 48,
    cooldownRounds: 4,
    baseMagnitude: 95,
    durationSeconds: 8,
    spCost: RARITY_SP_COST['God Tier'],
    maxLevel: 5,
    description: 'Astral Fae Exclusive: Glitches enemies, accelerates their clock, and boosts your strike by +95% for 8s.',
  },
];

/* ==========================================================================
   DETERMINISTIC GENERATOR: 108 SKILLS PER RARITY (648 TOTAL SKILLS)
   ========================================================================== */

interface ArchetypeBlueprint {
  effectType: SkillEffectType;
  branch: SkillBranch;
  roleId: RoleId;
  prefixes: string[];
  nouns: string[];
  manaBase: number;
  cdBase: number;
  magBase: number;
  durBase?: number;
  descTemplate: (mag: number, dur?: number) => string;
}

const ARCHETYPES: ArchetypeBlueprint[] = [
  {
    effectType: 'POWER_STRIKE',
    branch: 'Offense',
    roleId: 'fighter',
    prefixes: ['Valor', 'Ironclad', 'Sovereign', 'Titan', 'Warlord', 'Tempest', 'Halberd', 'Valkyrie'],
    nouns: ['Slash', 'Impact', 'Cleave', 'Breaker', 'Onslaught', 'Thrust', 'Judgement', 'Strike'],
    manaBase: 18,
    cdBase: 1,
    magBase: 24,
    descTemplate: (m) => `Empowers your next correct answer strike by +${m}% bonus attack power.`,
  },
  {
    effectType: 'EXECUTE_STRIKE',
    branch: 'Offense',
    roleId: 'assassin',
    prefixes: ['Phantom', 'Nightblade', 'Viper', 'Eclipse', 'Reaper', 'Silent', 'Duskfang', 'Wraith'],
    nouns: ['Fang', 'Verdict', 'Ambush', 'Execution', 'Rend', 'Severance', 'Mercy', 'Coup'],
    manaBase: 22,
    cdBase: 2,
    magBase: 36,
    descTemplate: (m) =>
      `Deals +${m}% execution damage when enemies are below 50% HP (+${Math.round(m * 0.35)}% otherwise).`,
  },
  {
    effectType: 'PIERCE_ARMOR',
    branch: 'Offense',
    roleId: 'ranger',
    prefixes: ['Hawkeye', 'Gale', 'Siege', 'Longbow', 'Starfall', 'Aether', 'Vanguard', 'Stormpiercer'],
    nouns: ['Volley', 'Arrow', 'Shot', 'Lance', 'Bolt', 'Skewer', 'Broadhead', 'Quarrel'],
    manaBase: 20,
    cdBase: 2,
    magBase: 35,
    descTemplate: (m) => `Next strike ignores ${m}% of enemy DEF and cuts deflection wards.`,
  },
  {
    effectType: 'LIFESTEAL_STRIKE',
    branch: 'Offense',
    roleId: 'berserker',
    prefixes: ['Crimson', 'Fury', 'Blood', 'Ravager', 'Feral', 'Wrath', 'Scarlet', 'Vampiric'],
    nouns: ['Reaver', 'Siphon', 'Hunger', 'Howl', 'Tribute', 'Harvest', 'Feast', 'Bite'],
    manaBase: 22,
    cdBase: 2,
    magBase: 32,
    descTemplate: (m) =>
      `Grants +15% Strike and drains ${Math.min(100, m)}% of damage dealt on your next hit as Team HP.`,
  },
  {
    effectType: 'CRIT_SURGE',
    branch: 'Offense',
    roleId: 'assassin',
    prefixes: ['Razor', 'Keen', 'Shadow', 'Lethal', 'Apex', 'Fated', 'Silver', 'Deadly'],
    nouns: ['Focus', 'Precision', 'Edge', 'Rhythm', 'Gaze', 'Gambit', 'Deadspot', 'Finesse'],
    manaBase: 20,
    cdBase: 2,
    magBase: 32,
    descTemplate: (m) => `Raises critical strike chance by +${m}% on your next attack.`,
  },
  {
    effectType: 'COUNTER_AMPLIFY',
    branch: 'Offense',
    roleId: 'fighter',
    prefixes: ['Bastion', 'Duelist', 'Stalwart', 'Blade', 'Vengeance', 'Champion', 'Crossguard', 'Gallant'],
    nouns: ['Riposte', 'Retort', 'Reprisal', 'Backlash', 'Parry', 'Clash', 'Counter', 'Rebuttal'],
    manaBase: 19,
    cdBase: 2,
    magBase: 32,
    descTemplate: (m) => `Amplifies your team counter-attack multiplier by +${m}% on enemy misses.`,
  },
  {
    effectType: 'CHAIN_OVERDRIVE',
    branch: 'Offense',
    roleId: 'fighter',
    prefixes: ['Crescendo', 'Combo', 'Cascading', 'Stormchain', 'Momentum', 'Fervor', 'Surgeblade', 'Unbroken'],
    nouns: ['Chain', 'Overdrive', 'Flurry', 'Cadence', 'Sequence', 'Escalation', 'Chorus', 'Rumble'],
    manaBase: 24,
    cdBase: 2,
    magBase: 22,
    descTemplate: (m) =>
      `Grants +${m}% Strike plus +15% bonus per skill cast by your team this match (up to +90% extra).`,
  },
  {
    effectType: 'GUARD_BREAK',
    branch: 'Offense',
    roleId: 'berserker',
    prefixes: ['Shatter', 'Sundering', 'Breaker', 'Colossus', 'Ruin', 'Earthshaker', 'Wrecking', 'Seismic'],
    nouns: ['Maul', 'Cleaver', 'Breach', 'Fracture', 'Hammer', 'Smash', 'Crush', 'Split'],
    manaBase: 28,
    cdBase: 3,
    magBase: 26,
    descTemplate: (m) =>
      `Shatters all enemy Barrier, Deflect, and Mirror Bounce wards and grants +${m}% next strike power.`,
  },
  {
    effectType: 'GLITCH_ENEMY',
    branch: 'Arcane & Sabotage',
    roleId: 'assassin',
    prefixes: ['Void', 'Hex', 'Static', 'Mirage', 'Cipher', 'Dusk', 'Spectral', 'Phantom'],
    nouns: ['Veil', 'Scramble', 'Illusion', 'Corruptor', 'Fog', 'Shroud', 'Jitter', 'Haze'],
    manaBase: 24,
    cdBase: 2,
    magBase: 3,
    durBase: 3,
    descTemplate: (_m, d = 4) =>
      `Glitches and obscures the shared question for enemies for ${d}s at round start.`,
  },
  {
    effectType: 'OPTION_SCRAMBLE',
    branch: 'Arcane & Sabotage',
    roleId: 'assassin',
    prefixes: ['Labyrinth', 'Riddle', 'Twisted', 'Kaleido', 'Trickster', 'Vertigo', 'Maelstrom', 'Delirium'],
    nouns: ['Cipher', 'Maze', 'Shuffle', 'Shufflehex', 'Swap', 'Jumble', 'Blur', 'Whirl'],
    manaBase: 26,
    cdBase: 3,
    magBase: 5,
    durBase: 5,
    descTemplate: (_m, d = 5) =>
      `Scrambles opposing A/B/C/D choice order and masks labels for ${d}s while halving their strike buff.`,
  },
  {
    effectType: 'HASTE_ENEMY_CLOCK',
    branch: 'Chronomancy',
    roleId: 'chronomancer',
    prefixes: ['Chrono', 'Temporal', 'Sandglass', 'Warp', 'Slipstream', 'Paradox', 'Tachyon', 'Pendulum'],
    nouns: ['Pulse', 'Fracture', 'Drift', 'Surge', 'Hourglass', 'Rift', 'Quickening', 'Vortex'],
    manaBase: 24,
    cdBase: 2,
    magBase: 55,
    durBase: 5,
    descTemplate: (m, d = 5) =>
      `Accelerates enemy round timer speed by +${m}% for ${d}s without snapping backward.`,
  },
  {
    effectType: 'SILENCE_ENEMY',
    branch: 'Arcane & Sabotage',
    roleId: 'mage',
    prefixes: ['Null', 'Rune', 'Bind', 'Suppress', 'Censor', 'Mute', 'Forbidding', 'Stillwater'],
    nouns: ['Seal', 'Silence', 'Gag', 'Lock', 'Ward', 'Shackle', 'Edict', 'Hush'],
    manaBase: 26,
    cdBase: 3,
    magBase: 4,
    durBase: 4,
    descTemplate: (_m, d = 4) => `Silences enemy active skill casting for ${d}s.`,
  },
  {
    effectType: 'BURN_DOT',
    branch: 'Arcane & Sabotage',
    roleId: 'mage',
    prefixes: ['Pyre', 'Solar', 'Ember', 'Inferno', 'Cinder', 'Draconic', 'Hellfire', 'Sunflare'],
    nouns: ['Flare', 'Brand', 'Combustion', 'Blaze', 'Meteor', 'Torrent', 'Ashfall', 'Cauterize'],
    manaBase: 24,
    cdBase: 2,
    magBase: 45,
    descTemplate: (m) =>
      `Deals ${Math.round(m * 0.6)} immediate Burn DMG and inflicts ${Math.round(m * 0.65)} round-end Burn DoT.`,
  },
  {
    effectType: 'DEFLECT_SHIELD',
    branch: 'Defense & Reflection',
    roleId: 'tank',
    prefixes: ['Aegis', 'Tower', 'Iron', 'Obsidian', 'Adamant', 'Sentinel', 'Granite', 'Ironbark'],
    nouns: ['Deflection', 'Shield', 'Ward', 'Wall', 'Bulwark', 'Guard', 'Pavise', 'Rampart'],
    manaBase: 20,
    cdBase: 2,
    magBase: 32,
    descTemplate: (m) => `Deflects ${m}% of the next incoming enemy strike damage.`,
  },
  {
    effectType: 'BOUNCE_THORNS',
    branch: 'Defense & Reflection',
    roleId: 'tank',
    prefixes: ['Mirror', 'Thorn', 'Spiked', 'Karmic', 'Reflective', 'Echo', 'Bramble', 'Prismguard'],
    nouns: ['Carapace', 'Rebound', 'Mail', 'Prism', 'Retribution', 'Shell', 'Barbs', 'Spire'],
    manaBase: 24,
    cdBase: 2,
    magBase: 30,
    descTemplate: (m) => `Bounces ${m}% of received strike damage back onto the attacking team.`,
  },
  {
    effectType: 'TEAM_BARRIER',
    branch: 'Defense & Reflection',
    roleId: 'paladin',
    prefixes: ['Radiant', 'Holy', 'Templar', 'Dawn', 'Oath', 'Vanguard', 'Aurelian', 'Sunshield'],
    nouns: ['Barrier', 'Sanctuary', 'Shell', 'Curtain', 'Aegis', 'Mantle', 'Dome', 'Citadel'],
    manaBase: 24,
    cdBase: 2,
    magBase: 110,
    descTemplate: (m) => `Surrounds your squad with a ${m} HP protective barrier.`,
  },
  {
    effectType: 'STASIS_GUARD',
    branch: 'Defense & Reflection',
    roleId: 'paladin',
    prefixes: ['Sacred', 'Citadel', 'Immortal', 'Steel', 'Guardian', 'Unbroken', 'Stasis', 'Vigil'],
    nouns: ['Phalanx', 'Stance', 'Anchor', 'Bastion', 'Stand', 'Covenant', 'Lockdown', 'Redoubt'],
    manaBase: 28,
    cdBase: 3,
    magBase: 40,
    descTemplate: (m) =>
      `Deflects ${m}%, adds +${Math.round(m * 1.5)} Barrier HP, and clears Glitch and Silence from your team.`,
  },
  {
    effectType: 'AEGIS_CONVERSION',
    branch: 'Defense & Reflection',
    roleId: 'paladin',
    prefixes: ['Oathkeeper', 'Martyr', 'Savior', 'Blessed', 'Virtue', 'Consecrated', 'Valorheart', 'Solaris'],
    nouns: ['Vow', 'Conversion', 'Pledge', 'Reprieve', 'Chalice', 'Bastion', 'Grace', 'Ward'],
    manaBase: 26,
    cdBase: 3,
    magBase: 35,
    descTemplate: (m) =>
      `Arms ${Math.min(85, m)}% Deflect and converts 50% of mitigated incoming damage into Team HP + 15 MP.`,
  },
  {
    effectType: 'HINT_SELF',
    branch: 'Support & Wisdom',
    roleId: 'mage',
    prefixes: ['Axiom', 'Scholar', 'Theorem', 'Lexicon', 'Insight', 'Sage', 'Astute', 'Codex'],
    nouns: ['Whisper', 'Deduction', 'Clue', 'Notation', 'Key', 'Proof', 'Margin', 'Glint'],
    manaBase: 20,
    cdBase: 2,
    magBase: 1,
    descTemplate: (m) =>
      `Reveals a civil engineering formula hint and eliminates ${m} wrong option(s) for you.`,
  },
  {
    effectType: 'HINT_ALLIES',
    branch: 'Support & Wisdom',
    roleId: 'support',
    prefixes: ['Guild', 'Tactician', 'Herald', 'Unity', 'Banner', 'Oracle', 'Rally', 'Chorus'],
    nouns: ['Beacon', 'Signal', 'Counsel', 'Briefing', 'Resonance', 'Directive', 'Clarion', 'Call'],
    manaBase: 24,
    cdBase: 2,
    magBase: 1,
    descTemplate: (m) =>
      `Support skill: shares formula insight and eliminates ${m} wrong option(s) for your entire team.`,
  },
  {
    effectType: 'REVEAL_ANSWER',
    branch: 'Support & Wisdom',
    roleId: 'mage',
    prefixes: ['True', 'Diviner', 'Omniscient', 'Celestial', 'Grand', 'Akashic', 'Prophet', 'Starborn'],
    nouns: ['Sight', 'Revelation', 'Answer', 'Verdict', 'Scripture', 'Vision', 'Oracle', 'Epiphany'],
    manaBase: 46,
    cdBase: 4,
    magBase: 10,
    descTemplate: (m) =>
      `Highlights the exact correct answer option and empowers your strike by +${m}%.`,
  },
  {
    effectType: 'TEAM_HEAL',
    branch: 'Support & Wisdom',
    roleId: 'cleric',
    prefixes: ['Vital', 'Benediction', 'Spring', 'Seraphic', 'Renewing', 'Grace', 'Solace', 'Mending'],
    nouns: ['Mend', 'Hymn', 'Prayer', 'Elixir', 'Pulse', 'Chant', 'Balm', 'Revival'],
    manaBase: 24,
    cdBase: 2,
    magBase: 115,
    descTemplate: (m) => `Restores ${m} HP to your team's shared health pool.`,
  },
  {
    effectType: 'CLEANSE_TEAM',
    branch: 'Support & Wisdom',
    roleId: 'cleric',
    prefixes: ['Pure', 'Clarity', 'Bell', 'Sanctified', 'Luminous', 'Dawn', 'Silver', 'Crystal'],
    nouns: ['Cleanse', 'Dispel', 'Absolution', 'Wash', 'Rite', 'Chime', 'Purge', 'Release'],
    manaBase: 18,
    cdBase: 2,
    magBase: 60,
    descTemplate: (m) =>
      `Removes all active hexes (Glitch, Clock Haste, Silence, Scramble) and heals ${m} HP.`,
  },
  {
    effectType: 'LOCKOUT_BREAKER',
    branch: 'Support & Wisdom',
    roleId: 'support',
    prefixes: ['Second', 'Unbowed', 'Resilient', 'Defiant', 'Dawnbreak', 'Phoenix', 'Tactical', 'Revive'],
    nouns: ['Wind', 'Chance', 'Reprieve', 'Rally', 'Uprising', 'Comeback', 'Turnaround', 'Rebound'],
    manaBase: 28,
    cdBase: 3,
    magBase: 75,
    descTemplate: (m) =>
      `Clears team round lockout & wrong-answer locks so your squad can strike again (or grants ${m} Barrier HP + 20% Strike).`,
  },
  {
    effectType: 'MANA_SURGE',
    branch: 'Chronomancy',
    roleId: 'support',
    prefixes: ['Aether', 'Wellspring', 'Arcane', 'Flow', 'Font', 'Leyline', 'Mana', 'Astral'],
    nouns: ['Surge', 'Conduit', 'Bloom', 'Infusion', 'Stream', 'Core', 'Tide', 'Spark'],
    manaBase: 8,
    cdBase: 3,
    magBase: 35,
    descTemplate: (m) => `Channels leyline energy to restore ${m} MP immediately.`,
  },
  {
    effectType: 'TEAM_MP_SURGE',
    branch: 'Chronomancy',
    roleId: 'support',
    prefixes: ['Squad', 'Choir', 'Resonant', 'Shared', 'Conclave', 'Harmonic', 'Sympathy', 'Beacon'],
    nouns: ['Well', 'Cadence', 'Reservoir', 'Chorus', 'Vessel', 'Wave', 'Ripple', 'Tribute'],
    manaBase: 12,
    cdBase: 3,
    magBase: 24,
    descTemplate: (m) => `Restores ${m} MP simultaneously to every member of your team.`,
  },
  {
    effectType: 'COOLDOWN_RESET',
    branch: 'Chronomancy',
    roleId: 'chronomancer',
    prefixes: ['Rewind', 'Cycle', 'Echo', 'Loop', 'Reset', 'Flux', 'Reverse', 'Spiral'],
    nouns: ['Dial', 'Chime', 'Snap', 'Pendulum', 'Turn', 'Tick', 'Pulse', 'Anchor'],
    manaBase: 26,
    cdBase: 3,
    magBase: 1,
    descTemplate: (m) => `Reduces active cooldowns on your other equipped skills by ${m} round(s).`,
  },
  {
    effectType: 'MANA_DRAIN',
    branch: 'Arcane & Sabotage',
    roleId: 'mage',
    prefixes: ['Siphon', 'Leech', 'Wither', 'Hollow', 'Dusk', 'Void', 'Nether', 'Abyssal'],
    nouns: ['Tap', 'Drain', 'Bite', 'Tether', 'Rupture', 'Vortex', 'Snare', 'Feast'],
    manaBase: 22,
    cdBase: 2,
    magBase: 24,
    descTemplate: (m) =>
      `Drains up to ${Math.round(m * 0.65)} MP from opposing combatants to replenish yours and adds +15% Strike.`,
  },
  {
    effectType: 'SPEED_CAST',
    branch: 'Offense',
    roleId: 'ranger',
    prefixes: ['Swift', 'Wind', 'Falcon', 'Quicksilver', 'Fleet', 'Zephyr', 'Snap', 'Lightning'],
    nouns: ['Step', 'Draw', 'Dash', 'Reflex', 'Tempo', 'Gale', 'Feather', 'Flash'],
    manaBase: 18,
    cdBase: 2,
    magBase: 24,
    descTemplate: (m) =>
      `Grants +${m}% quick-strike power, +12% Crit Chance, and refunds 35% of MP spent.`,
  },
  {
    effectType: 'DOMAIN_EXPANSION',
    branch: 'Chronomancy',
    roleId: 'chronomancer',
    prefixes: ['Sovereign', 'Astral', 'Eternal', 'Royal', 'Crown', 'Mythic', 'Celestial', 'Infinite'],
    nouns: ['Domain', 'Sanctum', 'Horizon', 'Citadel', 'Throne', 'Eclipse', 'Realm', 'Sanctuary'],
    manaBase: 44,
    cdBase: 4,
    magBase: 50,
    durBase: 6,
    descTemplate: (m, d = 6) =>
      `Unleashes a ${d}s domain that glitches foes, hastens their clock, and grants +${m}% strike power.`,
  },
];

const RARITY_MULTIPLIER: Record<SkillRarity, number> = {
  Common: 1.0,
  Rare: 1.28,
  Epic: 1.58,
  Legendary: 1.95,
  Mythical: 2.38,
  'God Tier': 2.9,
};

const RARITY_TITLE_MODS: Record<SkillRarity, string[]> = {
  Common: ['Initiate', 'Novice', 'Field', 'Guild', 'Squire'],
  Rare: ['Adept', 'Tempered', 'Runed', 'Keen', 'Vanguard'],
  Epic: ['Master', 'Arcane', 'Exalted', 'Grand', 'High'],
  Legendary: ['Sovereign', 'Imperium', 'Crown', 'Archon', 'Heroic'],
  Mythical: ['Mythic', 'Astral', 'Transcendent', 'Elder', 'Radiant'],
  'God Tier': ['Deific', 'Omnipotent', 'Celestial', 'Empyrean', 'Prime'],
};

const REALM_TAGS: string[] = [
  'the Spire',
  'Solstice',
  'Bastion',
  'Ironwatch',
  'Starfall',
  'Silverleaf',
  'Abyssal Dawn',
  'Citadel',
  'Aether',
  'Stormreach',
  'Vanguard',
  'Highgate',
];

interface TacticalStyle {
  tag: string;
  magMult: number;
  mpDelta: number;
  cdDelta: number;
  durDelta: number;
  universalRole: boolean;
  flavorWords: string[];
  note: string;
}

const TACTICAL_STYLES: TacticalStyle[] = [
  {
    tag: 'Balanced',
    magMult: 1.0,
    mpDelta: 0,
    cdDelta: 0,
    durDelta: 0,
    universalRole: false,
    flavorWords: ['Art', 'Form', 'Rite', 'Technique'],
    note: '',
  },
  {
    tag: 'Swift',
    magMult: 0.85,
    mpDelta: -4,
    cdDelta: -1,
    durDelta: -0.5,
    universalRole: false,
    flavorWords: ['Quickdraw', 'Flash', 'Haste', 'Snap'],
    note: 'Swift-cast discipline: lower MP cost & faster cooldown.',
  },
  {
    tag: 'Overcharged',
    magMult: 1.25,
    mpDelta: 8,
    cdDelta: 1,
    durDelta: 0.5,
    universalRole: false,
    flavorWords: ['Surge', 'Apex', 'Burst', 'Storm'],
    note: 'Overcharged discipline: amplified output at higher MP & cooldown.',
  },
  {
    tag: 'Guild',
    magMult: 1.0,
    mpDelta: 2,
    cdDelta: 0,
    durDelta: 0,
    universalRole: true,
    flavorWords: ['Accord', 'Union', 'Pact', 'Concord'],
    note: 'Universal Guild adaptation: full 100% power for any Role.',
  },
  {
    tag: 'Focused',
    magMult: 1.12,
    mpDelta: 5,
    cdDelta: 0,
    durDelta: 1.5,
    universalRole: true,
    flavorWords: ['Zenith', 'Focus', 'Resolve', 'Oath'],
    note: 'Focused universal discipline: reinforced effect & extended window.',
  },
];

function hasAdjacentDuplicateWords(text: string): boolean {
  return /\b(\w+)\s+\1\b/i.test(text);
}

function buildUniqueSkillName(
  arch: ArchetypeBlueprint,
  rarity: SkillRarity,
  style: TacticalStyle,
  seq: number,
  occurrence: number,
  usedNames: Set<string>
): string {
  const mods = RARITY_TITLE_MODS[rarity];
  const prefix = arch.prefixes[(occurrence * 3 + seq) % arch.prefixes.length];
  const noun = arch.nouns[(seq * 5 + occurrence * 2 + 1) % arch.nouns.length];
  const mod = mods[(seq + occurrence) % mods.length];
  const flavor = style.flavorWords[(seq + occurrence) % style.flavorWords.length];
  const realm = REALM_TAGS[(seq * 3 + occurrence) % REALM_TAGS.length];

  const candidates = [
    `${prefix} ${noun}`,
    `${mod} ${prefix} ${noun}`,
    `${prefix} ${noun} of ${realm}`,
    `${flavor} of ${prefix} ${noun}`,
    `${prefix} ${flavor}: ${noun}`,
    `${mod} ${prefix} ${noun} of ${realm}`,
  ];

  for (const cand of candidates) {
    if (!hasAdjacentDuplicateWords(cand) && !usedNames.has(cand)) {
      usedNames.add(cand);
      return cand;
    }
  }

  for (let i = 0; i < arch.prefixes.length * arch.nouns.length; i++) {
    const p = arch.prefixes[(seq + i) % arch.prefixes.length];
    const n = arch.nouns[(occurrence + i * 3) % arch.nouns.length];
    const r = REALM_TAGS[(seq + i) % REALM_TAGS.length];
    const m = mods[(seq + i) % mods.length];
    const cand = `${m} ${p} ${n} of ${r}`;
    if (!hasAdjacentDuplicateWords(cand) && !usedNames.has(cand)) {
      usedNames.add(cand);
      return cand;
    }
  }

  const fallback = `${mod} ${prefix} ${noun} #${seq + 1}`;
  usedNames.add(fallback);
  return fallback;
}

function buildFullSkillCatalog(): SkillDefinition[] {
  const list: SkillDefinition[] = [...SIGNATURE_SKILLS, ...RACIAL_SKILLS];
  const usedNames = new Set<string>(list.map((s) => s.name));
  const countsByRarity: Record<SkillRarity, number> = {
    Common: 0,
    Rare: 0,
    Epic: 0,
    Legendary: 0,
    Mythical: 0,
    'God Tier': 0,
  };
  for (const s of list) countsByRarity[s.rarity] += 1;

  // Guarantee 108 unique skills per rarity tier across all 6 rarities (648 total skills)
  const TARGET_PER_RARITY = 108;

  for (const rarity of SKILL_RARITIES) {
    const mult = RARITY_MULTIPLIER[rarity];
    const spCost = RARITY_SP_COST[rarity];
    let seq = 0;

    while (countsByRarity[rarity] < TARGET_PER_RARITY) {
      const arch = ARCHETYPES[seq % ARCHETYPES.length];
      const occurrence = Math.floor(seq / ARCHETYPES.length);
      const style = TACTICAL_STYLES[occurrence % TACTICAL_STYLES.length];

      const isDiscrete =
        arch.effectType === 'HINT_SELF' ||
        arch.effectType === 'HINT_ALLIES' ||
        arch.effectType === 'COOLDOWN_RESET';

      const mag = isDiscrete
        ? arch.effectType === 'COOLDOWN_RESET'
          ? rarity === 'Mythical' || rarity === 'God Tier'
            ? 2
            : 1
          : rarity === 'Common' || rarity === 'Rare'
          ? 1
          : 2
        : Math.max(1, Math.round(arch.magBase * mult * style.magMult));

      const dur = arch.durBase
        ? Math.max(
            2,
            Math.min(
              14,
              Math.round((arch.durBase + (mult - 1) * 3.5 + style.durDelta) * 2) / 2
            )
          )
        : undefined;

      const manaCost = Math.max(
        6,
        Math.min(72, Math.round(arch.manaBase + (mult - 1) * 10 + style.mpDelta))
      );

      const cooldownRounds = Math.min(
        5,
        Math.max(1, arch.cdBase + (rarity === 'God Tier' ? 1 : 0) + style.cdDelta)
      );

      const assignedRole: RoleId | 'universal' = style.universalRole
        ? 'universal'
        : arch.roleId;

      const slug = rarity.toLowerCase().replace(/\s+/g, '_');
      const id = `gen_${slug}_${seq + 1}`;
      const name = buildUniqueSkillName(arch, rarity, style, seq, occurrence, usedNames);
      const baseDesc = arch.descTemplate(mag, dur);
      const description = style.note ? `${baseDesc} ${style.note}` : baseDesc;

      list.push({
        id,
        name,
        rarity,
        branch: arch.branch,
        roleId: assignedRole,
        effectType: arch.effectType,
        manaCost,
        cooldownRounds,
        baseMagnitude: mag,
        ...(dur ? { durationSeconds: dur } : {}),
        spCost,
        maxLevel: rarity === 'God Tier' ? 3 : 5,
        description,
      });

      countsByRarity[rarity] += 1;
      seq += 1;
    }
  }

  return list;
}

export const ARENA_SKILLS: SkillDefinition[] = buildFullSkillCatalog();

const SKILL_MAP = new Map<string, SkillDefinition>(ARENA_SKILLS.map((s) => [s.id, s]));
const ARCHETYPE_MAP = new Map<SkillEffectType, ArchetypeBlueprint>(
  ARCHETYPES.map((a) => [a.effectType, a])
);

export function getSkillById(id: string): SkillDefinition | undefined {
  return SKILL_MAP.get(id);
}

/**
 * Computes effective skill magnitude and duration factoring in:
 * 1) Skill upgrade level (+18% potency & +0.5s duration per level above Lv.1, discrete counts scaling at Lv.2/Lv.4)
 * 2) Off-role penalty: skills outside the player's active main Role are reduced by 50%.
 */
export function getEffectiveSkillMagnitude(
  skill: SkillDefinition,
  activeRoleId: RoleId,
  level = 1
): {
  magnitude: number;
  durationSeconds?: number;
  isOffRole: boolean;
  multiplier: number;
} {
  const safeLevel = Math.max(1, Math.min(skill.maxLevel, level));
  const isOffRole = skill.roleId !== 'universal' && skill.roleId !== activeRoleId;
  const roleFactor = isOffRole ? 0.5 : 1.0;
  const levelFactor = 1 + (safeLevel - 1) * 0.18;
  const multiplier = roleFactor * levelFactor;

  const isDiscreteCount =
    skill.effectType === 'HINT_SELF' ||
    skill.effectType === 'HINT_ALLIES' ||
    skill.effectType === 'COOLDOWN_RESET';

  let magnitude: number;
  if (isDiscreteCount) {
    const levelBonus = Math.floor(safeLevel / 2);
    const scaled = Math.min(3, Math.round(skill.baseMagnitude) + levelBonus);
    magnitude = isOffRole ? Math.max(1, Math.floor(scaled * 0.5)) : scaled;
  } else {
    magnitude = Math.max(1, Math.round(skill.baseMagnitude * multiplier));
  }

  const durationSeconds = skill.durationSeconds
    ? Math.max(
        1.5,
        Math.round((skill.durationSeconds + (safeLevel - 1) * 0.5) * roleFactor * 10) / 10
      )
    : undefined;

  return { magnitude, durationSeconds, isOffRole, multiplier };
}

/**
 * Generates a live level-aware & role-aware description showing current effective values.
 */
export function formatSkillDescription(
  skill: SkillDefinition,
  activeRoleId: RoleId,
  level = 1
): string {
  const eff = getEffectiveSkillMagnitude(skill, activeRoleId, level);
  const arch = ARCHETYPE_MAP.get(skill.effectType);
  if (!arch) return skill.description;

  const baseText = arch.descTemplate(eff.magnitude, eff.durationSeconds);
  if (skill.speciesOnly) {
    return `${getSpeciesById(skill.speciesOnly).name} Exclusive: ${baseText}`;
  }
  return baseText;
}

export function getRarityCounts(): Record<SkillRarity, number> {
  const out: Record<SkillRarity, number> = {
    Common: 0,
    Rare: 0,
    Epic: 0,
    Legendary: 0,
    Mythical: 0,
    'God Tier': 0,
  };
  for (const s of ARENA_SKILLS) out[s.rarity] += 1;
  return out;
}
