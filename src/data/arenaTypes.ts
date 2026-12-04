/**
 * Domain types for the Guild Arena medieval-fantasy team battle mode.
 */

export type GuildRank = 'F' | 'E' | 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';

export type SkillRarity =
  | 'Common'
  | 'Rare'
  | 'Epic'
  | 'Legendary'
  | 'Mythical'
  | 'God Tier';

export type RoleId =
  | 'assassin'
  | 'fighter'
  | 'tank'
  | 'support'
  | 'mage'
  | 'ranger'
  | 'paladin'
  | 'cleric'
  | 'chronomancer'
  | 'berserker';

export type SpeciesId =
  | 'human'
  | 'elf'
  | 'dwarf'
  | 'dragonkin'
  | 'demon'
  | 'seraphim'
  | 'beastkin'
  | 'lich'
  | 'automaton'
  | 'fae';

export type SkillBranch =
  | 'Offense'
  | 'Arcane & Sabotage'
  | 'Defense & Reflection'
  | 'Support & Wisdom'
  | 'Chronomancy'
  | 'Racial Arts';

export type SkillEffectType =
  | 'GLITCH_ENEMY'
  | 'HASTE_ENEMY_CLOCK'
  | 'REVEAL_ANSWER'
  | 'HINT_SELF'
  | 'HINT_ALLIES'
  | 'DEFLECT_SHIELD'
  | 'BOUNCE_THORNS'
  | 'POWER_STRIKE'
  | 'PIERCE_ARMOR'
  | 'CRIT_SURGE'
  | 'TEAM_HEAL'
  | 'TEAM_BARRIER'
  | 'MANA_SURGE'
  | 'MANA_DRAIN'
  | 'COOLDOWN_RESET'
  | 'COUNTER_AMPLIFY'
  | 'SILENCE_ENEMY'
  | 'CLEANSE_TEAM'
  | 'EXECUTE_STRIKE'
  | 'LIFESTEAL_STRIKE'
  | 'BURN_DOT'
  | 'SPEED_CAST'
  | 'STASIS_GUARD'
  | 'DOMAIN_EXPANSION'
  | 'LOCKOUT_BREAKER'
  | 'TEAM_MP_SURGE'
  | 'CHAIN_OVERDRIVE'
  | 'AEGIS_CONVERSION'
  | 'OPTION_SCRAMBLE'
  | 'GUARD_BREAK';

export interface SkillDefinition {
  id: string;
  name: string;
  rarity: SkillRarity;
  branch: SkillBranch;
  /** Primary role affinity. `'universal'` suffers no off-role penalty; otherwise off-role casts deal 50%. */
  roleId: RoleId | 'universal';
  /** Optional species exclusivity: only this species can unlock/equip this skill. */
  speciesOnly?: SpeciesId;
  effectType: SkillEffectType;
  manaCost: number;
  cooldownRounds: number;
  /** Base numeric magnitude (damage %, shield %, heal HP, seconds, or eliminated count). */
  baseMagnitude: number;
  /** Duration in seconds for timed effects (glitch, clock haste, silence, domain). */
  durationSeconds?: number;
  /** Prerequisite skill ID inside the skill tree, if any. */
  prereqSkillId?: string;
  /** Cost in Skill Points to unlock level 1 (or upgrade per level). */
  spCost: number;
  maxLevel: number;
  description: string;
}

export interface RoleDefinition {
  id: RoleId;
  name: string;
  epithet: string;
  summary: string;
  masteryName: string;
  masteryDescription: string;
  statBonuses: {
    hp: number;
    mp: number;
    atk: number;
    def: number;
    spd: number;
    intel: number;
    critPct: number;
  };
  starterSkillIds: string[];
}

export interface SpeciesDefinition {
  id: SpeciesId;
  name: string;
  origin: string;
  passiveName: string;
  passiveDescription: string;
  statBonuses: {
    hp: number;
    mp: number;
    atk: number;
    def: number;
    spd: number;
    intel: number;
    critPct: number;
  };
  exclusiveSkillIds: string[];
}

export interface AdventurerProfile {
  uid: string;
  displayName: string;
  speciesId: SpeciesId;
  roleId: RoleId;
  /** True after the player confirms their initial free Role + Species selection. */
  hasSelectedBuild?: boolean;
  /** True after the player touches the Holy Orb and receives their 6 random starting skills. */
  hasReceivedBlessing?: boolean;
  /** Awakening epoch version; profiles below the active global epoch are reset to re-awaken. */
  awakeningVersion?: number;
  /** Cumulative Combat Power penalty (-500 per post-onboarding Role/Species switch). */
  combatPowerPenalty?: number;
  skillPoints: number;
  /** Cumulative Combat Power earned from Guild Arena matches (monotonically increases; never drops on defeat). */
  battleCombatPower?: number;
  /**
   * Cumulative credit from practice: by-topic drills and Gillesania papers.
   * Feeds the appraisal stats as a slower tier than arena wins, so training
   * grows an adventurer without inflating PvP results. Optional so profiles
   * written before this existed load unchanged.
   */
  trainingPoints?: number;
  wins: number;
  losses: number;
  matchesPlayed: number;
  winStreak: number;
  totalCorrectAnswers: number;
  totalSolveMs: number;
  avgSolveMs: number;
  rankTier: GuildRank;
  /** Map of skillId -> unlocked level (1..maxLevel). */
  unlockedSkills: Record<string, number>;
  /** Up to 4 active skill IDs slotted on the combat bar. */
  equippedSkillIds: string[];
  updatedAt: string;
}

export interface AppraisalStats {
  hp: number;
  mp: number;
  atk: number;
  def: number;
  spd: number;
  intel: number;
  critPct: number;
  combatPower: number;
  combatPowerPenalty?: number;
  /** Attribute multiplier applied from Guild Rank promotions (1.10^rankIndex). */
  rankMultiplier?: number;
  /** Cumulative attribute boost percentage from Guild Rank promotions (e.g., 10, 21, 33). */
  rankPromotionBonusPct?: number;
}

export interface AppraisalSnapshot {
  uid: string;
  name: string;
  isBot?: boolean;
  botDifficulty?: BotDifficulty;
  team: ArenaTeam;
  speciesId: SpeciesId;
  roleId: RoleId;
  rankTier: GuildRank;
  rankScore: number;
  title: string;
  wins: number;
  losses: number;
  /** Credit earned from drills and Gillesania papers; grows appraisal stats. */
  trainingPoints?: number;
  winRatePct: number;
  avgSolveSeconds: number;
  winStreak: number;
  stats: AppraisalStats;
  equippedSkills: {
    id: string;
    name: string;
    rarity: SkillRarity;
    roleId: RoleId | 'universal';
    level: number;
    isOffRole: boolean;
    effectiveMagnitude: number;
  }[];
}

export type ArenaTeam = 'red' | 'blue';
export type BotDifficulty = 'Novice' | 'Veteran' | 'Grandmaster';
export type QuestionDifficultyTier = 'Easy' | 'Moderate' | 'Hard' | 'Masterwork';

export interface ArenaTeamState {
  hp: number;
  maxHp: number;
  /** Locked out of answering the current shared question after submitting a wrong answer. */
  lockedOutRound: number | null;
  /** Empowered counter-attack ready when the opposing team misses. */
  counterMultiplier: number;
  /** Timestamp (epoch ms) until which shared question prompt is glitched for this team. */
  glitchedUntil: number;
  /** Timestamp (epoch ms) until which round clock ticks faster for this team. */
  clockHasteUntil: number;
  clockHasteFactor: number;
  /** Timestamp (epoch ms) when the active clock haste window started, used to integrate extra elapsed time without rewinding. */
  clockHasteStartAt?: number;
  /** Accumulated extra clock seconds already drained by completed clock-haste effects in this round. */
  clockPenaltySec?: number;
  /** Timestamp (epoch ms) until which active skills are silenced for this team. */
  silencedUntil: number;
  /** Timestamp (epoch ms) until which answer option order and labels are scrambled for this team. */
  scrambleUntil?: number;
  /** Active deflect mitigation percentage (0..85) awaiting the next incoming attack. */
  deflectPct: number;
  /** Percentage (0..100) of deflected damage converted into Team HP + MP when triggered. */
  deflectHealPct?: number;
  /** Active mirror bounce percentage (0..85) returning damage to the attacker on hit. */
  bouncePct: number;
  /** Next attack power multiplier bonus (e.g. +0.35 = +35%). */
  nextStrikeBonus: number;
  /** Armor pierce percentage ignoring target DEF on next hit. */
  armorPiercePct: number;
  /** Next attack extra crit chance bonus (0..100). */
  bonusCritPct: number;
  /** Percentage of next strike's final damage converted into Team HP (0..100). */
  lifestealPct?: number;
  /** Temporary HP barrier absorbed before team HP. */
  barrierHp: number;
  /** Burn damage applied at round transition. */
  burnDamage: number;
  /** Support ally hint payload visible to everyone on this team for current round. */
  allyHintRound: number | null;
  allyHintText: string | null;
  allyEliminatedOptions: string[];
}

export interface ArenaCombatPlayerState {
  uid: string;
  name: string;
  team: ArenaTeam;
  isHost: boolean;
  isBot: boolean;
  botDifficulty?: BotDifficulty;
  mp: number;
  maxMp: number;
  /** Map of skillId -> round index when skill becomes ready again. */
  cooldowns: Record<string, number>;
  damageDealt: number;
  damageBounced: number;
  healingDone: number;
  correctCount: number;
  wrongCount: number;
  skillsCast: number;
  /** Cumulative milliseconds spent on correctly solved rounds for real match avgSolveMs calculation. */
  totalSolveMs?: number;
  ready: boolean;
  appraisal: AppraisalSnapshot;
}

export interface ArenaCombatLogEntry {
  id: string;
  at: number;
  round: number;
  team: ArenaTeam | 'neutral';
  actorName: string;
  kind: 'strike' | 'counter' | 'miss' | 'skill' | 'deflect' | 'bounce' | 'heal' | 'system';
  text: string;
  value?: number;
}

export interface ArenaBattleState {
  status: 'lobby' | 'appraisal' | 'live' | 'finished';
  teamSizeCap: number;
  allowBots: boolean;
  botCountPerTeam: number;
  botDifficulty: BotDifficulty;
  appraisalEndsAt: number;
  roundIndex: number;
  roundStartedAt: number;
  roundDurationSec: number;
  /** Ordered team tags for every correct hit landed so far in the active round (drives 100% / 50% / 25% wave scaling). */
  roundHitSequence?: ArenaTeam[];
  /** Per-player outcome recorded in the active round so each player gets one attempt unless swept/ended. */
  roundPlayerResults?: Record<string, 'correct' | 'wrong'>;
  /** Set to uid of winning/finishing solver (or 'STALEMATE') when the active round is over and ready to advance. */
  roundClaimedBy: string | null;
  roundClaimedTeam: ArenaTeam | null;
  roundSummaryText: string | null;
  winnerTeam: ArenaTeam | null;
  red: ArenaTeamState;
  blue: ArenaTeamState;
  players: Record<string, ArenaCombatPlayerState>;
  logs: ArenaCombatLogEntry[];
  updatedAt: number;
}
