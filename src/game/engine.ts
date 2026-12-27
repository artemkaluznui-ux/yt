import { sound } from './audio';
import { ALL_BRAWLER_IDS, BRAWLER_MAP } from './brawlers';
import { generateArena, getTileAt, GRID_COLS, GRID_ROWS, isWallTile, TILE_SIZE, WORLD_HEIGHT, WORLD_WIDTH } from './mapGen';
import {
  calculateMatchRewards,
  circleRectOverlap,
  clamp,
  getBrawlerStatMultiplier,
  resolveCircleRect,
} from './rules';
import type {
  Actor,
  BrawlerId,
  FloatingText,
  GameMode,
  HudSnapshot,
  MatchSummary,
  Particle,
  PoisonPuddle,
  PowerCube,
  Projectile,
  RoomPlayerState,
  Tile,
} from './types';

export interface InputState {
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  aimActive: boolean;
  fireQueued: boolean;
  autoAimQueued: boolean;
  superQueued: boolean;
}

const BOT_POOL: Array<{ name: string; brawlerId: BrawlerId }> = [
  { name: 'Ворон', brawlerId: 'crow' },
  { name: 'Спайк', brawlerId: 'spike' },
  { name: 'Макс', brawlerId: 'max' },
  { name: 'Брок', brawlerId: 'brock' },
  { name: 'Пайпер', brawlerId: 'piper' },
  { name: 'Булл', brawlerId: 'bull' },
  { name: 'Барли', brawlerId: 'barley' },
  { name: 'Кольт', brawlerId: 'colt' },
];
const PARTICLE_POOL_SIZE = 240;

/**
 * Steps along segment (x1,y1)->(x2,y2) checking solid walls/steel (and optionally crates).
 */
export function hasLineOfSight(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  tiles: Tile[][],
  ignoreCrates = false
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 10) return true;
  const stepSize = 18;
  const steps = Math.ceil(dist / stepSize);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const tile = getTileAt(tiles, x1 + dx * t, y1 + dy * t);
    if (!tile) return false;
    if (tile.type === 'wall' || tile.type === 'steel') return false;
    if (!ignoreCrates && tile.type === 'crate') return false;
  }
  return true;
}

/**
 * Computes a lead-predicted aim angle given target velocity and projectile speed.
 */
export function predictAimAngle(
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  tvx: number,
  tvy: number,
  projSpeed: number,
  leadFactor = 0.65
): number {
  const dist = Math.hypot(tx - sx, ty - sy);
  const flightTime = clamp(dist / Math.max(100, projSpeed), 0, 0.75) * leadFactor;
  const px = tx + tvx * flightTime;
  const py = ty + tvy * flightTime;
  return Math.atan2(py - sy, px - sx);
}

export class ArenaEngine {
  public mode: GameMode = 'showdown';
  public tiles: Tile[][] = [];
  public actors: Actor[] = [];
  public projectiles: Projectile[] = [];
  public puddles: PoisonPuddle[] = [];
  public cubes: PowerCube[] = [];
  public floatingTexts: FloatingText[] = [];
  public particles: Particle[] = [];
  private particleCursor = 0;

  public camX = WORLD_WIDTH / 2;
  public camY = WORLD_HEIGHT / 2;
  public shakeTrauma = 0;
  public hitstopTimer = 0;

  public matchTime = 0;
  public maxMatchTime = 120;
  public stormRadius = WORLD_WIDTH * 0.62;
  public stormMaxRadius = WORLD_WIDTH * 0.62;
  public stormMinRadius = 110;

  public blueScore = 0;
  public redScore = 0;
  public scoreTarget = 5;

  public totalDamageDealt = 0;
  public cratesBroken = 0;
  public supersUsed = 0;
  public playerFameLabel: string | null = null;
  public playerFameColor = '#38bdf8';
  public tutorialStep = 0; // 0: move, 1: aim & break crate/hit, 2: use super, 3: done
  public tutorialZoneX = WORLD_WIDTH / 2 - 20;
  public tutorialZoneY = WORLD_HEIGHT / 2;
  public tutorialZoneRadius = 68;
  public killFeedText: string | null = null;
  public killFeedTimer = 0;

  public matchOver = false;
  public summary: MatchSummary | null = null;
  public running = false;
  public paused = false;

  public isOnline = false;
  public localUid = 'player';
  private nextProjId = 1;
  private nextCubeId = 1;
  private poisonTickAccum = 0;
  private playerLevel = 1;
  private onMatchEnd?: (summary: MatchSummary) => void;
  private onHudUpdate?: (hud: HudSnapshot) => void;
  private onLocalShot?: (angle: number, isSuper: boolean, shotSeq: number) => void;
  private hudEmitAccum = 0;

  public input: InputState = {
    moveX: 0,
    moveY: 0,
    aimX: 0,
    aimY: 0,
    aimActive: false,
    fireQueued: false,
    autoAimQueued: false,
    superQueued: false,
  };

  constructor() {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 4,
        color: '#fff',
        life: 0,
        maxLife: 0.4,
      });
    }
  }

  public bindCallbacks(opts: {
    onMatchEnd?: (summary: MatchSummary) => void;
    onHudUpdate?: (hud: HudSnapshot) => void;
    onLocalShot?: (angle: number, isSuper: boolean, shotSeq: number) => void;
  }) {
    this.onMatchEnd = opts.onMatchEnd;
    this.onHudUpdate = opts.onHudUpdate;
    this.onLocalShot = opts.onLocalShot;
  }

  public startMatch(opts: {
    mode: GameMode;
    playerName: string;
    playerBrawler: BrawlerId;
    playerLevel: number;
    seed?: number;
    isOnline?: boolean;
    localUid?: string;
    fameLabel?: string;
    fameColor?: string;
  }) {
    this.mode = opts.mode;
    this.isOnline = Boolean(opts.isOnline);
    this.localUid = opts.localUid || 'player';
    this.playerLevel = Math.max(1, opts.playerLevel || 1);
    this.playerFameLabel = opts.fameLabel || null;
    this.playerFameColor = opts.fameColor || '#38bdf8';

    const seed = opts.seed ?? Math.floor(Math.random() * 100000) + 1;
    const isTut = opts.mode === 'tutorial';
    const { tiles, spawnPoints } = generateArena(isTut ? 'duel' : opts.mode, seed);
    this.tiles = tiles;
    this.actors = [];
    this.projectiles = [];
    this.puddles = [];
    this.cubes = [];
    this.floatingTexts = [];
    for (const p of this.particles) p.active = false;

    this.matchTime = 0;
    this.maxMatchTime = isTut ? 300 : opts.mode === 'showdown' ? 120 : opts.mode === 'duel' ? 90 : 120;
    this.stormMaxRadius = WORLD_WIDTH * 0.62;
    this.stormRadius = this.stormMaxRadius;
    this.blueScore = 0;
    this.redScore = 0;
    this.totalDamageDealt = 0;
    this.cratesBroken = 0;
    this.supersUsed = 0;
    this.tutorialStep = 0;
    this.killFeedText = null;
    this.killFeedTimer = 0;
    this.shakeTrauma = 0;
    this.hitstopTimer = 0;
    this.matchOver = false;
    this.summary = null;
    this.paused = false;
    this.running = true;

    this.input = {
      moveX: 0,
      moveY: 0,
      aimX: 0,
      aimY: 0,
      aimActive: false,
      fireQueued: false,
      autoAimQueued: false,
      superQueued: false,
    };

    if (isTut) {
      // Clear inner training room cleanly for crisp tutorial readability
      for (let r = 1; r < GRID_ROWS - 1; r++) {
        for (let c = 1; c < GRID_COLS - 1; c++) {
          this.tiles[r][c].type = 'empty';
          this.tiles[r][c].hp = 0;
          this.tiles[r][c].maxHp = 0;
        }
      }
      const centerR = Math.floor(GRID_ROWS / 2);
      const centerC = Math.floor(GRID_COLS / 2);
      // Place a lush bush corner decor
      this.tiles[centerR - 2][centerC - 3].type = 'bush';
      this.tiles[centerR - 2][centerC - 2].type = 'bush';
      this.tiles[centerR + 2][centerC + 2].type = 'bush';
      // Place destructible crate for Step 2 right in the training path
      const crateTile = this.tiles[centerR][centerC + 2];
      crateTile.type = 'crate';
      crateTile.hp = 1800;
      crateTile.maxHp = 1800;

      const playerX = (centerC - 4) * TILE_SIZE + TILE_SIZE / 2;
      const playerY = centerR * TILE_SIZE + TILE_SIZE / 2;
      this.tutorialZoneX = (centerC - 1) * TILE_SIZE + TILE_SIZE / 2;
      this.tutorialZoneY = playerY;
      this.tutorialZoneRadius = 56;

      const player = this.createActor({
        id: this.localUid,
        name: opts.playerName || 'Боец',
        brawlerId: opts.playerBrawler,
        isPlayer: true,
        isBot: false,
        isRemote: false,
        team: 0,
        x: playerX,
        y: playerY,
        level: this.playerLevel,
      });
      player.aimAngle = 0;
      this.actors.push(player);

      // Gentle training bot dummy
      const dummy = this.createActor({
        id: 'tutorial_bot',
        name: 'Манекен',
        brawlerId: 'spike',
        isPlayer: false,
        isBot: true,
        isRemote: false,
        team: 1,
        x: (centerC + 4) * TILE_SIZE + TILE_SIZE / 2,
        y: playerY,
        level: 1,
      });
      dummy.hp = 3200;
      dummy.maxHp = 3200;
      dummy.displayHp = 3200;
      dummy.aimAngle = Math.PI;
      this.actors.push(dummy);

      this.camX = this.tutorialZoneX;
      this.camY = this.tutorialZoneY;
      this.emitHud();
      return;
    }

    // Spawn player at slot 0
    const pSpawn = spawnPoints[0];
    const player = this.createActor({
      id: this.localUid,
      name: opts.playerName || 'Боец',
      brawlerId: opts.playerBrawler,
      isPlayer: true,
      isBot: false,
      isRemote: false,
      team: opts.mode === 'team3v3' ? 0 : 0,
      x: pSpawn.x,
      y: pSpawn.y,
      level: this.playerLevel,
    });
    this.actors.push(player);
    this.camX = player.x;
    this.camY = player.y;

    // Spawn recognizable bots prioritizing Crow, Spike, Max, Brock
    const filteredPool = BOT_POOL.filter((entry) => entry.brawlerId !== opts.playerBrawler);
    const botPool = filteredPool.length >= spawnPoints.length - 1 ? filteredPool : BOT_POOL;
    for (let i = 1; i < spawnPoints.length; i++) {
      const sp = spawnPoints[i];
      const pick = botPool[(i - 1) % botPool.length] || {
        name: `Bot_${i}`,
        brawlerId: ALL_BRAWLER_IDS[(i + seed) % ALL_BRAWLER_IDS.length],
      };
      const bId = pick.brawlerId;
      const bot = this.createActor({
        id: `bot_${i}`,
        name: pick.name,
        brawlerId: bId,
        isPlayer: false,
        isBot: true,
        isRemote: false,
        team: opts.mode === 'showdown' ? i : sp.team,
        x: sp.x,
        y: sp.y,
        level: Math.max(1, Math.min(5, this.playerLevel)),
      });
      bot.aiRole =
        bId === 'barley'
          ? 'thrower'
          : bId === 'piper' || bId === 'brock' || bId === 'colt' || bId === 'spike' || bId === 'crow'
            ? 'kiter'
            : bId === 'max'
              ? 'flanker'
              : 'chaser';
      this.actors.push(bot);
    }

    this.emitHud();
  }

  private createActor(opts: {
    id: string;
    name: string;
    brawlerId: BrawlerId;
    isPlayer: boolean;
    isBot: boolean;
    isRemote: boolean;
    team: number;
    x: number;
    y: number;
    level: number;
  }): Actor {
    const def = BRAWLER_MAP[opts.brawlerId];
    const mult = getBrawlerStatMultiplier(opts.level, 0);
    const maxHp = Math.round(def.maxHp * mult);
    return {
      id: opts.id,
      name: opts.name,
      brawlerId: opts.brawlerId,
      isPlayer: opts.isPlayer,
      isBot: opts.isBot,
      isRemote: opts.isRemote,
      team: opts.team,
      x: opts.x,
      y: opts.y,
      vx: 0,
      vy: 0,
      radius: opts.brawlerId === 'bull' ? 24 : 20,
      aimAngle: opts.team === 0 ? -Math.PI / 2 : Math.PI / 2,
      moveAngle: opts.team === 0 ? -Math.PI / 2 : Math.PI / 2,
      walkPhase: 0,
      hp: maxHp,
      maxHp,
      displayHp: maxHp,
      ammo: 3,
      maxAmmo: 3,
      reloadTimer: 0,
      superCharge: 0,
      powerCubes: 0,
      alive: true,
      koTimer: 0,
      respawnTimer: 0,
      inBush: false,
      hitFlash: 0,
      recoil: 0,
      attackCooldown: 0,
      kills: 0,
      lastCombatTime: 0,
      speedBoostTimer: 0,
      aiRole: 'chaser',
      aiTimer: 0.4 + Math.random() * 0.5,
      aiStrafeDir: Math.random() > 0.5 ? 1 : -1,
      aiTargetX: WORLD_WIDTH / 2,
      aiTargetY: WORLD_HEIGHT / 2,
      aiStuckTimer: 0,
      aiLastX: opts.x,
      aiLastY: opts.y,
      shotSeq: 0,
      lastSeenShotSeq: 0,
    };
  }

  public getPlayer(): Actor | undefined {
    return this.actors.find((a) => a.isPlayer);
  }

  public syncRemotePlayers(remoteList: RoomPlayerState[]) {
    if (!this.isOnline) return;
    for (const r of remoteList) {
      if (r.uid === this.localUid) continue;
      let existing = this.actors.find((a) => a.id === r.uid);
      if (!existing) {
        // Replace an available bot slot
        const botIdx = this.actors.findIndex((a) => a.isBot);
        if (botIdx >= 0) {
          const bot = this.actors[botIdx];
          bot.id = r.uid;
          bot.name = r.name;
          bot.brawlerId = r.brawlerId;
          bot.isBot = false;
          bot.isRemote = true;
          bot.team = this.mode === 'showdown' ? botIdx + 1 : r.team;
          existing = bot;
        } else {
          existing = this.createActor({
            id: r.uid,
            name: r.name,
            brawlerId: r.brawlerId,
            isPlayer: false,
            isBot: false,
            isRemote: true,
            team: r.team,
            x: r.x,
            y: r.y,
            level: 1,
          });
          this.actors.push(existing);
        }
      }
      existing.name = r.name;
      existing.brawlerId = r.brawlerId;
      existing.remoteTargetX = r.x;
      existing.remoteTargetY = r.y;
      existing.aimAngle = r.aimAngle;
      existing.hp = r.hp;
      existing.maxHp = r.maxHp;
      existing.superCharge = r.superCharge;
      existing.powerCubes = r.powerCubes;
      existing.alive = r.alive;
      existing.inBush = r.inBush;
      if (r.shotSeq > existing.lastSeenShotSeq) {
        existing.lastSeenShotSeq = r.shotSeq;
        if (r.shotIsSuper) {
          this.fireSuper(existing, r.shotAngle, true);
        } else {
          this.firePrimary(existing, r.shotAngle, true);
        }
      }
    }
  }

  public findNearestEnemy(from: Actor, maxRange: number): Actor | null {
    let best: Actor | null = null;
    let bestDist = maxRange;
    for (const a of this.actors) {
      if (!a.alive || a.id === from.id) continue;
      if (this.mode === 'team3v3' && a.team === from.team) continue;
      const d = Math.hypot(a.x - from.x, a.y - from.y);
      // Respect bush stealth unless close
      if (a.inBush && d > 125 && !a.isPlayer) continue;
      if (d < bestDist) {
        bestDist = d;
        best = a;
      }
    }
    return best;
  }

  public getAutoAimAngle(from: Actor): number {
    const def = BRAWLER_MAP[from.brawlerId];
    const target = this.findNearestEnemy(from, def.range + 90);
    if (target) return Math.atan2(target.y - from.y, target.x - from.x);
    return from.aimAngle;
  }

  public step(rawDt: number) {
    if (!this.running || this.paused) return;
    const dt = Math.min(rawDt, 0.05);

    // Real-time visual effects continue even during hitstop
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.4);
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);
    if (this.killFeedTimer > 0) {
      this.killFeedTimer -= dt;
      if (this.killFeedTimer <= 0) this.killFeedText = null;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    if (this.matchOver) return;

    this.matchTime += dt;

    // Storm shrinks in Showdown
    if (this.mode === 'showdown') {
      const progress = clamp((this.matchTime - 10) / 85, 0, 1);
      this.stormRadius = this.stormMaxRadius + (this.stormMinRadius - this.stormMaxRadius) * progress;
    }

    // Update actors
    for (const actor of this.actors) {
      actor.displayHp += (actor.hp - actor.displayHp) * Math.min(1, dt * 6);
      actor.hitFlash = Math.max(0, actor.hitFlash - dt);
      actor.recoil = Math.max(0, actor.recoil - dt * 6);
      actor.attackCooldown = Math.max(0, actor.attackCooldown - dt);

      if (!actor.alive) {
        if (actor.koTimer > 0) actor.koTimer = Math.max(0, actor.koTimer - dt);
        if (this.mode === 'team3v3') {
          actor.respawnTimer -= dt;
          if (actor.respawnTimer <= 0) {
            actor.alive = true;
            actor.hp = actor.maxHp;
            actor.displayHp = actor.maxHp;
            actor.ammo = 3;
            actor.x = WORLD_WIDTH / 2 + (Math.random() - 0.5) * 260;
            actor.y = actor.team === 0 ? WORLD_HEIGHT - 220 : 220;
            this.spawnBurst(actor.x, actor.y, '#fde047', 12, 160);
          }
        }
        continue;
      }

      // Reload ammo
      const def = BRAWLER_MAP[actor.brawlerId];
      if (actor.speedBoostTimer > 0) actor.speedBoostTimer = Math.max(0, actor.speedBoostTimer - dt);
      if (actor.ammo < actor.maxAmmo) {
        actor.reloadTimer += dt;
        if (actor.reloadTimer >= def.reloadTime) {
          actor.reloadTimer = 0;
          actor.ammo = Math.min(actor.maxAmmo, actor.ammo + 1);
        }
      }

      // Brawl Stars-style gentle out-of-combat HP regeneration (makes retreating to bushes worthwhile!)
      if (actor.hp < actor.maxHp && this.matchTime - actor.lastCombatTime >= 3.2) {
        actor.hp = Math.min(actor.maxHp, actor.hp + actor.maxHp * 0.1 * dt);
      }

      if (actor.isRemote) {
        if (typeof actor.remoteTargetX === 'number' && typeof actor.remoteTargetY === 'number') {
          actor.x += (actor.remoteTargetX - actor.x) * Math.min(1, dt * 12);
          actor.y += (actor.remoteTargetY - actor.y) * Math.min(1, dt * 12);
        }
        continue;
      }

      if (actor.isPlayer) {
        this.updatePlayerActor(actor, dt);
      } else if (actor.isBot) {
        this.updateBotActor(actor, dt);
      }

      // Check bush state
      const tile = getTileAt(this.tiles, actor.x, actor.y);
      actor.inBush = tile?.type === 'bush';
    }

    // Separate overlapping actors softly
    for (let i = 0; i < this.actors.length; i++) {
      for (let j = i + 1; j < this.actors.length; j++) {
        const a = this.actors[i];
        const b = this.actors[j];
        if (!a.alive || !b.alive) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.radius + b.radius;
        if (dist > 0.01 && dist < minDist) {
          const push = (minDist - dist) * 0.5;
          const nx = dx / dist;
          const ny = dy / dist;
          if (!a.isRemote) {
            a.x -= nx * push;
            a.y -= ny * push;
          }
          if (!b.isRemote) {
            b.x += nx * push;
            b.y += ny * push;
          }
        }
      }
    }

    // Update projectiles
    this.updateProjectiles(dt);

    // Update poison puddles
    this.updatePuddles(dt);

    // Update power cubes pickup
    this.updatePowerCubes(dt);

    // Poison storm damage in Showdown
    if (this.mode === 'showdown') {
      this.poisonTickAccum += dt;
      if (this.poisonTickAccum >= 0.75) {
        this.poisonTickAccum = 0;
        for (const a of this.actors) {
          if (!a.alive || a.isRemote) continue;
          const d = Math.hypot(a.x - WORLD_WIDTH / 2, a.y - WORLD_HEIGHT / 2);
          if (d > this.stormRadius) {
            this.applyDamage(a, 520, null, false);
          }
        }
      }
    }

    // Smooth camera follow player
    const player = this.getPlayer();
    if (player) {
      const lookAheadX = this.input.aimActive ? this.input.aimX * 42 : 0;
      const lookAheadY = this.input.aimActive ? this.input.aimY * 42 : 0;
      this.camX += (player.x + lookAheadX - this.camX) * Math.min(1, dt * 8.5);
      this.camY += (player.y + lookAheadY - this.camY) * Math.min(1, dt * 8.5);
    }

    // Check end conditions
    this.checkMatchEnd();

    // Throttled HUD updates
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.1) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updatePlayerActor(p: Actor, dt: number) {
    const def = BRAWLER_MAP[p.brawlerId];
    const speedMult = p.speedBoostTimer > 0 ? 1.32 : 1;
    const mag = Math.hypot(this.input.moveX, this.input.moveY);
    if (mag > 0.05) {
      const nx = this.input.moveX / Math.max(1, mag);
      const ny = this.input.moveY / Math.max(1, mag);
      p.vx = nx * def.speed * speedMult;
      p.vy = ny * def.speed * speedMult;
      p.moveAngle = Math.atan2(ny, nx);
      p.walkPhase += mag * dt * 11 * speedMult;
      if (!this.input.aimActive) {
        p.aimAngle = p.moveAngle;
      }
    } else {
      p.vx = 0;
      p.vy = 0;
    }

    this.moveWithCollision(p, p.vx * dt, p.vy * dt);

    if (this.input.aimActive && Math.hypot(this.input.aimX, this.input.aimY) > 0.18) {
      p.aimAngle = Math.atan2(this.input.aimY, this.input.aimX);
    }

    if (this.input.superQueued) {
      this.input.superQueued = false;
      if (p.superCharge >= 100) {
        const angle = this.input.aimActive
          ? Math.atan2(this.input.aimY, this.input.aimX)
          : this.getAutoAimAngle(p);
        this.fireSuper(p, angle, false);
      }
    }

    if (this.input.autoAimQueued) {
      this.input.autoAimQueued = false;
      const angle = this.getAutoAimAngle(p);
      p.aimAngle = angle;
      this.firePrimary(p, angle, false);
    }

    if (this.input.fireQueued) {
      this.input.fireQueued = false;
      const angle = this.input.aimActive
        ? Math.atan2(this.input.aimY, this.input.aimX)
        : this.getAutoAimAngle(p);
      p.aimAngle = angle;
      this.firePrimary(p, angle, false);
    }
  }

  private findNearestBush(x: number, y: number, maxDist: number): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null;
    let bestD = maxDist;
    for (let r = 1; r < GRID_ROWS - 1; r++) {
      for (let c = 1; c < GRID_COLS - 1; c++) {
        const t = this.tiles[r][c];
        if (t.type !== 'bush') continue;
        const cx = t.x + TILE_SIZE / 2;
        const cy = t.y + TILE_SIZE / 2;
        if (this.mode === 'showdown' && Math.hypot(cx - WORLD_WIDTH / 2, cy - WORLD_HEIGHT / 2) > this.stormRadius - 70) {
          continue;
        }
        const d = Math.hypot(cx - x, cy - y);
        if (d < bestD) {
          bestD = d;
          best = { x: cx, y: cy };
        }
      }
    }
    return best;
  }

  private findNearestCrate(x: number, y: number, maxDist: number): Tile | null {
    let best: Tile | null = null;
    let bestD = maxDist;
    for (let r = 1; r < GRID_ROWS - 1; r++) {
      for (let c = 1; c < GRID_COLS - 1; c++) {
        const t = this.tiles[r][c];
        if (t.type !== 'crate') continue;
        const cx = t.x + TILE_SIZE / 2;
        const cy = t.y + TILE_SIZE / 2;
        if (this.mode === 'showdown' && Math.hypot(cx - WORLD_WIDTH / 2, cy - WORLD_HEIGHT / 2) > this.stormRadius - 80) {
          continue;
        }
        const d = Math.hypot(cx - x, cy - y);
        if (d < bestD) {
          bestD = d;
          best = t;
        }
      }
    }
    return best;
  }

  private steerAroundObstacles(actor: Actor, desiredX: number, desiredY: number): { x: number; y: number } {
    const desiredAng = Math.atan2(desiredY, desiredX);
    const lookDist = actor.radius + 38;
    const isBlockedAt = (ang: number, dist: number): boolean => {
      const px = clamp(actor.x + Math.cos(ang) * dist, actor.radius + TILE_SIZE, WORLD_WIDTH - TILE_SIZE - actor.radius);
      const py = clamp(actor.y + Math.sin(ang) * dist, actor.radius + TILE_SIZE, WORLD_HEIGHT - TILE_SIZE - actor.radius);
      const tile = getTileAt(this.tiles, px, py);
      return isWallTile(tile);
    };

    if (!isBlockedAt(desiredAng, lookDist) && !isBlockedAt(desiredAng, actor.radius + 14)) {
      return { x: Math.cos(desiredAng), y: Math.sin(desiredAng) };
    }

    const candidates = [
      Math.PI / 6,
      -Math.PI / 6,
      Math.PI / 3,
      -Math.PI / 3,
      Math.PI / 2,
      -Math.PI / 2,
      (Math.PI * 2) / 3,
      -(Math.PI * 2) / 3,
    ];
    let bestScore = -Infinity;
    let bestAng = desiredAng + (Math.PI / 2) * actor.aiStrafeDir;

    for (const off of candidates) {
      const ang = desiredAng + off;
      const farBlocked = isBlockedAt(ang, lookDist);
      const nearBlocked = isBlockedAt(ang, actor.radius + 14);
      if (nearBlocked) continue;
      // Favor alignment with desired vector, strong penalty if far ray is blocked, slight preference for strafe side
      const align = Math.cos(off);
      const sideBias = Math.sign(off) === actor.aiStrafeDir ? 0.14 : 0;
      const score = align + sideBias + (farBlocked ? -1.4 : 0.6);
      if (score > bestScore) {
        bestScore = score;
        bestAng = ang;
      }
    }
    return { x: Math.cos(bestAng), y: Math.sin(bestAng) };
  }

  private updateBotActor(bot: Actor, dt: number) {
    if (this.mode === 'tutorial') {
      // Gentle training bot that stays alive for Super practice and never overwhelms a beginner
      bot.walkPhase += dt * 3;
      if (this.tutorialStep < 2) {
        bot.vx = 0;
        bot.vy = 0;
        bot.hp = Math.max(1200, bot.hp);
      } else {
        bot.vx = Math.sin(this.matchTime * 1.6) * 55;
        bot.vy = Math.cos(this.matchTime * 1.2) * 35;
        this.moveWithCollision(bot, bot.vx * dt, bot.vy * dt);
      }
      return;
    }

    const def = BRAWLER_MAP[bot.brawlerId];
    bot.aiTimer -= dt;
    if (bot.aiTimer <= 0) {
      bot.aiTimer = 0.55 + Math.random() * 0.55;
      bot.aiStrafeDir = Math.random() > 0.5 ? 1 : -1;
    }

    // Detect if bot barely moved and flip strafe direction to unstick reliably
    const movedSinceLast = Math.hypot(bot.x - bot.aiLastX, bot.y - bot.aiLastY);
    if (movedSinceLast < 1.2) {
      bot.aiStuckTimer += dt;
      if (bot.aiStuckTimer > 0.45) {
        bot.aiStrafeDir *= -1;
        bot.aiStuckTimer = 0;
      }
    } else {
      bot.aiStuckTimer = 0;
    }
    bot.aiLastX = bot.x;
    bot.aiLastY = bot.y;

    const distFromCenter = Math.hypot(bot.x - WORLD_WIDTH / 2, bot.y - WORLD_HEIGHT / 2);
    const needStormEscape = this.mode === 'showdown' && distFromCenter > this.stormRadius - 125;
    const isLowHp = bot.hp / bot.maxHp < 0.3;

    // Look for nearest visible enemy
    const enemy = this.findNearestEnemy(bot, 520);
    const isThrower = def.attackKind === 'thrower';

    // Look for nearby dropped power cube or crate in Showdown
    let nearestCube: PowerCube | null = null;
    let nearestCrate: Tile | null = null;
    if (this.mode === 'showdown') {
      let bestC = 290;
      for (const c of this.cubes) {
        const d = Math.hypot(c.x - bot.x, c.y - bot.y);
        if (d < bestC) {
          bestC = d;
          nearestCube = c;
        }
      }
      if (!nearestCube) {
        nearestCrate = this.findNearestCrate(bot.x, bot.y, 290);
      }
    }

    let desiredX = 0;
    let desiredY = 0;

    if (needStormEscape) {
      const ang = Math.atan2(WORLD_HEIGHT / 2 - bot.y, WORLD_WIDTH / 2 - bot.x);
      desiredX = Math.cos(ang);
      desiredY = Math.sin(ang);
    } else if (isLowHp && enemy) {
      // Retreat away from enemy and duck into the nearest bush to regenerate!
      const awayAng = Math.atan2(bot.y - enemy.y, bot.x - enemy.x);
      const bush = this.findNearestBush(bot.x, bot.y, 280);
      if (bush && !bot.inBush) {
        const bushAng = Math.atan2(bush.y - bot.y, bush.x - bot.x);
        desiredX = Math.cos(awayAng) * 0.55 + Math.cos(bushAng) * 0.75;
        desiredY = Math.sin(awayAng) * 0.55 + Math.sin(bushAng) * 0.75;
      } else {
        desiredX = Math.cos(awayAng);
        desiredY = Math.sin(awayAng);
      }
      bot.aimAngle = Math.atan2(enemy.y - bot.y, enemy.x - bot.x);
      // Still fire a defensive shot if enemy is chasing closely with LOS
      const dist = Math.hypot(enemy.x - bot.x, enemy.y - bot.y);
      if (
        dist < def.range * 0.7 &&
        bot.ammo >= 1 &&
        bot.attackCooldown <= 0 &&
        (isThrower || hasLineOfSight(bot.x, bot.y, enemy.x, enemy.y, this.tiles, true))
      ) {
        const leadAng = predictAimAngle(bot.x, bot.y, enemy.x, enemy.y, enemy.vx, enemy.vy, def.bulletSpeed, 0.5);
        this.firePrimary(bot, leadAng, false);
      }
    } else if (nearestCube && (!enemy || Math.hypot(enemy.x - bot.x, enemy.y - bot.y) > 200)) {
      const ang = Math.atan2(nearestCube.y - bot.y, nearestCube.x - bot.x);
      desiredX = Math.cos(ang);
      desiredY = Math.sin(ang);
    } else if (nearestCrate && (!enemy || Math.hypot(enemy.x - bot.x, enemy.y - bot.y) > 310)) {
      const cx = nearestCrate.x + TILE_SIZE / 2;
      const cy = nearestCrate.y + TILE_SIZE / 2;
      const dist = Math.hypot(cx - bot.x, cy - bot.y);
      const ang = Math.atan2(cy - bot.y, cx - bot.x);
      bot.aimAngle = ang;
      if (dist > Math.min(180, def.range * 0.68)) {
        desiredX = Math.cos(ang);
        desiredY = Math.sin(ang);
      } else {
        desiredX = Math.cos(ang + (Math.PI / 2) * bot.aiStrafeDir) * 0.5;
        desiredY = Math.sin(ang + (Math.PI / 2) * bot.aiStrafeDir) * 0.5;
      }
      if (dist <= def.range * 0.92 && bot.ammo >= 1 && bot.attackCooldown <= 0) {
        const canHitCrate = isThrower || hasLineOfSight(bot.x, bot.y, cx, cy, this.tiles, true);
        if (canHitCrate) {
          this.firePrimary(bot, ang, false);
        }
      }
    } else if (enemy) {
      const dx = enemy.x - bot.x;
      const dy = enemy.y - bot.y;
      const dist = Math.hypot(dx, dy);
      const directAng = Math.atan2(dy, dx);
      const hasLos = isThrower || hasLineOfSight(bot.x, bot.y, enemy.x, enemy.y, this.tiles, false);
      const leadAng = predictAimAngle(
        bot.x,
        bot.y,
        enemy.x,
        enemy.y,
        enemy.vx,
        enemy.vy,
        def.bulletSpeed,
        0.65
      );
      bot.aimAngle = hasLos ? leadAng : directAng;

      const idealDist =
        bot.aiRole === 'kiter' || bot.aiRole === 'thrower'
          ? def.range * 0.76
          : bot.aiRole === 'chaser'
            ? def.range * 0.4
            : def.range * 0.56;

      if (!hasLos) {
        // Flank around cover instead of firing into a solid wall
        desiredX = Math.cos(directAng) * 0.7 + Math.cos(directAng + (Math.PI / 2) * bot.aiStrafeDir) * 0.85;
        desiredY = Math.sin(directAng) * 0.7 + Math.sin(directAng + (Math.PI / 2) * bot.aiStrafeDir) * 0.85;
      } else if (dist > idealDist + 32) {
        desiredX = Math.cos(directAng);
        desiredY = Math.sin(directAng);
      } else if (dist < idealDist - 36) {
        // Back off (kite!) when enemy gets too close
        desiredX = -Math.cos(directAng);
        desiredY = -Math.sin(directAng);
      }

      // Lively lateral strafe
      desiredX += Math.cos(directAng + (Math.PI / 2) * bot.aiStrafeDir) * 0.6;
      desiredY += Math.sin(directAng + (Math.PI / 2) * bot.aiStrafeDir) * 0.6;

      // Fire only with line of sight (unless thrower lobbing over walls!)
      if (hasLos && dist <= def.range * 0.96 && bot.ammo >= 1 && bot.attackCooldown <= 0) {
        if (bot.superCharge >= 100 && Math.random() < 0.42) {
          this.fireSuper(bot, leadAng, false);
        } else {
          const jitter = (Math.random() - 0.5) * 0.12;
          this.firePrimary(bot, leadAng + jitter, false);
        }
      }
    } else {
      // Roam toward center / nearby bush for tactical positioning
      const bush = this.findNearestBush(bot.x, bot.y, 260);
      const targetX = bush && !bot.inBush ? bush.x : WORLD_WIDTH / 2;
      const targetY = bush && !bot.inBush ? bush.y : WORLD_HEIGHT / 2;
      const ang = Math.atan2(targetY - bot.y, targetX - bot.x);
      desiredX = Math.cos(ang + bot.aiStrafeDir * 0.3);
      desiredY = Math.sin(ang + bot.aiStrafeDir * 0.3);
    }

    const mag = Math.hypot(desiredX, desiredY);
    if (mag > 0.05) {
      const steered = this.steerAroundObstacles(bot, desiredX / mag, desiredY / mag);
      const boost = bot.speedBoostTimer > 0 ? 1.28 : 1;
      const speedMult = 0.9 * boost;
      bot.vx = steered.x * def.speed * speedMult;
      bot.vy = steered.y * def.speed * speedMult;
      bot.moveAngle = Math.atan2(bot.vy, bot.vx);
      bot.walkPhase += dt * 9.5 * boost;
    } else {
      bot.vx = 0;
      bot.vy = 0;
    }

    this.moveWithCollision(bot, bot.vx * dt, bot.vy * dt);
  }

  private moveWithCollision(actor: Actor, dx: number, dy: number) {
    let nx = clamp(actor.x + dx, actor.radius + TILE_SIZE, WORLD_WIDTH - TILE_SIZE - actor.radius);
    let ny = clamp(actor.y + dy, actor.radius + TILE_SIZE, WORLD_HEIGHT - TILE_SIZE - actor.radius);

    const minC = Math.max(0, Math.floor((nx - actor.radius) / TILE_SIZE) - 1);
    const maxC = Math.min(GRID_COLS - 1, Math.floor((nx + actor.radius) / TILE_SIZE) + 1);
    const minR = Math.max(0, Math.floor((ny - actor.radius) / TILE_SIZE) - 1);
    const maxR = Math.min(GRID_ROWS - 1, Math.floor((ny + actor.radius) / TILE_SIZE) + 1);

    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        const tile = this.tiles[r][c];
        if (!isWallTile(tile)) continue;
        if (circleRectOverlap(nx, ny, actor.radius, tile.x, tile.y, TILE_SIZE, TILE_SIZE)) {
          const resolved = resolveCircleRect(nx, ny, actor.radius, tile.x, tile.y, TILE_SIZE, TILE_SIZE);
          nx = resolved.x;
          ny = resolved.y;
        }
      }
    }

    actor.x = nx;
    actor.y = ny;
  }

  private firePrimary(actor: Actor, angle: number, fromRemote: boolean) {
    if (!actor.alive) return;
    if (!fromRemote && (actor.ammo < 1 || actor.attackCooldown > 0)) return;
    const def = BRAWLER_MAP[actor.brawlerId];
    if (!fromRemote) {
      actor.ammo -= 1;
      actor.attackCooldown = 0.24;
      actor.shotSeq += 1;
      if (actor.isPlayer) {
        sound.playShoot(def.attackKind);
        this.onLocalShot?.(angle, false, actor.shotSeq);
      }
    }
    actor.recoil = 1;
    actor.lastCombatTime = this.matchTime;
    const level = actor.isPlayer ? this.playerLevel : 1;
    const dmgMult = getBrawlerStatMultiplier(level, actor.powerCubes);

    const pellets = def.pellets;
    const spreadRad = (def.spreadDeg * Math.PI) / 180;

    for (let i = 0; i < pellets; i++) {
      const offset =
        pellets === 1 ? 0 : (i / (pellets - 1) - 0.5) * spreadRad;
      const a = angle + offset;
      const speed = def.bulletSpeed;
      const maxLife = def.range / speed;
      const spawnDist = actor.radius + 8;
      this.projectiles.push({
        id: this.nextProjId++,
        ownerId: actor.id,
        team: actor.team,
        brawlerId: actor.brawlerId,
        x: actor.x + Math.cos(a) * spawnDist,
        y: actor.y + Math.sin(a) * spawnDist,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        startX: actor.x,
        startY: actor.y,
        maxRange: def.range,
        damage: Math.round(def.damage * dmgMult),
        radius: def.bulletRadius,
        color: actor.isPlayer ? '#fde047' : def.accentColor,
        isSuper: false,
        isThrow: def.attackKind === 'thrower',
        isCluster: def.attackKind === 'cluster',
        breaksWalls: false,
        life: 0,
        maxLife,
        height: 0,
      });
    }
    this.spawnBurst(
      actor.x + Math.cos(angle) * (actor.radius + 6),
      actor.y + Math.sin(angle) * (actor.radius + 6),
      '#fef08a',
      4,
      110
    );
  }

  private fireSuper(actor: Actor, angle: number, fromRemote: boolean) {
    if (!actor.alive) return;
    if (!fromRemote && actor.superCharge < 100) return;
    const def = BRAWLER_MAP[actor.brawlerId];
    if (!fromRemote) {
      actor.superCharge = 0;
      actor.attackCooldown = 0.3;
      actor.shotSeq += 1;
      if (actor.isPlayer) {
        this.supersUsed += 1;
        sound.playSuper();
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.55);
        this.onLocalShot?.(angle, true, actor.shotSeq);
        if (this.mode === 'tutorial' && this.tutorialStep === 2) {
          this.tutorialStep = 3;
          const dummy = this.actors.find((a) => !a.isPlayer);
          if (dummy && dummy.alive) {
            this.applyDamage(dummy, dummy.hp, actor, true);
          } else {
            this.finishMatch(true, 1);
          }
        }
      }
    }
    actor.recoil = 1.4;
    actor.lastCombatTime = this.matchTime;
    const level = actor.isPlayer ? this.playerLevel : 1;
    const dmgMult = getBrawlerStatMultiplier(level, actor.powerCubes);

    if (actor.brawlerId === 'bull') {
      // Bull dashes forward breaking walls!
      const dashDist = 260;
      const steps = 10;
      for (let s = 1; s <= steps; s++) {
        const tx = clamp(actor.x + Math.cos(angle) * (dashDist / steps), TILE_SIZE + actor.radius, WORLD_WIDTH - TILE_SIZE - actor.radius);
        const ty = clamp(actor.y + Math.sin(angle) * (dashDist / steps), TILE_SIZE + actor.radius, WORLD_HEIGHT - TILE_SIZE - actor.radius);
        const tile = getTileAt(this.tiles, tx, ty);
        if (tile && (tile.type === 'wall' || tile.type === 'crate')) {
          this.damageTile(tile, 9999);
        }
        actor.x = tx;
        actor.y = ty;
        for (const target of this.actors) {
          if (!target.alive || target.id === actor.id) continue;
          if (this.mode === 'team3v3' && target.team === actor.team) continue;
          if (Math.hypot(target.x - actor.x, target.y - actor.y) < actor.radius + target.radius + 14) {
            this.applyDamage(target, Math.round(def.superDamage * dmgMult), actor, true);
          }
        }
      }
      this.spawnBurst(actor.x, actor.y, '#fb923c', 18, 220);
      return;
    }

    if (actor.brawlerId === 'piper') {
      // Drop 4 grenades around origin and leap away
      for (let i = 0; i < 4; i++) {
        const ga = (Math.PI / 2) * i + 0.4;
        this.puddles.push({
          x: actor.x + Math.cos(ga) * 44,
          y: actor.y + Math.sin(ga) * 44,
          radius: 56,
          ownerId: actor.id,
          team: actor.team,
          damagePerSec: Math.round(def.superDamage * dmgMult * 1.4),
          life: 0,
          maxLife: 1.4,
          isSuper: true,
        });
      }
      this.destroyWallsInRadius(actor.x, actor.y, 110);
      this.moveWithCollision(actor, Math.cos(angle) * 190, Math.sin(angle) * 190);
      this.spawnBurst(actor.x, actor.y, '#38bdf8', 20, 240);
      return;
    }

    if (actor.brawlerId === 'spike') {
      const tx = clamp(actor.x + Math.cos(angle) * 260, TILE_SIZE * 2, WORLD_WIDTH - TILE_SIZE * 2);
      const ty = clamp(actor.y + Math.sin(angle) * 260, TILE_SIZE * 2, WORLD_HEIGHT - TILE_SIZE * 2);
      this.destroyWallsInRadius(tx, ty, 95);
      this.puddles.push({
        x: tx,
        y: ty,
        radius: 105,
        ownerId: actor.id,
        team: actor.team,
        damagePerSec: Math.round(def.superDamage * dmgMult),
        life: 0,
        maxLife: 4.5,
        isSuper: true,
      });
      this.spawnBurst(tx, ty, '#22c55e', 24, 220);
      return;
    }

    if (actor.brawlerId === 'crow') {
      // Crow leaps forward and unleashes a ring of 10 poisoned daggers
      this.moveWithCollision(actor, Math.cos(angle) * 210, Math.sin(angle) * 210);
      for (let i = 0; i < 10; i++) {
        const a = (Math.PI * 2 * i) / 10;
        this.projectiles.push({
          id: this.nextProjId++,
          ownerId: actor.id,
          team: actor.team,
          brawlerId: actor.brawlerId,
          x: actor.x + Math.cos(a) * (actor.radius + 8),
          y: actor.y + Math.sin(a) * (actor.radius + 8),
          vx: Math.cos(a) * 780,
          vy: Math.sin(a) * 780,
          startX: actor.x,
          startY: actor.y,
          maxRange: 250,
          damage: Math.round(def.superDamage * dmgMult),
          radius: 9,
          color: '#4ade80',
          isSuper: true,
          isThrow: false,
          isCluster: false,
          breaksWalls: false,
          life: 0,
          maxLife: 0.34,
          height: 0,
        });
      }
      this.spawnBurst(actor.x, actor.y, '#9333ea', 22, 220);
      return;
    }

    if (actor.brawlerId === 'max') {
      // Max activates turbo speed boost + rapid energy blaster fan
      actor.speedBoostTimer = 4.0;
      for (let i = 0; i < 6; i++) {
        const offset = (i / 5 - 0.5) * 0.4;
        const a = angle + offset;
        this.projectiles.push({
          id: this.nextProjId++,
          ownerId: actor.id,
          team: actor.team,
          brawlerId: actor.brawlerId,
          x: actor.x + Math.cos(a) * (actor.radius + 10),
          y: actor.y + Math.sin(a) * (actor.radius + 10),
          vx: Math.cos(a) * 860,
          vy: Math.sin(a) * 860,
          startX: actor.x,
          startY: actor.y,
          maxRange: 390,
          damage: Math.round(def.superDamage * dmgMult),
          radius: 10,
          color: '#38bdf8',
          isSuper: true,
          isThrow: false,
          isCluster: false,
          breaksWalls: false,
          life: 0,
          maxLife: 0.46,
          height: 0,
        });
      }
      this.spawnBurst(actor.x, actor.y, '#facc15', 22, 240);
      return;
    }

    // Shelly / Colt / Barley / Brock projectile fan supers that break walls!
    const count =
      actor.brawlerId === 'colt'
        ? 8
        : actor.brawlerId === 'brock'
          ? 7
          : actor.brawlerId === 'barley'
            ? 5
            : 9;
    const spreadRad =
      actor.brawlerId === 'colt'
        ? 0.08
        : actor.brawlerId === 'brock'
          ? 0.46
          : actor.brawlerId === 'barley'
            ? 0.72
            : 0.62;
    const range = actor.brawlerId === 'colt' || actor.brawlerId === 'brock' ? 440 : def.range + 60;
    const speed = actor.brawlerId === 'barley' ? 430 : actor.brawlerId === 'brock' ? 680 : 760;

    for (let i = 0; i < count; i++) {
      const offset = (i / Math.max(1, count - 1) - 0.5) * spreadRad;
      const a = angle + offset;
      this.projectiles.push({
        id: this.nextProjId++,
        ownerId: actor.id,
        team: actor.team,
        brawlerId: actor.brawlerId,
        x: actor.x + Math.cos(a) * (actor.radius + 10),
        y: actor.y + Math.sin(a) * (actor.radius + 10),
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        startX: actor.x,
        startY: actor.y,
        maxRange: range,
        damage: Math.round(def.superDamage * dmgMult),
        radius: actor.brawlerId === 'brock' ? 14 : 13,
        color: actor.brawlerId === 'brock' ? '#fb923c' : '#facc15',
        isSuper: true,
        isThrow: actor.brawlerId === 'barley',
        isCluster: false,
        breaksWalls: true,
        life: 0,
        maxLife: range / speed,
        height: 0,
      });
    }
    this.spawnBurst(actor.x, actor.y, '#facc15', 16, 200);
  }

  private destroyWallsInRadius(cx: number, cy: number, radius: number) {
    for (let r = 1; r < GRID_ROWS - 1; r++) {
      for (let c = 1; c < GRID_COLS - 1; c++) {
        const tile = this.tiles[r][c];
        if (tile.type !== 'wall' && tile.type !== 'crate') continue;
        const tx = tile.x + TILE_SIZE / 2;
        const ty = tile.y + TILE_SIZE / 2;
        if (Math.hypot(tx - cx, ty - cy) <= radius) {
          this.damageTile(tile, 9999);
        }
      }
    }
  }

  private damageTile(tile: Tile, dmg: number) {
    if (tile.type === 'steel' || tile.type === 'empty' || tile.type === 'bush') return;
    tile.hp -= dmg;
    if (tile.hp <= 0) {
      const wasCrate = tile.type === 'crate';
      const cx = tile.x + TILE_SIZE / 2;
      const cy = tile.y + TILE_SIZE / 2;
      tile.type = 'empty';
      tile.hp = 0;
      tile.maxHp = 0;
      this.spawnBurst(cx, cy, wasCrate ? '#4ade80' : '#d6b47c', 14, 175);
      sound.playWallBreak();
      if (wasCrate) {
        this.cratesBroken += 1;
        this.cubes.push({
          id: this.nextCubeId++,
          x: cx,
          y: cy,
          bobPhase: Math.random() * Math.PI * 2,
        });
        if (this.mode === 'tutorial' && this.tutorialStep === 1) {
          this.tutorialStep = 2;
          const p = this.getPlayer();
          if (p) {
            p.superCharge = 100;
            sound.playSuperReady();
          }
          this.emitHud();
        }
      }
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life += dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      if (pr.isThrow) {
        const t = clamp(pr.life / pr.maxLife, 0, 1);
        pr.height = Math.sin(t * Math.PI) * 58;
      }

      let remove = pr.life >= pr.maxLife;

      // Wall / crate hit (throwers fly over walls!)
      if (!pr.isThrow && !remove) {
        const tile = getTileAt(this.tiles, pr.x, pr.y);
        if (isWallTile(tile) && tile) {
          if (tile.type === 'crate' || (pr.breaksWalls && tile.type === 'wall')) {
            this.damageTile(tile, pr.breaksWalls ? 9999 : pr.damage);
          } else {
            this.spawnBurst(pr.x, pr.y, pr.color, 5, 90);
          }
          if (!pr.breaksWalls) {
            remove = true;
          }
        }
      }

      // Actor hit (ignore airborne thrown bottles until landing)
      if (!pr.isThrow && !remove) {
        for (const a of this.actors) {
          if (!a.alive || a.id === pr.ownerId) continue;
          if (this.mode === 'team3v3' && a.team === pr.team) continue;
          if (Math.hypot(a.x - pr.x, a.y - pr.y) < a.radius + pr.radius) {
            const owner = this.actors.find((o) => o.id === pr.ownerId) || null;
            this.applyDamage(a, pr.damage, owner, pr.isSuper);
            if (!pr.isSuper) remove = true;
            break;
          }
        }
      }

      if (remove) {
        if (pr.isThrow) {
          this.puddles.push({
            x: pr.x,
            y: pr.y,
            radius: pr.isSuper ? 68 : 54,
            ownerId: pr.ownerId,
            team: pr.team,
            damagePerSec: pr.damage,
            life: 0,
            maxLife: pr.isSuper ? 3.2 : 2.1,
            isSuper: pr.isSuper,
          });
          this.spawnBurst(pr.x, pr.y, pr.isSuper ? '#fb923c' : '#34d399', 12, 140);
          if (pr.breaksWalls) {
            this.destroyWallsInRadius(pr.x, pr.y, 70);
          }
        } else if (pr.isCluster) {
          for (let k = 0; k < 6; k++) {
            const a = (Math.PI * 2 * k) / 6;
            this.projectiles.push({
              id: this.nextProjId++,
              ownerId: pr.ownerId,
              team: pr.team,
              brawlerId: pr.brawlerId,
              x: pr.x,
              y: pr.y,
              vx: Math.cos(a) * 420,
              vy: Math.sin(a) * 420,
              startX: pr.x,
              startY: pr.y,
              maxRange: 145,
              damage: Math.round(pr.damage * 0.65),
              radius: 7,
              color: '#4ade80',
              isSuper: false,
              isThrow: false,
              isCluster: false,
              breaksWalls: false,
              life: 0,
              maxLife: 0.34,
              height: 0,
            });
          }
        }
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updatePuddles(dt: number) {
    for (let i = this.puddles.length - 1; i >= 0; i--) {
      const pd = this.puddles[i];
      pd.life += dt;
      for (const a of this.actors) {
        if (!a.alive || a.id === pd.ownerId || a.isRemote) continue;
        if (this.mode === 'team3v3' && a.team === pd.team) continue;
        if (Math.hypot(a.x - pd.x, a.y - pd.y) < pd.radius + a.radius * 0.5) {
          const owner = this.actors.find((o) => o.id === pd.ownerId) || null;
          if (Math.random() < dt * 2.5) {
            this.applyDamage(a, Math.round(pd.damagePerSec * 0.4), owner, pd.isSuper);
          }
        }
      }
      if (pd.life >= pd.maxLife) {
        this.puddles.splice(i, 1);
      }
    }
  }

  private updatePowerCubes(dt: number) {
    for (let i = this.cubes.length - 1; i >= 0; i--) {
      const c = this.cubes[i];
      c.bobPhase += dt * 4;
      for (const a of this.actors) {
        if (!a.alive) continue;
        if (Math.hypot(a.x - c.x, a.y - c.y) < a.radius + 20) {
          a.powerCubes += 1;
          a.maxHp += 400;
          a.hp = Math.min(a.maxHp, a.hp + 550);
          this.spawnBurst(c.x, c.y, '#4ade80', 10, 140);
          this.floatingTexts.push({
            x: a.x,
            y: a.y - 36,
            vy: -45,
            text: '+1 КУБ',
            color: '#4ade80',
            life: 0,
            maxLife: 0.9,
            scale: 1.05,
          });
          if (a.isPlayer) sound.playPickup();
          this.cubes.splice(i, 1);
          break;
        }
      }
    }
  }

  private applyDamage(target: Actor, amount: number, attacker: Actor | null, isSuper: boolean) {
    if (!target.alive) return;
    target.hp = Math.max(0, target.hp - amount);
    target.hitFlash = 0.08;
    target.lastCombatTime = this.matchTime;
    this.spawnBurst(target.x, target.y, isSuper ? '#facc15' : '#ffffff', isSuper ? 10 : 5, 130);

    if (attacker) {
      if (attacker.isPlayer) {
        this.totalDamageDealt += amount;
        sound.playHit();
        if (this.mode === 'tutorial' && this.tutorialStep === 1) {
          this.tutorialStep = 2;
          attacker.superCharge = 100;
          sound.playSuperReady();
          this.emitHud();
        }
      }
      const prevCharge = attacker.superCharge;
      const def = BRAWLER_MAP[attacker.brawlerId];
      attacker.superCharge = Math.min(100, attacker.superCharge + def.superChargePerHit);
      if (attacker.isPlayer && prevCharge < 100 && attacker.superCharge >= 100) {
        sound.playSuperReady();
      }
    }

    this.floatingTexts.push({
      x: target.x + (Math.random() - 0.5) * 18,
      y: target.y - 34,
      vy: -55,
      text: `-${amount}`,
      color: isSuper ? '#facc15' : '#ffffff',
      life: 0,
      maxLife: 0.65,
      scale: isSuper ? 1.25 : 1,
    });

    if (target.hp <= 0) {
      target.alive = false;
      target.koTimer = 0.45;
      target.respawnTimer = 3.2;
      this.spawnBurst(target.x, target.y, '#ef4444', 24, 240);
      this.hitstopTimer = 0.04;
      this.shakeTrauma = Math.min(1, this.shakeTrauma + (target.isPlayer ? 0.75 : 0.45));
      sound.playKo();

      if (attacker) {
        attacker.kills += 1;
        this.killFeedText = `${attacker.name} ✕ ${target.name}`;
        this.killFeedTimer = 2.6;
        if (this.mode === 'team3v3') {
          if (attacker.team === 0) this.blueScore += 1;
          else this.redScore += 1;
        }
      }

      if (this.mode === 'showdown') {
        const dropCount = Math.min(4, 1 + Math.floor(target.powerCubes / 2));
        for (let k = 0; k < dropCount; k++) {
          this.cubes.push({
            id: this.nextCubeId++,
            x: target.x + (Math.random() - 0.5) * 40,
            y: target.y + (Math.random() - 0.5) * 40,
            bobPhase: Math.random() * Math.PI * 2,
          });
        }
      }
    }
  }

  private checkMatchEnd() {
    const player = this.getPlayer();
    if (!player) return;

    if (this.mode === 'tutorial') {
      if (this.tutorialStep === 0) {
        const dZone = Math.hypot(player.x - this.tutorialZoneX, player.y - this.tutorialZoneY);
        if (dZone <= this.tutorialZoneRadius + 14) {
          this.tutorialStep = 1;
          sound.playPickup();
          this.spawnBurst(this.tutorialZoneX, this.tutorialZoneY, '#4ade80', 18, 180);
          this.emitHud();
        }
      } else if (this.tutorialStep === 2 && player.superCharge < 100) {
        player.superCharge = 100;
      }
      const dummy = this.actors.find((a) => !a.isPlayer);
      if (!dummy || !dummy.alive || this.tutorialStep >= 3) {
        this.finishMatch(true, 1);
      }
      return;
    }

    if (this.mode === 'showdown') {
      const alive = this.actors.filter((a) => a.alive);
      if (!player.alive) {
        this.finishMatch(false, alive.length + 1);
      } else if (alive.length <= 1) {
        this.finishMatch(true, 1);
      } else if (this.matchTime >= this.maxMatchTime) {
        this.finishMatch(alive.length <= 2, alive.length);
      }
    } else if (this.mode === 'duel') {
      const enemy = this.actors.find((a) => !a.isPlayer);
      if (!player.alive) {
        this.finishMatch(false, 2);
      } else if (!enemy || !enemy.alive) {
        this.finishMatch(true, 1);
      } else if (this.matchTime >= this.maxMatchTime) {
        this.finishMatch(player.hp >= (enemy?.hp ?? 0), player.hp >= (enemy?.hp ?? 0) ? 1 : 2);
      }
    } else if (this.mode === 'team3v3') {
      if (this.blueScore >= this.scoreTarget) {
        this.finishMatch(true, 1);
      } else if (this.redScore >= this.scoreTarget) {
        this.finishMatch(false, 2);
      } else if (this.matchTime >= this.maxMatchTime) {
        this.finishMatch(this.blueScore >= this.redScore, this.blueScore >= this.redScore ? 1 : 2);
      }
    }
  }

  private finishMatch(victory: boolean, rank: number) {
    if (this.matchOver) return;
    this.matchOver = true;
    const player = this.getPlayer();
    const totalPlayers = this.actors.length;
    const kills = player?.kills ?? 0;
    const rewards = calculateMatchRewards(this.mode, rank, totalPlayers, kills, victory);
    this.summary = {
      victory,
      rank,
      totalPlayers,
      mode: this.mode,
      kills,
      damageDealt: this.totalDamageDealt,
      cratesBroken: this.cratesBroken,
      supersUsed: this.supersUsed,
      brawlerId: player?.brawlerId ?? 'shelly',
      trophiesDelta: rewards.trophiesDelta,
      coinsEarned: rewards.coinsEarned,
      powerPointsEarned: rewards.powerPointsEarned,
      gemsEarned: rewards.gemsEarned,
      boxesEarned: rewards.boxesEarned,
      blueScore: this.blueScore,
      redScore: this.redScore,
      durationSec: Math.round(this.matchTime),
    };
    if (victory) sound.playVictory();
    else sound.playDefeat();
    this.onMatchEnd?.(this.summary);
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed: number) {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.4 + Math.random() * 0.7);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(a) * sp;
      p.vy = Math.sin(a) * sp;
      p.size = 4 + Math.random() * 5;
      p.color = color;
      p.life = 0;
      p.maxLife = 0.25 + Math.random() * 0.28;
    }
  }

  private updateParticles(dt: number) {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;
    }
  }

  private updateFloatingTexts(dt: number) {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life += dt;
      ft.y += ft.vy * dt;
      if (ft.life >= ft.maxLife) {
        this.floatingTexts.splice(i, 1);
      }
    }
  }

  public emitHud() {
    const p = this.getPlayer();
    if (!p) return;
    const dist = Math.hypot(p.x - WORLD_WIDTH / 2, p.y - WORLD_HEIGHT / 2);
    let tutorialHint: string | null = null;
    let tutorialHighlight: 'move' | 'aim' | 'super' | null = null;
    if (this.mode === 'tutorial') {
      if (this.tutorialStep === 0) {
        tutorialHint = 'Подвигайся к подсвеченной зоне';
        tutorialHighlight = 'move';
      } else if (this.tutorialStep === 1) {
        tutorialHint = 'Прицелься и сломай ящик / попади в манекен';
        tutorialHighlight = 'aim';
      } else if (this.tutorialStep === 2) {
        tutorialHint = 'Используй Супер на тренировочного бота!';
        tutorialHighlight = 'super';
      }
    }
    this.onHudUpdate?.({
      hp: Math.round(p.hp),
      maxHp: Math.round(p.maxHp),
      ammo: p.ammo,
      superCharge: Math.round(p.superCharge),
      powerCubes: p.powerCubes,
      aliveCount: this.actors.filter((a) => a.alive).length,
      totalCount: this.actors.length,
      kills: p.kills,
      timeRemaining: Math.max(0, Math.round(this.maxMatchTime - this.matchTime)),
      blueScore: this.blueScore,
      redScore: this.redScore,
      stormRadiusPct: Math.round((this.stormRadius / this.stormMaxRadius) * 100),
      inPoison: this.mode === 'showdown' && dist > this.stormRadius,
      playerInBush: p.inBush,
      killFeed: this.killFeedText,
      tutorialStep: this.tutorialStep,
      tutorialHint,
      tutorialHighlight,
    });
  }
}
