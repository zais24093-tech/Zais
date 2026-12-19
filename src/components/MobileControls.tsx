import { useRef, useState } from 'react';
import { HudSnapshot } from '../game/types';

interface MobileControlsProps {
  hud: HudSnapshot;
  onMove: (dx: number, dz: number) => void;
  onLook: (dx: number, dy: number) => void;
  onFireChange: (firing: boolean) => void;
  onToggleAds: () => void;
  onToggleCrouch: () => void;
  onReload: () => void;
  onInteract: () => void;
}

const JOY_RADIUS = 44;

export function MobileControls({
  hud,
  onMove,
  onLook,
  onFireChange,
  onToggleAds,
  onToggleCrouch,
  onReload,
  onInteract,
}: MobileControlsProps) {
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });
  const joyTouchId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const lookTouchId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });

  const handleJoyStart = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyTouchId.current !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    joyTouchId.current = t.identifier;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    setKnob({ x: 0, y: 0, active: true });
  };

  const handleJoyMove = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyTouchId.current === null) return;
    const touch = Array.from(e.changedTouches).find((t) => t.identifier === joyTouchId.current);
    if (!touch) return;
    let dx = touch.clientX - joyOrigin.current.x;
    let dy = touch.clientY - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > JOY_RADIUS) {
      dx = (dx / dist) * JOY_RADIUS;
      dy = (dy / dist) * JOY_RADIUS;
    }
    setKnob({ x: dx, y: dy, active: true });
    onMove(dx / JOY_RADIUS, dy / JOY_RADIUS);
  };

  const handleJoyEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyTouchId.current === null) return;
    const ended = Array.from(e.changedTouches).find((t) => t.identifier === joyTouchId.current);
    if (!ended) return;
    joyTouchId.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onMove(0, 0);
  };

  const handleLookStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (lookTouchId.current !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    lookTouchId.current = t.identifier;
    lookLast.current = { x: t.clientX, y: t.clientY };
  };

  const handleLookMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (lookTouchId.current === null) return;
    const touch = Array.from(e.changedTouches).find((t) => t.identifier === lookTouchId.current);
    if (!touch) return;
    const dx = touch.clientX - lookLast.current.x;
    const dy = touch.clientY - lookLast.current.y;
    lookLast.current = { x: touch.clientX, y: touch.clientY };
    onLook(dx, dy);
  };

  const handleLookEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (lookTouchId.current === null) return;
    const ended = Array.from(e.changedTouches).find((t) => t.identifier === lookTouchId.current);
    if (!ended) return;
    lookTouchId.current = null;
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none lg:hidden select-none">
      {/* Right-half invisible touch-aim surface */}
      <div
        className="fixed inset-y-20 right-0 left-[40%] pointer-events-auto touch-none"
        onTouchStart={handleLookStart}
        onTouchMove={handleLookMove}
        onTouchEnd={handleLookEnd}
        onTouchCancel={handleLookEnd}
        aria-hidden="true"
      />

      {/* Left Virtual Analog Joystick */}
      <div
        data-testid="mobile-joystick"
        onTouchStart={handleJoyStart}
        onTouchMove={handleJoyMove}
        onTouchEnd={handleJoyEnd}
        onTouchCancel={handleJoyEnd}
        className="fixed bottom-6 left-5 w-28 h-28 rounded-full border-2 border-white/25 bg-[#0b1016]/55 flex items-center justify-center pointer-events-auto touch-none"
        style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
        aria-label="Hərəkət coystiki"
      >
        <div
          className={`w-12 h-12 rounded-full border transition-colors ${
            knob.active
              ? 'bg-[#d99b43]/80 border-[#fde68a]'
              : 'bg-white/25 border-white/45'
          }`}
          style={{
            transform: `translate(${knob.x}px, ${knob.y}px)`,
          }}
        />
      </div>

      {/* Right Thumb Tactical Action Arc */}
      <div
        className="fixed bottom-6 right-5 flex flex-col items-end gap-2.5 pointer-events-auto"
        style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        {/* Contextual Breach / Rescue / Drone Strike button */}
        {hud.interactPrompt && (
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onInteract();
            }}
            aria-label="Əməliyyat"
            className="min-h-[44px] px-4 bg-[#d99b43] text-[#0c1015] font-display text-sm font-bold tracking-wider uppercase border border-[#fde68a] cursor-pointer active:scale-95"
          >
            {hud.droneActive ? 'Zərbə' : 'F · İcra Et'}
          </button>
        )}

        {/* Secondary row: Crouch, Reload, ADS */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCrouch();
            }}
            aria-label="Əyil"
            className={`w-12 h-12 rounded-full border text-[11px] font-bold flex items-center justify-center cursor-pointer active:scale-95 ${
              hud.crouching
                ? 'bg-[#d99b43] text-[#0c1015] border-[#fde68a]'
                : 'bg-[#0b1016]/78 text-[#e2e8f0] border-white/25'
            }`}
          >
            ƏYİL
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onReload();
            }}
            aria-label="Doldur"
            className="w-12 h-12 rounded-full bg-[#0b1016]/78 border border-white/25 text-[11px] font-bold text-[#e2e8f0] flex items-center justify-center cursor-pointer active:scale-95"
          >
            R
          </button>

          {!hud.droneActive && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleAds();
              }}
              aria-label="Nişan al"
              className={`w-12 h-12 rounded-full border text-[10px] font-bold flex items-center justify-center cursor-pointer active:scale-95 ${
                hud.ads
                  ? 'bg-[#38bdf8] text-[#0c1015] border-[#bae6fd]'
                  : 'bg-[#0b1016]/78 text-[#e2e8f0] border-white/25'
              }`}
            >
              NİŞAN
            </button>
          )}
        </div>

        {/* Primary Big Fire Button */}
        <button
          type="button"
          data-testid="mobile-fire-btn"
          aria-label="Atəş"
          onTouchStart={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onFireChange(true);
          }}
          onTouchEnd={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onFireChange(false);
          }}
          onTouchCancel={() => onFireChange(false)}
          onMouseDown={() => onFireChange(true)}
          onMouseUp={() => onFireChange(false)}
          onMouseLeave={() => onFireChange(false)}
          className="w-[78px] h-[78px] rounded-full bg-[#d99b43]/92 active:bg-[#ef4444] border-2 border-[#fde68a] text-[#0c1015] font-display text-lg font-bold tracking-[0.06em] uppercase flex items-center justify-center cursor-pointer touch-none shadow-lg"
        >
          {hud.droneActive ? 'ZƏRBƏ' : 'ATƏŞ'}
        </button>
      </div>
    </div>
  );
}
