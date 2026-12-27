export type BrawlerId =
  | 'shelly'
  | 'colt'
  | 'piper'
  | 'barley'
  | 'bull'
  | 'spike'
  | 'crow'
  | 'max'
  | 'brock';

export type AttackKind = 'shotgun' | 'burst' | 'sniper' | 'thrower' | 'tank' | 'cluster';

export type GameMode = 'showdown' | 'duel' | 'team3v3' | 'tutorial';

export type AppScreen = 'title' | 'lobby' | 'playing' | 'paused' | 'gameover';

export type LobbyModal =
  | 'none'
  | 'brawlers'
  | 'boxes'
  | 'shop'
  | 'trophyRoad'
  | 'fame'
  | 'brawlPass'
  | 'settings'
  | 'online'
  | 'devPanel';

export type BoxType = 'regular' | 'big' | 'mega' | 'starrDrop';

export type RarityId = 'rare' | 'superRare' | 'epic' | 'mythic' | 'legendary';

export type FamePlanetId = 'earth' | 'lunar' | 'martian' | 'saturnian' | 'solar' | 'meteoric';

export interface FameRankInfo {
  planetId: FamePlanetId;
  planetName: string;
  tierRoman: 'I' | 'II' | 'III';
  label: string;
  levelIndex: number; // 0..17
  progressInLevel: number;
  requiredForLevel: number;
  color: string;
  accent: string;
  isMax: boolean;
}

export interface QuestItem {
  id: string;
  title: string;
  kind: 'wins' | 'damage' | 'crates' | 'brawler' | 'supers' | 'top3';
  period: 'daily' | 'seasonal';
  target: number;
  progress: number;
  tokenReward: number;
  claimed: boolean;
  brawlerId?: BrawlerId;
}

export type PassRewardKind =
  | 'coins'
  | 'powerPoints'
  | 'credits'
  | 'gems'
  | 'box'
  | 'starrDrop'
  | 'pin'
  | 'skin'
  | 'title';

export interface PassReward {
  kind: PassRewardKind;
  amount: number;
  label: string;
  rarity: RarityId;
  boxType?: BoxType;
  skinId?: string;
  titleText?: string;
}

export interface PassTierDef {
  tier: number;
  tokensRequired: number;
  free: PassReward;
  paid: PassReward;
  plus: PassReward;
}

export interface BrawlerDef {
  id: BrawlerId;
  name: string;
  role: string;
  roleColor: string;
  rarity: 'Начальный' | 'Редкий' | 'Сверхредкий' | 'Эпический' | 'Мифический' | 'Легендарный';
  rarityColor: string;
  attackKind: AttackKind;
  maxHp: number;
  speed: number;
  range: number;
  damage: number;
  pellets: number;
  spreadDeg: number;
  reloadTime: number;
  bulletSpeed: number;
  bulletRadius: number;
  superName: string;
  superDescription: string;
  superDamage: number;
  superChargePerHit: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  hatColor: string;
  weaponType: 'shotgun' | 'pistols' | 'rifle' | 'bottle' | 'heavy' | 'cactus' | 'daggers' | 'blaster' | 'bazooka';
  unlockPriceGems: number;
}

export interface BoxesInventory {
  regular: number;
  big: number;
  mega: number;
  starrDrop: number;
}

export interface CustomOffer {
  id: string;
  title: string;
  description: string;
  priceGems: number;
  priceCoins: number;
  rewardType: 'coins' | 'gems' | 'powerPoints' | 'megaBox' | 'brawler';
  rewardAmount: number;
  rewardBrawlerId: BrawlerId | null;
  expiresAt: number;
  active: boolean;
}

export interface ShopConfig {
  freeAll: boolean;
  customOffer: CustomOffer | null;
}

export interface PlayerProfile {
  uid: string;
  username: string;
  usernameLower: string;
  trophies: number;
  coins: number;
  gems: number;
  powerPoints: number;
  credits: number;
  famePoints: number;
  unlockedBrawlers: BrawlerId[];
  selectedBrawler: BrawlerId;
  brawlerLevels: Record<string, number>;
  boxes: BoxesInventory;
  claimedTrophyMilestones: number[];
  infiniteBoxes: boolean;
  wins: number;
  // Brawl Pass (3 tracks)
  passTokens: number;
  passTierLevel: 0 | 1 | 2; // 0 = Free, 1 = Brawl Pass, 2 = Brawl Pass Plus
  claimedPassFree: number[];
  claimedPassPaid: number[];
  claimedPassPlus: number[];
  // Quests & Cosmetics
  quests: QuestItem[];
  unlockedSkins: string[];
  unlockedPins: string[];
  unlockedTitles: string[];
  selectedTitle: string;
  // Interactive tutorial flag
  tutorialCompleted: boolean;
}

export interface ShopItem {
  id: string;
  title: string;
  subtitle: string;
  kind: 'coins' | 'powerPoints' | 'box' | 'brawler' | 'custom';
  priceCoins: number;
  priceGems: number;
  rewardAmount: number;
  boxType?: BoxType;
  brawlerId?: BrawlerId;
  accent: string;
  expiresAt?: number;
  isLimited?: boolean;
}

export interface BoxRewardItem {
  kind: 'coins' | 'powerPoints' | 'gems' | 'credits' | 'brawler' | 'skin' | 'pin';
  amount: number;
  brawlerId?: BrawlerId;
  skinId?: string;
  rarity: RarityId;
  label: string;
}

export interface TrophyMilestone {
  trophies: number;
  rewardType: 'coins' | 'gems' | 'powerPoints' | 'box' | 'brawler';
  amount: number;
  boxType?: BoxType;
  brawlerId?: BrawlerId;
  label: string;
}

export interface Tile {
  x: number;
  y: number;
  type: 'empty' | 'wall' | 'bush' | 'crate' | 'steel';
  hp: number;
  maxHp: number;
}

export interface Actor {
  id: string;
  name: string;
  brawlerId: BrawlerId;
  isPlayer: boolean;
  isBot: boolean;
  isRemote: boolean;
  team: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  aimAngle: number;
  moveAngle: number;
  walkPhase: number;
  hp: number;
  maxHp: number;
  displayHp: number; // delayed trailing ghost HP
  ammo: number;
  maxAmmo: number;
  reloadTimer: number;
  superCharge: number; // 0..100
  powerCubes: number;
  alive: boolean;
  koTimer: number;
  respawnTimer: number;
  inBush: boolean;
  hitFlash: number;
  recoil: number;
  attackCooldown: number;
  kills: number;
  // AI & combat state fields
  lastCombatTime: number;
  speedBoostTimer: number;
  aiRole: 'chaser' | 'kiter' | 'flanker' | 'thrower';
  aiTimer: number;
  aiStrafeDir: number;
  aiTargetX: number;
  aiTargetY: number;
  aiStuckTimer: number;
  aiLastX: number;
  aiLastY: number;
  // Online sync
  shotSeq: number;
  lastSeenShotSeq: number;
  remoteTargetX?: number;
  remoteTargetY?: number;
}

export interface Projectile {
  id: number;
  ownerId: string;
  team: number;
  brawlerId: BrawlerId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  startX: number;
  startY: number;
  maxRange: number;
  damage: number;
  radius: number;
  color: string;
  isSuper: boolean;
  isThrow: boolean;
  isCluster: boolean;
  breaksWalls: boolean;
  life: number;
  maxLife: number;
  height: number;
}

export interface PoisonPuddle {
  x: number;
  y: number;
  radius: number;
  ownerId: string;
  team: number;
  damagePerSec: number;
  life: number;
  maxLife: number;
  isSuper: boolean;
}

export interface PowerCube {
  id: number;
  x: number;
  y: number;
  bobPhase: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface MatchSummary {
  victory: boolean;
  rank: number;
  totalPlayers: number;
  mode: GameMode;
  kills: number;
  damageDealt: number;
  cratesBroken: number;
  supersUsed: number;
  brawlerId: BrawlerId;
  trophiesDelta: number;
  coinsEarned: number;
  powerPointsEarned: number;
  gemsEarned: number;
  boxesEarned: number;
  blueScore?: number;
  redScore?: number;
  durationSec: number;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  ammo: number;
  superCharge: number;
  powerCubes: number;
  aliveCount: number;
  totalCount: number;
  kills: number;
  timeRemaining: number;
  blueScore: number;
  redScore: number;
  stormRadiusPct: number;
  inPoison: boolean;
  playerInBush: boolean;
  killFeed: string | null;
  tutorialStep: number;
  tutorialHint: string | null;
  tutorialHighlight: 'move' | 'aim' | 'super' | null;
}

export interface OnlineRoomInfo {
  roomId: string;
  hostUid: string;
  mode: GameMode;
  status: 'waiting' | 'playing' | 'finished';
  maxPlayers: number;
  playerCount: number;
  seed: number;
}

export interface RoomPlayerState {
  uid: string;
  name: string;
  brawlerId: BrawlerId;
  x: number;
  y: number;
  aimAngle: number;
  hp: number;
  maxHp: number;
  superCharge: number;
  powerCubes: number;
  alive: boolean;
  team: number;
  inBush: boolean;
  shotSeq: number;
  shotAngle: number;
  shotIsSuper: boolean;
}
