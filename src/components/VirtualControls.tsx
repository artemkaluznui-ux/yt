import { useRef, useState } from 'react';
import { Crosshair, Zap } from 'lucide-react';
import type { ArenaEngine } from '../game/engine';

interface VirtualControlsProps {
  engineRef: React.MutableRefObject<ArenaEngine>;
  superCharge: number;
  tutorialHighlight?: 'move' | 'aim' | 'super' | null;
}

const STICK_RADIUS = 44;

export function VirtualControls({ engineRef, superCharge, tutorialHighlight = null }: VirtualControlsProps) {
  const movePointerId = useRef<number | null>(null);
  const aimPointerId = useRef<number | null>(null);
  const moveOrigin = useRef({ x: 0, y: 0 });
  const aimOrigin = useRef({ x: 0, y: 0 });
  const aimMoved = useRef(false);

  const [moveKnob, setMoveKnob] = useState({ x: 0, y: 0 });
  const [aimKnob, setAimKnob] = useState({ x: 0, y: 0 });
  const [aimActive, setAimActive] = useState(false);

  const handleMoveDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (movePointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    movePointerId.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    moveOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateMove(e.clientX, e.clientY);
  };

  const updateMove = (cx: number, cy: number) => {
    const dx = cx - moveOrigin.current.x;
    const dy = cy - moveOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, STICK_RADIUS);
    const ang = Math.atan2(dy, dx);
    const kx = dist > 0.01 ? Math.cos(ang) * clamped : 0;
    const ky = dist > 0.01 ? Math.sin(ang) * clamped : 0;
    setMoveKnob({ x: kx, y: ky });
    engineRef.current.input.moveX = kx / STICK_RADIUS;
    engineRef.current.input.moveY = ky / STICK_RADIUS;
  };

  const handleMoveMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== movePointerId.current) return;
    updateMove(e.clientX, e.clientY);
  };

  const handleMoveUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== movePointerId.current) return;
    movePointerId.current = null;
    setMoveKnob({ x: 0, y: 0 });
    engineRef.current.input.moveX = 0;
    engineRef.current.input.moveY = 0;
  };

  const handleAimDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (aimPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    aimPointerId.current = e.pointerId;
    aimMoved.current = false;
    const rect = e.currentTarget.getBoundingClientRect();
    aimOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    setAimActive(true);
    engineRef.current.input.aimActive = true;
    updateAim(e.clientX, e.clientY);
  };

  const updateAim = (cx: number, cy: number) => {
    const dx = cx - aimOrigin.current.x;
    const dy = cy - aimOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 14) aimMoved.current = true;
    const clamped = Math.min(dist, STICK_RADIUS);
    const ang = Math.atan2(dy, dx);
    const kx = dist > 0.01 ? Math.cos(ang) * clamped : 0;
    const ky = dist > 0.01 ? Math.sin(ang) * clamped : 0;
    setAimKnob({ x: kx, y: ky });
    engineRef.current.input.aimX = kx / STICK_RADIUS;
    engineRef.current.input.aimY = ky / STICK_RADIUS;
  };

  const handleAimMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== aimPointerId.current) return;
    updateAim(e.clientX, e.clientY);
  };

  const handleAimUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== aimPointerId.current) return;
    aimPointerId.current = null;
    if (aimMoved.current) {
      engineRef.current.input.fireQueued = true;
    } else {
      engineRef.current.input.autoAimQueued = true;
    }
    setAimKnob({ x: 0, y: 0 });
    setAimActive(false);
    engineRef.current.input.aimActive = false;
    engineRef.current.input.aimX = 0;
    engineRef.current.input.aimY = 0;
  };

  const handleSuperClick = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (superCharge >= 100) {
      engineRef.current.input.superQueued = true;
    }
  };

  const superReady = superCharge >= 100;
  const pct = Math.min(100, Math.max(0, superCharge));
  const ringCircumference = 2 * Math.PI * 26;
  const ringOffset = ringCircumference * (1 - pct / 100);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex w-full items-end justify-between px-6 pb-4">
      {/* Left Movement Joystick */}
      <div
        role="application"
        aria-label="Джойстик движения"
        data-testid="joystick-move"
        onPointerDown={handleMoveDown}
        onPointerMove={handleMoveMove}
        onPointerUp={handleMoveUp}
        onPointerCancel={handleMoveUp}
        className={`pointer-events-auto relative flex h-28 w-28 touch-none items-center justify-center rounded-full border-[3px] border-[#0b1120] bg-slate-900/45 shadow-lg ${
          tutorialHighlight === 'move' ? 'animate-tutorial-ring ring-4 ring-emerald-400' : ''
        }`}
      >
        <div
          style={{ transform: `translate(${moveKnob.x}px, ${moveKnob.y}px)` }}
          className="h-12 w-12 rounded-full border-[3px] border-[#0b1120] bg-sky-400 shadow-[inset_0_3px_0_rgba(255,255,255,0.5)]"
        />
      </div>

      {/* Right Super + Aim Controls */}
      <div className="flex items-end gap-4">
        {/* Super Button */}
        <button
          type="button"
          tabIndex={-1}
          aria-label="Кнопка супера"
          data-testid="btn-super"
          onPointerDown={handleSuperClick}
          className={`pointer-events-auto relative mb-8 flex h-16 w-16 touch-none items-center justify-center rounded-full border-[3px] border-[#0b1120] transition-transform active:scale-90 ${
            superReady
              ? 'animate-super-ready bg-yellow-400 text-[#0b1120]'
              : 'bg-slate-900/60 text-white/60'
          } ${tutorialHighlight === 'super' ? 'animate-tutorial-ring ring-4 ring-yellow-300' : ''}`}
        >
          <svg className="pointer-events-none absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 60 60">
            <circle cx="30" cy="30" r="26" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="5" />
            <circle
              cx="30"
              cy="30"
              r="26"
              fill="none"
              stroke={superReady ? '#ffffff' : '#facc15'}
              strokeWidth="5"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringOffset}
              strokeLinecap="round"
            />
          </svg>
          <Zap className="relative h-7 w-7 fill-current" />
          <span className="pointer-events-none absolute -bottom-2 rounded bg-[#0b1120] px-1.5 py-0.5 text-[10px] font-black leading-none text-yellow-300 tabular-nums">
            {superReady ? 'УЛЬТА' : `${pct}%`}
          </span>
        </button>

        {/* Right Aim / Shoot Joystick */}
        <div
          role="application"
          aria-label="Джойстик прицеливания и стрельбы"
          data-testid="joystick-aim"
          onPointerDown={handleAimDown}
          onPointerMove={handleAimMove}
          onPointerUp={handleAimUp}
          onPointerCancel={handleAimUp}
          className={`pointer-events-auto relative flex h-28 w-28 touch-none items-center justify-center rounded-full border-[3px] border-[#0b1120] shadow-lg ${
            aimActive ? 'bg-red-600/55' : 'bg-slate-900/45'
          } ${tutorialHighlight === 'aim' ? 'animate-tutorial-ring ring-4 ring-emerald-400' : ''}`}
        >
          <div
            style={{ transform: `translate(${aimKnob.x}px, ${aimKnob.y}px)` }}
            className="flex h-12 w-12 items-center justify-center rounded-full border-[3px] border-[#0b1120] bg-red-500 text-white shadow-[inset_0_3px_0_rgba(255,255,255,0.45)]"
          >
            <Crosshair className="h-6 w-6" />
          </div>
        </div>
      </div>
    </div>
  );
}
