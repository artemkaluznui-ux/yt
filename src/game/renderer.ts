import { BRAWLER_MAP } from './brawlers';
import { ArenaEngine } from './engine';
import { GRID_COLS, GRID_ROWS, TILE_SIZE, WORLD_HEIGHT, WORLD_WIDTH } from './mapGen';
import type { Actor } from './types';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function renderArena(
  ctx: CanvasRenderingContext2D,
  engine: ArenaEngine,
  viewW: number,
  viewH: number,
  timeSec: number
) {
  ctx.save();
  // Deep border surround outside arena
  ctx.fillStyle = '#0f234a';
  ctx.fillRect(0, 0, viewW, viewH);

  // Camera shake
  const shakePower = engine.shakeTrauma * engine.shakeTrauma * 14;
  const sx = (Math.random() - 0.5) * shakePower;
  const sy = (Math.random() - 0.5) * shakePower;

  // Responsive zoom tuned for landscape Brawl Stars field of view
  const baseScale = Math.min(viewW / 920, viewH / 520);
  const zoom = Math.max(0.76, Math.min(1.22, baseScale * 0.96));

  const halfViewWorldW = viewW / (2 * zoom);
  const halfViewWorldH = viewH / (2 * zoom);
  const clampedCamX =
    WORLD_WIDTH > halfViewWorldW * 2
      ? Math.max(halfViewWorldW, Math.min(WORLD_WIDTH - halfViewWorldW, engine.camX))
      : WORLD_WIDTH / 2;
  const clampedCamY =
    WORLD_HEIGHT > halfViewWorldH * 2
      ? Math.max(halfViewWorldH, Math.min(WORLD_HEIGHT - halfViewWorldH, engine.camY))
      : WORLD_HEIGHT / 2;

  ctx.translate(viewW / 2 + sx, viewH / 2 + sy);
  ctx.scale(zoom, zoom);
  ctx.translate(-clampedCamX, -clampedCamY);

  // Visible tile range
  const halfW = halfViewWorldW + TILE_SIZE * 2;
  const halfH = halfViewWorldH + TILE_SIZE * 2;
  const minC = Math.max(0, Math.floor((clampedCamX - halfW) / TILE_SIZE));
  const maxC = Math.min(GRID_COLS - 1, Math.ceil((clampedCamX + halfW) / TILE_SIZE));
  const minR = Math.max(0, Math.floor((clampedCamY - halfH) / TILE_SIZE));
  const maxR = Math.min(GRID_ROWS - 1, Math.ceil((clampedCamY + halfH) / TILE_SIZE));

  // Warm sunlit Brawl desert ground checkerboard
  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      const x = c * TILE_SIZE;
      const y = r * TILE_SIZE;
      ctx.fillStyle = (r + c) % 2 === 0 ? '#e8c47c' : '#dfb669';
      ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
    }
  }

  // Subtle center arena ring emblem
  ctx.save();
  ctx.strokeStyle = 'rgba(139, 94, 34, 0.25)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, 130, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Interactive Tutorial Step 1 Glowing Green Zone & Arrow
  if (engine.mode === 'tutorial' && engine.tutorialStep === 0) {
    const pulse = 1 + Math.sin(timeSec * 6) * 0.08;
    const zx = engine.tutorialZoneX;
    const zy = engine.tutorialZoneY;
    const zr = engine.tutorialZoneRadius * pulse;
    ctx.save();
    ctx.fillStyle = 'rgba(34, 197, 94, 0.28)';
    ctx.beginPath();
    ctx.arc(zx, zy, zr, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#4ade80';
    ctx.setLineDash([14, 10]);
    ctx.lineDashOffset = -timeSec * 50;
    ctx.stroke();
    ctx.setLineDash([]);

    // Bouncing golden arrow above zone
    const ay = zy - zr - 16 + Math.sin(timeSec * 7) * 6;
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#0b1120';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(zx, ay + 14);
    ctx.lineTo(zx - 13, ay - 6);
    ctx.lineTo(zx + 13, ay - 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Poison / Fire puddles
  for (const pd of engine.puddles) {
    const fade = Math.max(0.2, 1 - pd.life / pd.maxLife);
    ctx.save();
    ctx.globalAlpha = fade * 0.72;
    ctx.fillStyle = pd.isSuper ? '#a855f7' : '#22c55e';
    ctx.beginPath();
    ctx.arc(pd.x, pd.y, pd.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#0b1120';
    ctx.stroke();
    ctx.restore();
  }

  // Power cubes
  for (const c of engine.cubes) {
    const bob = Math.sin(c.bobPhase) * 4;
    ctx.save();
    ctx.translate(c.x, c.y + bob);
    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 14 - bob * 0.5, 13, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Glowing emerald crate
    drawRoundedRect(ctx, -12, -12, 24, 24, 5);
    ctx.fillStyle = '#22c55e';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#0b1120';
    ctx.stroke();
    // Lightning inner mark
    ctx.fillStyle = '#bbf7d0';
    ctx.beginPath();
    ctx.moveTo(2, -7);
    ctx.lineTo(-4, 1);
    ctx.lineTo(1, 1);
    ctx.lineTo(-2, 7);
    ctx.lineTo(5, -1);
    ctx.lineTo(0, -1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Aim trajectory guide for local player
  const player = engine.getPlayer();
  if (player && player.alive && engine.input.aimActive && Math.hypot(engine.input.aimX, engine.input.aimY) > 0.16) {
    const def = BRAWLER_MAP[player.brawlerId];
    const ang = Math.atan2(engine.input.aimY, engine.input.aimX);
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(ang);
    ctx.globalAlpha = 0.36;
    ctx.fillStyle = player.superCharge >= 100 ? '#facc15' : '#ffffff';
    if (def.pellets > 1) {
      const halfSpread = ((def.spreadDeg * Math.PI) / 180) * 0.55;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, def.range, -halfSpread, halfSpread);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillRect(0, -def.bulletRadius, def.range, def.bulletRadius * 2);
    }
    ctx.strokeStyle = '#0b1120';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // Solid Walls & Crates (with 2.5D top extrusion)
  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      const t = engine.tiles[r][c];
      if (t.type === 'empty' || t.type === 'bush') continue;
      drawTileObstacle(ctx, t.x, t.y, t.type, t.hp, t.maxHp);
    }
  }

  // Actors sorted by Y for crisp overlap
  const sortedActors = [...engine.actors].sort((a, b) => a.y - b.y);
  for (const a of sortedActors) {
    if (!a.alive && a.koTimer <= 0) continue;
    drawActor(ctx, a, player, engine.mode === 'team3v3', timeSec);
  }

  // Bushes drawn OVER actors for stealth feel (semi-transparent when player is inside)
  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      const t = engine.tiles[r][c];
      if (t.type !== 'bush') continue;
      const playerInside =
        player &&
        player.alive &&
        Math.abs(player.x - (t.x + TILE_SIZE / 2)) < 68 &&
        Math.abs(player.y - (t.y + TILE_SIZE / 2)) < 68;
      ctx.globalAlpha = playerInside ? 0.5 : 0.96;
      drawBush(ctx, t.x, t.y, timeSec, r * 3 + c);
    }
  }
  ctx.globalAlpha = 1;

  // Projectiles with distinct shapes for Crow daggers & Brock rockets
  for (const pr of engine.projectiles) {
    if (pr.isThrow && pr.height > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(pr.x, pr.y, pr.radius * 0.9, pr.radius * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const py = pr.y - pr.height;
    if (pr.brawlerId === 'crow') {
      const ang = Math.atan2(pr.vy, pr.vx);
      ctx.save();
      ctx.translate(pr.x, py);
      ctx.rotate(ang);
      ctx.fillStyle = pr.isSuper ? '#4ade80' : '#a855f7';
      ctx.strokeStyle = '#0b1120';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(pr.radius + 7, 0);
      ctx.lineTo(-pr.radius, -pr.radius * 0.65);
      ctx.lineTo(-pr.radius * 0.4, 0);
      ctx.lineTo(-pr.radius, pr.radius * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (pr.brawlerId === 'brock') {
      const ang = Math.atan2(pr.vy, pr.vx);
      ctx.save();
      ctx.translate(pr.x, py);
      ctx.rotate(ang);
      drawRoundedRect(ctx, -pr.radius * 1.15, -pr.radius * 0.55, pr.radius * 2.1, pr.radius * 1.1, 4);
      ctx.fillStyle = pr.isSuper ? '#ef4444' : '#fb923c';
      ctx.fill();
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = '#0b1120';
      ctx.stroke();
      // Warhead nose
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(pr.radius * 0.75, 0, pr.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.arc(pr.x, py, pr.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#0b1120';
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(pr.x - pr.radius * 0.28, py - pr.radius * 0.28, pr.radius * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Pooled particles
  for (const p of engine.particles) {
    if (!p.active) continue;
    const alpha = Math.max(0, 1 - p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Floating damage & pickup text
  ctx.font = '900 18px "Lilita One", "Rubik", sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#0b1120';
  for (const ft of engine.floatingTexts) {
    const alpha = Math.max(0, 1 - ft.life / ft.maxLife);
    ctx.globalAlpha = alpha;
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;

  // Showdown Poison Cloud ring (lightweight thick outer stroke ring)
  if (engine.mode === 'showdown') {
    const outerPad = 900;
    ctx.beginPath();
    ctx.arc(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, engine.stormRadius + outerPad / 2, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.34)';
    ctx.lineWidth = outerPad;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, engine.stormRadius, 0, Math.PI * 2);
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 10;
    ctx.stroke();
  }

  // Above-head HP bars & ammo drawn crisp on top of bushes for visible actors
  for (const a of engine.actors) {
    if (!a.alive) continue;
    const isHiddenEnemy = !a.isPlayer && a.inBush && player && Math.hypot(a.x - player.x, a.y - player.y) > 125;
    if (isHiddenEnemy) continue;
    drawActorOverheadHud(
      ctx,
      a,
      engine.mode === 'team3v3',
      a.isPlayer ? engine.playerFameColor : null
    );
  }

  ctx.restore();

  // Mini-map (compact top-right radar inside canvas)
  drawMinimap(ctx, engine, viewW);
}

function drawTileObstacle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  type: 'wall' | 'steel' | 'crate',
  hp: number,
  maxHp: number
) {
  // Ground shadow
  ctx.fillStyle = 'rgba(11, 17, 32, 0.25)';
  drawRoundedRect(ctx, x + 4, y + 10, TILE_SIZE - 4, TILE_SIZE - 4, 8);
  ctx.fill();

  const sideColor = type === 'steel' ? '#334155' : type === 'crate' ? '#854d0e' : '#a16207';
  const topColor = type === 'steel' ? '#64748b' : type === 'crate' ? '#eab308' : '#d99b43';

  // Extruded front face
  drawRoundedRect(ctx, x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4, 8);
  ctx.fillStyle = sideColor;
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#0b1120';
  ctx.stroke();

  // Top surface
  drawRoundedRect(ctx, x + 3, y + 2, TILE_SIZE - 6, TILE_SIZE - 14, 7);
  ctx.fillStyle = topColor;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#0b1120';
  ctx.stroke();

  if (type === 'crate') {
    // Power cube crate green star badge
    ctx.fillStyle = '#22c55e';
    drawRoundedRect(ctx, x + 20, y + 14, 24, 24, 5);
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#0b1120';
    ctx.stroke();
    if (hp < maxHp) {
      const pct = Math.max(0, hp / maxHp);
      ctx.fillStyle = '#0b1120';
      ctx.fillRect(x + 8, y - 6, TILE_SIZE - 16, 7);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(x + 9, y - 5, (TILE_SIZE - 18) * pct, 5);
    }
  } else if (type === 'wall') {
    ctx.strokeStyle = 'rgba(11,17,32,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 12, y + 22);
    ctx.lineTo(x + TILE_SIZE - 12, y + 22);
    ctx.stroke();
  }
}

function drawBush(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  timeSec: number,
  seed: number
) {
  const sway = Math.sin(timeSec * 2.2 + seed) * 1.8;
  const cx = x + TILE_SIZE / 2 + sway;
  const cy = y + TILE_SIZE / 2;

  // Outer dark outline silhouette
  ctx.fillStyle = '#0b1120';
  ctx.beginPath();
  ctx.arc(cx - 12, cy + 5, 22, 0, Math.PI * 2);
  ctx.moveTo(cx + 34, cy + 5);
  ctx.arc(cx + 12, cy + 5, 22, 0, Math.PI * 2);
  ctx.moveTo(cx + 24, cy - 8);
  ctx.arc(cx, cy - 8, 24, 0, Math.PI * 2);
  ctx.fill();

  // Solid deep emerald body
  ctx.fillStyle = '#15803d';
  ctx.beginPath();
  ctx.arc(cx - 12, cy + 5, 19, 0, Math.PI * 2);
  ctx.moveTo(cx + 31, cy + 5);
  ctx.arc(cx + 12, cy + 5, 19, 0, Math.PI * 2);
  ctx.moveTo(cx + 21, cy - 8);
  ctx.arc(cx, cy - 8, 21, 0, Math.PI * 2);
  ctx.fill();

  // Brighter leafy crown highlights
  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.arc(cx - 9, cy - 6, 13, 0, Math.PI * 2);
  ctx.moveTo(cx + 22, cy - 4);
  ctx.arc(cx + 10, cy - 4, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#4ade80';
  ctx.beginPath();
  ctx.arc(cx - 4, cy - 13, 7, 0, Math.PI * 2);
  ctx.fill();
}

function drawActor(
  ctx: CanvasRenderingContext2D,
  a: Actor,
  player: Actor | undefined,
  isTeamMode: boolean,
  timeSec: number
) {
  const def = BRAWLER_MAP[a.brawlerId];
  const isHiddenEnemy = !a.isPlayer && a.inBush && player && Math.hypot(a.x - player.x, a.y - player.y) > 125;
  if (isHiddenEnemy) return;

  const bob = Math.sin(a.walkPhase) * 2.8;
  const koScale = a.alive ? 1 : Math.max(0.2, a.koTimer / 0.45);
  const alpha = !a.alive ? koScale : a.inBush && a.isPlayer ? 0.68 : 1;
  const r = a.radius;
  const flash = a.hitFlash > 0;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(a.x, a.y + bob);
  ctx.scale(koScale, koScale);

  // Under-feet selection & identity ring (distinct green/gold highlight for player so never lost!)
  ctx.save();
  ctx.translate(0, 7 - bob);
  if (a.isPlayer) {
    // Outer soft gold glow ring
    ctx.beginPath();
    ctx.ellipse(0, 0, r + 13, r * 0.58 + 7, 0, 0, Math.PI * 2);
    ctx.fillStyle = a.superCharge >= 100 ? 'rgba(250, 204, 21, 0.32)' : 'rgba(34, 197, 94, 0.26)';
    ctx.fill();

    // Inner bright emerald base
    ctx.beginPath();
    ctx.ellipse(0, 0, r + 9, r * 0.56 + 5, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fill();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#22c55e';
    ctx.stroke();

    // Crisp rotating gold ring when super ready, else subtle gold inner dash
    ctx.beginPath();
    ctx.ellipse(0, 0, r + 12, r * 0.58 + 7, 0, 0, Math.PI * 2);
    ctx.lineWidth = a.superCharge >= 100 ? 3.5 : 2.5;
    ctx.strokeStyle = '#facc15';
    if (a.superCharge >= 100) {
      ctx.setLineDash([10, 6]);
      ctx.lineDashOffset = -timeSec * 38;
    }
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    ctx.beginPath();
    ctx.ellipse(0, 0, r + 6, r * 0.52 + 4, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = isTeamMode && player && a.team === player.team ? '#38bdf8' : '#ef4444';
    ctx.stroke();
  }
  ctx.restore();

  // Max turbo speed aura ring
  if (a.speedBoostTimer > 0) {
    ctx.save();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.arc(0, 0, r + 10 + Math.sin(timeSec * 16) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Weapon layer rotated toward aimAngle (behind body edge for bazooka/wings feel)
  const rec = a.recoil * 5;
  ctx.save();
  ctx.rotate(a.aimAngle);
  drawBrawlerWeapon(ctx, def.weaponType, r, rec);
  ctx.restore();

  // Distinct recognizable body & head silhouettes per brawler
  if (a.brawlerId === 'crow') {
    // Wing feathers extending laterally perpendicular to aim
    ctx.save();
    ctx.rotate(a.aimAngle);
    ctx.fillStyle = flash ? '#ffffff' : '#1e1b4b';
    ctx.strokeStyle = '#0b1120';
    ctx.lineWidth = 3;
    // Left wing
    ctx.beginPath();
    ctx.moveTo(-4, -r + 2);
    ctx.lineTo(-18, -r - 12);
    ctx.lineTo(-4, -r - 6);
    ctx.lineTo(-14, -r - 17);
    ctx.lineTo(8, -r + 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Right wing
    ctx.beginPath();
    ctx.moveTo(-4, r - 2);
    ctx.lineTo(-18, r + 12);
    ctx.lineTo(-4, r + 6);
    ctx.lineTo(-14, r + 17);
    ctx.lineTo(8, r - 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Dark purple jacket torso
    ctx.fillStyle = flash ? '#ffffff' : '#312e81';
    ctx.strokeStyle = '#0b1120';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Jacket collar
    ctx.fillStyle = flash ? '#ffffff' : '#4c1d95';
    ctx.beginPath();
    ctx.arc(0, -1, r * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Black crow head + spiky crest
    ctx.fillStyle = flash ? '#ffffff' : '#0f172a';
    ctx.beginPath();
    ctx.arc(0, -4, r * 0.58, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-9, -r + 6);
    ctx.lineTo(-11, -r - 8);
    ctx.lineTo(-2, -r + 1);
    ctx.lineTo(2, -r - 10);
    ctx.lineTo(7, -r + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sharp golden beak pointing along aimAngle
    const bx = Math.cos(a.aimAngle) * (r * 0.45);
    const by = Math.sin(a.aimAngle) * (r * 0.35) - 2;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(a.aimAngle);
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#0b1120';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(13, 0);
    ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Fierce yellow eyes oriented along aim direction
    const cex = Math.cos(a.aimAngle) * 3;
    const cey = Math.sin(a.aimAngle) * 2 - 5;
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(cex - 5, cey, 3.4, 0, Math.PI * 2);
    ctx.arc(cex + 5, cey, 3.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (a.brawlerId === 'spike') {
    // Cactus spikes around body
    ctx.fillStyle = '#bbf7d0';
    ctx.strokeStyle = '#0b1120';
    ctx.lineWidth = 2.2;
    for (let k = 0; k < 6; k++) {
      const sa = (Math.PI * 2 * k) / 6 + 0.3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(sa - 0.16) * (r - 2), Math.sin(sa - 0.16) * (r - 2));
      ctx.lineTo(Math.cos(sa) * (r + 8), Math.sin(sa) * (r + 8));
      ctx.lineTo(Math.cos(sa + 0.16) * (r - 2), Math.sin(sa + 0.16) * (r - 2));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Green cactus body
    ctx.fillStyle = flash ? '#ffffff' : '#22c55e';
    ctx.strokeStyle = '#0b1120';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Purple shorts lower band
    ctx.fillStyle = flash ? '#ffffff' : '#7e22ce';
    ctx.beginPath();
    ctx.arc(0, 2, r - 1.5, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Pink flower on top of head
    ctx.fillStyle = '#ec4899';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(-5, -r + 5, 5.5, 0, Math.PI * 2);
    ctx.moveTo(10.5, -r + 5);
    ctx.arc(5, -r + 5, 5.5, 0, Math.PI * 2);
    ctx.moveTo(5.5, -r + 0);
    ctx.arc(0, -r + 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, -r + 4, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Dark iconic triangle eyes & mouth
    const ex = Math.cos(a.aimAngle) * 3;
    const ey = Math.sin(a.aimAngle) * 2 - 3;
    ctx.fillStyle = '#0b1120';
    ctx.beginPath();
    ctx.moveTo(ex - 9, ey + 2);
    ctx.lineTo(ex - 5, ey - 5);
    ctx.lineTo(ex - 1, ey + 2);
    ctx.closePath();
    ctx.moveTo(ex + 1, ey + 2);
    ctx.lineTo(ex + 5, ey - 5);
    ctx.lineTo(ex + 9, ey + 2);
    ctx.closePath();
    ctx.fill();
  } else if (a.brawlerId === 'max') {
    // Sleek sporty red & yellow suit
    ctx.fillStyle = flash ? '#ffffff' : '#dc2626';
    ctx.strokeStyle = '#0b1120';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Yellow racing stripe
    ctx.fillStyle = flash ? '#ffffff' : '#facc15';
    drawRoundedRect(ctx, -6, -r + 3, 12, r * 2 - 6, 4);
    ctx.fill();

    // Red aerodynamic helmet
    ctx.fillStyle = flash ? '#ffffff' : '#b91c1c';
    ctx.beginPath();
    ctx.arc(0, -4, r * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.stroke();

    // Dark blue visor
    ctx.fillStyle = '#0f172a';
    drawRoundedRect(ctx, -11, -7, 22, 8, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-7, -5, 9, 3);

    // Yellow lightning bolt emblem on forehead
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(2, -16);
    ctx.lineTo(-4, -9);
    ctx.lineTo(0, -9);
    ctx.lineTo(-2, -3);
    ctx.lineTo(5, -10);
    ctx.lineTo(1, -10);
    ctx.closePath();
    ctx.fill();
  } else if (a.brawlerId === 'brock') {
    // Blue jacket torso
    ctx.fillStyle = flash ? '#ffffff' : '#2563eb';
    ctx.strokeStyle = '#0b1120';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // White/navy chest shirt accent
    ctx.fillStyle = '#1e3a8a';
    drawRoundedRect(ctx, -8, -4, 16, 16, 4);
    ctx.fill();

    // Head
    ctx.fillStyle = flash ? '#ffffff' : '#92400e';
    ctx.beginPath();
    ctx.arc(0, -4, r * 0.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.stroke();

    // Flat-top dark hair
    ctx.fillStyle = '#0f172a';
    drawRoundedRect(ctx, -12, -r + 2, 24, 11, 3);
    ctx.fill();
    ctx.stroke();

    // Cool dark sunglasses
    ctx.fillStyle = '#0f172a';
    drawRoundedRect(ctx, -11, -7, 10, 6, 2);
    ctx.fill();
    drawRoundedRect(ctx, 1, -7, 10, 6, 2);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-9, -5);
    ctx.lineTo(-4, -5);
    ctx.moveTo(3, -5);
    ctx.lineTo(8, -5);
    ctx.stroke();
  } else {
    // Distinct silhouettes for Shelly, Colt, Bull, Piper, Barley
    ctx.fillStyle = flash ? '#ffffff' : def.primaryColor;
    ctx.strokeStyle = '#0b1120';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Vest / sash
    ctx.fillStyle = flash ? '#ffffff' : def.secondaryColor;
    drawRoundedRect(ctx, -r * 0.5, -2, r, r * 0.62, 5);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.stroke();

    // Head
    ctx.fillStyle = flash ? '#ffffff' : a.brawlerId === 'barley' ? '#94a3b8' : '#fed7aa';
    ctx.beginPath();
    ctx.arc(0, -4, r * 0.66, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // Iconic headwear
    ctx.fillStyle = flash ? '#ffffff' : def.hatColor;
    if (a.brawlerId === 'barley') {
      drawRoundedRect(ctx, -11, -r - 4, 22, 13, 3);
      ctx.fill();
      ctx.stroke();
    } else if (a.brawlerId === 'piper') {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, -9, r * 0.72, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (a.brawlerId === 'shelly') {
      ctx.beginPath();
      ctx.arc(0, -7, r * 0.66, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-10, -10, 20, 4);
    } else {
      ctx.beginPath();
      ctx.arc(0, -7, r * 0.62, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Eyes tracking aim direction
    const ex = Math.cos(a.aimAngle) * 3.5;
    const ey = Math.sin(a.aimAngle) * 2.5 - 3.5;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 5, ey, 3.8, 0, Math.PI * 2);
    ctx.arc(ex + 5, ey, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0b1120';
    ctx.beginPath();
    ctx.arc(ex - 4.4, ey, 2, 0, Math.PI * 2);
    ctx.arc(ex + 5.6, ey, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawBrawlerWeapon(
  ctx: CanvasRenderingContext2D,
  weaponType: string,
  r: number,
  rec: number
) {
  ctx.lineWidth = 2.8;
  ctx.strokeStyle = '#0b1120';

  if (weaponType === 'daggers') {
    // 3 fanned glowing green poison daggers
    for (const ang of [-0.36, 0, 0.36]) {
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.moveTo(r - 4 - rec, -3.5);
      ctx.lineTo(r + 16 - rec, 0);
      ctx.lineTo(r - 4 - rec, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } else if (weaponType === 'bazooka') {
    // Large shoulder-mounted rocket launcher on right side
    drawRoundedRect(ctx, -10 - rec, 5, 42, 13, 4);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(0 - rec, 6, 8, 11);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(31 - rec, 11.5, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (weaponType === 'blaster') {
    // Futuristic cyan/yellow energy blaster
    drawRoundedRect(ctx, 8 - rec, -6, 26, 12, 5);
    ctx.fillStyle = '#38bdf8';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(14 - rec, -3, 10, 6);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(33 - rec, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (weaponType === 'cactus') {
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(22 - rec, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.arc(22 - rec, -4, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (weaponType === 'bottle') {
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.arc(21 - rec, 0, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (weaponType === 'pistols') {
    ctx.fillStyle = '#64748b';
    drawRoundedRect(ctx, 8 - rec, -15, 20, 8, 3);
    ctx.fill();
    ctx.stroke();
    drawRoundedRect(ctx, 8 - rec, 7, 20, 8, 3);
    ctx.fill();
    ctx.stroke();
  } else {
    const len = weaponType === 'rifle' ? 34 : 25;
    ctx.fillStyle = weaponType === 'rifle' ? '#0284c7' : '#475569';
    drawRoundedRect(ctx, 6 - rec, -6, len, 12, 4);
    ctx.fill();
    ctx.stroke();
  }
}

function drawActorOverheadHud(
  ctx: CanvasRenderingContext2D,
  a: Actor,
  isTeamMode: boolean,
  fameColor: string | null = null
) {
  const def = BRAWLER_MAP[a.brawlerId];
  const barW = 58;
  const barH = 9;
  const x = a.x - barW / 2;
  const y = a.y - a.radius - 28;

  // Small colored role badge + name row above HP bar
  const roleLabel = a.isPlayer ? `YOU · ${def.role}` : def.role;
  ctx.font = '800 9px "Rubik", sans-serif';
  const badgeTextW = ctx.measureText(roleLabel).width;
  const badgeW = badgeTextW + 10;
  const badgeH = 13;
  drawRoundedRect(ctx, a.x - badgeW / 2, y - 30, badgeW, badgeH, 5);
  ctx.fillStyle = a.isPlayer ? '#16a34a' : def.roleColor;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#0b1120';
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(roleLabel, a.x, y - 20.5);

  // Player / bot name + planetary Fame emblem dot next to player's nickname
  ctx.font = '800 11px "Rubik", sans-serif';
  const nameW = ctx.measureText(a.name).width;
  if (a.isPlayer && fameColor) {
    const fx = a.x - nameW / 2 - 9;
    const fy = y - 8.5;
    ctx.beginPath();
    ctx.arc(fx, fy, 5.2, 0, Math.PI * 2);
    ctx.fillStyle = fameColor;
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#0b1120';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(fx - 1.5, fy - 1.5, 1.8, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fill();
  }
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#0b1120';
  ctx.strokeText(a.name, a.x, y - 5);
  ctx.fillStyle = a.isPlayer ? '#fde047' : '#ffffff';
  ctx.fillText(a.name, a.x, y - 5);

  // Power cube badge
  if (a.powerCubes > 0) {
    ctx.fillStyle = '#22c55e';
    drawRoundedRect(ctx, x - 18, y - 2, 15, 13, 4);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#0b1120';
    ctx.stroke();
    ctx.font = '900 10px "Rubik", sans-serif';
    ctx.fillStyle = '#0b1120';
    ctx.fillText(String(a.powerCubes), x - 10.5, y + 8);
  }

  // HP bar background
  drawRoundedRect(ctx, x, y, barW, barH, 4);
  ctx.fillStyle = '#0b1120';
  ctx.fill();

  // Delayed trailing damage ghost bar
  const ghostPct = Math.max(0, Math.min(1, a.displayHp / a.maxHp));
  drawRoundedRect(ctx, x + 2, y + 2, (barW - 4) * ghostPct, barH - 4, 2);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();

  // Live HP fill
  const hpPct = Math.max(0, Math.min(1, a.hp / a.maxHp));
  drawRoundedRect(ctx, x + 2, y + 2, (barW - 4) * hpPct, barH - 4, 2);
  ctx.fillStyle = a.isPlayer ? '#22c55e' : isTeamMode && a.team === 0 ? '#38bdf8' : '#ef4444';
  ctx.fill();

  // 3 Ammo cells under player's HP bar
  if (a.isPlayer) {
    const cellW = (barW - 4) / 3;
    for (let i = 0; i < 3; i++) {
      const cx = x + i * (cellW + 2);
      drawRoundedRect(ctx, cx, y + barH + 2, cellW, 6, 2);
      ctx.fillStyle = '#0b1120';
      ctx.fill();
      if (i < a.ammo) {
        drawRoundedRect(ctx, cx + 1, y + barH + 3, cellW - 2, 4, 1.5);
        ctx.fillStyle = '#f97316';
        ctx.fill();
      } else if (i === a.ammo) {
        const frac = Math.min(1, a.reloadTimer / def.reloadTime);
        drawRoundedRect(ctx, cx + 1, y + barH + 3, (cellW - 2) * frac, 4, 1.5);
        ctx.fillStyle = '#fde68a';
        ctx.fill();
      }
    }
  }
}

function drawMinimap(ctx: CanvasRenderingContext2D, engine: ArenaEngine, viewW: number) {
  const size = 78;
  const x = viewW - size - 14;
  const y = 60;
  ctx.save();
  ctx.globalAlpha = 0.88;
  drawRoundedRect(ctx, x, y, size, size, 10);
  ctx.fillStyle = '#0f234a';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#0b1120';
  ctx.stroke();

  const scale = size / WORLD_WIDTH;
  if (engine.mode === 'showdown') {
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, Math.min(size / 2 - 2, engine.stormRadius * scale), 0, Math.PI * 2);
    ctx.stroke();
  }

  for (const a of engine.actors) {
    if (!a.alive) continue;
    ctx.fillStyle = a.isPlayer ? '#facc15' : '#ef4444';
    ctx.beginPath();
    ctx.arc(x + a.x * scale, y + a.y * scale, a.isPlayer ? 4 : 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
