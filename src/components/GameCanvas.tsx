import { useEffect, useRef } from 'react';
import { ArenaEngine } from '../game/engine';
import { renderArena } from '../game/renderer';
import { pushRoomPlayerState, subscribeRoomPlayers } from '../game/storage';
import type { BrawlerId, GameMode, HudSnapshot, MatchSummary, OnlineRoomInfo } from '../game/types';

interface GameCanvasProps {
  engineRef: React.MutableRefObject<ArenaEngine>;
  mode: GameMode;
  playerName: string;
  playerBrawler: BrawlerId;
  playerLevel: number;
  localUid: string;
  onlineRoom: OnlineRoomInfo | null;
  paused: boolean;
  fameLabel?: string;
  fameColor?: string;
  onHudUpdate: (hud: HudSnapshot) => void;
  onMatchEnd: (summary: MatchSummary) => void;
}

export function GameCanvas({
  engineRef,
  mode,
  playerName,
  playerBrawler,
  playerLevel,
  localUid,
  onlineRoom,
  paused,
  fameLabel,
  fameColor,
  onHudUpdate,
  onMatchEnd,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onHudRef = useRef(onHudUpdate);
  const onEndRef = useRef(onMatchEnd);
  onHudRef.current = onHudUpdate;
  onEndRef.current = onMatchEnd;

  useEffect(() => {
    engineRef.current.paused = paused;
  }, [paused, engineRef]);

  useEffect(() => {
    const engine = engineRef.current;
    const lastShotRef = { angle: 0, isSuper: false, seq: 0 };

    engine.bindCallbacks({
      onHudUpdate: (hud) => onHudRef.current(hud),
      onMatchEnd: (summary) => onEndRef.current(summary),
      onLocalShot: (angle, isSuper, shotSeq) => {
        lastShotRef.angle = angle;
        lastShotRef.isSuper = isSuper;
        lastShotRef.seq = shotSeq;
      },
    });

    engine.startMatch({
      mode,
      playerName,
      playerBrawler,
      playerLevel,
      seed: onlineRoom?.seed,
      isOnline: Boolean(onlineRoom),
      localUid,
      fameLabel,
      fameColor,
    });

    // Optional online room live subscription & throttled state push
    let unsubRoom: (() => void) | undefined;
    let syncTimer: number | undefined;
    if (onlineRoom) {
      unsubRoom = subscribeRoomPlayers(onlineRoom.roomId, (players) => {
        engine.syncRemotePlayers(players);
      });
      syncTimer = window.setInterval(() => {
        const p = engine.getPlayer();
        if (!p || engine.matchOver) return;
        void pushRoomPlayerState(onlineRoom.roomId, {
          uid: localUid,
          name: p.name,
          brawlerId: p.brawlerId,
          x: p.x,
          y: p.y,
          aimAngle: p.aimAngle,
          hp: Math.round(p.hp),
          maxHp: Math.round(p.maxHp),
          superCharge: Math.round(p.superCharge),
          powerCubes: p.powerCubes,
          alive: p.alive,
          team: p.team,
          inBush: p.inBush,
          shotSeq: lastShotRef.seq,
          shotAngle: lastShotRef.angle,
          shotIsSuper: lastShotRef.isSuper,
        });
      }, 150);
    }

    // Desktop keyboard + mouse controls for seamless testing & play
    const keys = new Set<string>();
    const updateKeyMove = () => {
      let mx = 0;
      let my = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        engine.input.moveX = mx / len;
        engine.input.moveY = my / len;
      } else if (keys.size === 0) {
        engine.input.moveX = 0;
        engine.input.moveY = 0;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      keys.add(e.code);
      updateKeyMove();
      if (e.code === 'Space') engine.input.autoAimQueued = true;
      if (e.code === 'KeyE' || e.code === 'KeyQ') engine.input.superQueued = true;
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
      updateKeyMove();
    };

    const onBlur = () => {
      keys.clear();
      engine.input.moveX = 0;
      engine.input.moveY = 0;
      engine.input.aimActive = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    let rafId = 0;
    let alive = true;
    let lastTs = performance.now();
    let renderedWhilePaused = false;
    const loop = (ts: number) => {
      if (!alive) return;
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      const parent = canvas.parentElement;
      if (engine.paused) {
        if (!renderedWhilePaused && parent) {
          renderArena(ctx, engine, parent.clientWidth, parent.clientHeight, ts / 1000);
          renderedWhilePaused = true;
        }
      } else {
        renderedWhilePaused = false;
        engine.step(dt);
        if (parent) {
          renderArena(ctx, engine, parent.clientWidth, parent.clientHeight, ts / 1000);
        }
      }
      if (alive) {
        rafId = requestAnimationFrame(loop);
      }
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      alive = false;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      engine.running = false;
      unsubRoom?.();
      if (syncTimer) window.clearInterval(syncTimer);
    };
  }, [engineRef, mode, playerName, playerBrawler, playerLevel, localUid, onlineRoom, fameLabel, fameColor]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="arena-canvas"
      className="block h-full w-full touch-none"
      onClick={() => {
        engineRef.current.input.autoAimQueued = true;
      }}
    />
  );
}
