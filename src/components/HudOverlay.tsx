import { getCardinalAz } from '../game/rules';
import { HudSnapshot, WeaponSlot } from '../game/types';
import {
  DroneIcon,
  MedIcon,
  NvgIcon,
  PauseIcon,
  RestartIcon,
  SoundIcon,
  SquadIcon,
} from './Icons';

interface HudOverlayProps {
  hud: HudSnapshot;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onToggleNvg: () => void;
  onToggleDrone: () => void;
  onTriggerTourniquet: () => void;
  onCycleSquad: () => void;
  onSwitchSlot: (slot: WeaponSlot) => void;
  onRequestPointerLock: () => void;
}

export function HudOverlay({
  hud,
  onToggleMute,
  onTogglePause,
  onRestart,
  onToggleNvg,
  onToggleDrone,
  onTriggerTourniquet,
  onCycleSquad,
  onSwitchSlot,
  onRequestPointerLock,
}: HudOverlayProps) {
  const cardinal = getCardinalAz(hud.headingDeg);
  const spread = Math.round(hud.crosshairSpread);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
      {/* PVS-31 Night Vision Phosphor Vignette */}
      {hud.nvg !== 'off' && !hud.droneActive && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              hud.nvg === 'green'
                ? 'radial-gradient(circle at center, rgba(50,255,115,0.08) 42%, rgba(4,24,10,0.88) 88%)'
                : 'radial-gradient(circle at center, rgba(160,225,255,0.08) 42%, rgba(7,18,28,0.88) 88%)',
          }}
        />
      )}

      {/* Damage red edge flash */}
      {hud.damageFlash > 0.02 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 110px rgba(220, 38, 38, ${Math.min(0.85, hud.damageFlash)})`,
          }}
        />
      )}

      {/* ADS Scope Vignette for ACOG / Thermal Optics */}
      {hud.ads && (hud.opticType === 'acog' || hud.opticType === 'thermal') && !hud.droneActive && (
        <div
          className="fixed inset-0 pointer-events-none flex items-center justify-center"
          style={{
            background:
              hud.opticType === 'thermal'
                ? 'radial-gradient(circle at center, rgba(255,170,60,0.12) 26%, rgba(8,10,14,0.94) 50%)'
                : 'radial-gradient(circle at center, transparent 28%, rgba(5,7,10,0.94) 52%)',
          }}
        >
          <svg viewBox="0 0 200 200" className="w-[46vh] h-[46vh] max-w-[82vw] max-h-[82vw] opacity-85">
            <circle cx="100" cy="100" r="88" fill="none" stroke={hud.opticType === 'thermal' ? '#f59e0b' : '#cbd5e1'} strokeWidth="1" />
            <line x1="12" y1="100" x2="86" y2="100" stroke="#e2e8f0" strokeWidth="1" />
            <line x1="114" y1="100" x2="188" y2="100" stroke="#e2e8f0" strokeWidth="1" />
            <line x1="100" y1="12" x2="100" y2="86" stroke="#e2e8f0" strokeWidth="1" />
            <line x1="100" y1="114" x2="100" y2="188" stroke="#e2e8f0" strokeWidth="1" />
            <circle cx="100" cy="100" r="2" fill="#ef4444" />
          </svg>
        </div>
      )}

      {/* Bayraktar TB2 Drone Recon Overlay */}
      {hud.droneActive && (
        <div className="fixed inset-0 pointer-events-none border-[10px] sm:border-[18px] border-[#0a0f14]/70">
          <div className="absolute top-3 sm:top-6 left-1/2 -translate-x-1/2 bg-[#0c1218]/90 px-3 sm:px-4 py-1.5 border border-[#d99b43]/60 text-[10px] sm:text-xs font-mono-num text-[#f3f4f6] tracking-wider flex items-center gap-2 sm:gap-3 whitespace-nowrap">
            <span className="text-[#d99b43] font-bold">TB2</span>
            <span>BAT {hud.droneBattery}%</span>
            <span>İŞ {hud.droneTaggedCount}</span>
            <span>
              {hud.droneStrikeCooldown > 0
                ? `${hud.droneStrikeCooldown.toFixed(1)}s`
                : 'HAZIR'}
            </span>
          </div>
          {/* Aerial Targeting Brackets */}
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            <svg viewBox="0 0 120 120" className="w-28 h-28 sm:w-36 sm:h-36 opacity-80">
              <path d="M10 35V10h25M85 10h25v25M110 85v25H85M35 110H10V85" fill="none" stroke="#d99b43" strokeWidth="2" />
              <line x1="50" y1="60" x2="70" y2="60" stroke="#ef4444" strokeWidth="1.5" />
              <line x1="60" y1="50" x2="60" y2="70" stroke="#ef4444" strokeWidth="1.5" />
              <circle cx="60" cy="60" r="26" fill="none" stroke="#d99b43" strokeWidth="1" strokeDasharray="4 4" />
            </svg>
          </div>
        </div>
      )}

      {/* Top-Center Compass Strip (desktop & wide screens) */}
      {!hud.droneActive && (
        <div className="hidden sm:flex fixed top-4 left-1/2 -translate-x-1/2 items-center gap-3 bg-[#0c1015]/78 px-4 py-1 border border-white/10 font-mono-num text-xs text-[#e2e8f0]">
          <span className="text-[#94a3b8]">KÜLƏK {hud.windSpeedMps.toFixed(1)}m/s</span>
          <span className="text-white font-bold text-sm">{String(hud.headingDeg).padStart(3, '0')}°</span>
          <span className="text-[#d99b43] font-semibold">{cardinal}</span>
        </div>
      )}

      {/* Radio Toast (left-aligned below radar on phones, centered under compass on desktop) */}
      {!hud.droneActive && hud.radioMessage && (
        <div
          className="fixed top-[92px] left-3 max-w-[236px] sm:top-[58px] sm:left-1/2 sm:-translate-x-1/2 sm:max-w-md px-2.5 sm:px-3 py-1 bg-[#0c1015]/90 border border-[#d99b43]/50 text-[11px] sm:text-xs text-[#f1f5f9] text-left sm:text-center leading-snug"
          style={{ marginTop: 'env(safe-area-inset-top, 0px)' }}
        >
          {hud.radioMessage}
        </div>
      )}

      {/* Top-Left Corner Cluster: Radar + Objectives (+ mobile compact vitality bar) */}
      <div
        className="fixed top-3 sm:top-4 left-3 sm:left-4 flex items-start gap-2 sm:gap-3"
        style={{ marginTop: 'env(safe-area-inset-top, 0px)' }}
      >
        {/* Live World-Projected Minimap Radar */}
        <div className="w-[68px] h-[68px] sm:w-28 sm:h-28 bg-[#0b1016]/88 border border-white/20 relative overflow-hidden shrink-0">
          <svg viewBox="-1 -1 2 2" className="w-full h-full">
            <circle cx="0" cy="0" r="0.88" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="0.02" />
            <circle cx="0" cy="0" r="0.46" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="0.02" />
            <line x1="-1" y1="0" x2="1" y2="0" stroke="rgba(255,255,255,0.08)" strokeWidth="0.015" />
            <line x1="0" y1="-1" x2="0" y2="1" stroke="rgba(255,255,255,0.08)" strokeWidth="0.015" />

            {hud.radarBlips.map((b, i) => {
              const fill =
                b.type === 'enemy'
                  ? '#ef4444'
                  : b.type === 'squad'
                    ? '#38bdf8'
                    : b.type === 'hostage'
                      ? '#34d399'
                      : b.type === 'door'
                        ? '#d99b43'
                        : b.type === 'camera'
                          ? '#facc15'
                          : '#94a3b8';
              const r = b.type === 'vehicle' ? 0.09 : b.type === 'enemy' ? 0.075 : 0.06;
              return <circle key={i} cx={b.x} cy={b.z} r={r} fill={fill} />;
            })}

            {/* Player direction chevron */}
            <polygon points="0,-0.09 0.06,0.06 0,0.02 -0.06,0.06" fill="#ffffff" />
          </svg>
        </div>

        {/* Compact Objectives Readout */}
        <div className="bg-[#0b1016]/82 border border-white/12 px-2.5 sm:px-3 py-1.5 sm:py-2 flex flex-col gap-0.5 sm:gap-1 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-xs sm:text-sm font-bold tracking-[0.06em] text-white leading-none truncate max-w-[115px] sm:max-w-none">
              {hud.theaterShortName}
            </span>
            <span className="sm:hidden font-mono-num text-[10px] text-[#d99b43]">
              {String(hud.headingDeg).padStart(3, '0')}°
            </span>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 font-mono-num text-[10px] sm:text-[11px] text-[#cbd5e1]">
            <span className="text-[#ef4444]">DÜŞ</span>
            <span className="font-bold text-white">{hud.enemiesRemaining}</span>
            <span aria-hidden="true" className="text-white/25">|</span>
            <span className="text-[#34d399]">GİR</span>
            <span className="font-bold text-white">
              {hud.hostagesRescued}/{hud.hostagesTotal}
            </span>
          </div>
          {/* Mobile inline health bar so bottom-left stays free for joystick */}
          <div className="sm:hidden flex flex-col gap-1 pt-0.5 min-w-[112px]">
            <div className="relative h-1.5 w-full bg-white/15 overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-[#ef4444]/65"
                style={{ width: `${hud.ghostHealth}%` }}
              />
              <div
                className="absolute inset-y-0 left-0"
                style={{
                  width: `${hud.health}%`,
                  backgroundColor: hud.health <= 30 ? '#ef4444' : '#e2e8f0',
                }}
              />
            </div>
            <div className="flex items-center justify-between font-mono-num text-[10px] text-[#cbd5e1]">
              <span className={hud.health <= 30 ? 'text-[#ef4444] font-bold' : 'text-white font-bold'}>
                HP {hud.health}
              </span>
              <span className="text-[#38bdf8]">Z {hud.armor}</span>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-2 font-mono-num text-[11px] text-[#94a3b8]">
            <span>KAM {hud.camerasDisabled}/{hud.camerasTotal}</span>
            <span aria-hidden="true">·</span>
            <span>XAL {hud.score}</span>
          </div>
        </div>
      </div>

      {/* Top-Right Utility Controls + Mobile quick gear stack */}
      <div
        className="fixed top-3 sm:top-4 right-3 sm:right-4 flex flex-col items-end gap-2 pointer-events-auto"
        style={{ marginTop: 'env(safe-area-inset-top, 0px)' }}
      >
        <div className="flex items-center gap-1.5">
          {!hud.pointerLocked && !hud.droneActive && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onRequestPointerLock();
              }}
              className="hidden lg:inline-flex items-center h-9 px-3 bg-[#0c1015]/85 border border-white/15 hover:border-[#d99b43] text-[11px] text-[#dce2e8] cursor-pointer whitespace-nowrap"
            >
              Nişangah Kilidi
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            aria-label={hud.muted ? 'Səsi aç' : 'Səsi bağla'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="w-10 h-10 sm:w-9 sm:h-9 bg-[#0c1015]/85 border border-white/15 hover:border-[#d99b43] text-[#e2e8f0] flex items-center justify-center cursor-pointer"
          >
            <SoundIcon muted={hud.muted} />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Yenidən başla"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="w-10 h-10 sm:w-9 sm:h-9 bg-[#0c1015]/85 border border-white/15 hover:border-[#d99b43] text-[#e2e8f0] flex items-center justify-center cursor-pointer"
          >
            <RestartIcon />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Fasilə"
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePause();
            }}
            className="w-10 h-10 sm:w-9 sm:h-9 bg-[#0c1015]/85 border border-white/15 hover:border-[#d99b43] text-[#e2e8f0] flex items-center justify-center cursor-pointer"
          >
            <PauseIcon />
          </button>
        </div>

        {/* Mobile Quick Gear Row (NVG, TB2, Jgut, Squad) tucked safely under top-right */}
        <div className="flex flex-col items-end gap-1.5 lg:hidden">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Gecəgörmə"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleNvg();
            }}
            className={`min-h-[38px] px-2.5 border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer ${
              hud.nvg !== 'off'
                ? 'bg-[#143522] border-[#4ade80] text-[#bbf7d0]'
                : 'bg-[#0b1016]/84 border-white/14 text-[#dce2e8]'
            }`}
          >
            <NvgIcon />
            <span>NVG</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Bayraktar TB2 dron"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleDrone();
            }}
            className={`min-h-[38px] px-2.5 border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer ${
              hud.droneActive
                ? 'bg-[#3b2d14] border-[#d99b43] text-[#fde68a]'
                : 'bg-[#0b1016]/84 border-white/14 text-[#dce2e8]'
            }`}
          >
            <DroneIcon />
            <span>TB2</span>
            <span className="font-mono-num text-[#d99b43]">{hud.droneBattery}%</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Turniket istifadə et"
            onClick={(e) => {
              e.currentTarget.blur();
              onTriggerTourniquet();
            }}
            className={`min-h-[38px] px-2.5 border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer ${
              hud.bleeding
                ? 'bg-[#7f1d1d]/90 border-[#ef4444] text-white'
                : 'bg-[#0b1016]/84 border-white/14 text-[#dce2e8]'
            }`}
          >
            <MedIcon />
            <span className="font-mono-num text-[#d99b43]">{hud.tourniquets}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Dəstə əmri"
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleSquad();
            }}
            className="min-h-[38px] px-2.5 bg-[#0b1016]/84 border border-white/14 text-[#dce2e8] text-[11px] font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <SquadIcon />
            <span>{hud.squadOrder}</span>
          </button>
        </div>
      </div>

      {/* Center Dynamic Crosshair + Hitmarker */}
      {!hud.droneActive && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <div className="relative w-12 h-12 flex items-center justify-center">
            <div className="w-1 h-1 rounded-full bg-white shadow" />
            <div className="absolute w-3 h-[2px] bg-white/85" style={{ transform: `translateX(-${spread}px)` }} />
            <div className="absolute w-3 h-[2px] bg-white/85" style={{ transform: `translateX(${spread}px)` }} />
            <div className="absolute w-[2px] h-3 bg-white/85" style={{ transform: `translateY(-${spread}px)` }} />
            <div className="absolute w-[2px] h-3 bg-white/85" style={{ transform: `translateY(${spread}px)` }} />

            {hud.hitMarker !== 'none' && (
              <svg
                viewBox="0 0 28 28"
                className="absolute w-7 h-7"
                stroke={hud.hitMarker === 'headshot' ? '#ef4444' : hud.hitMarker === 'kill' ? '#f59e0b' : '#ffffff'}
                strokeWidth="2.2"
              >
                <line x1="4" y1="4" x2="10" y2="10" />
                <line x1="24" y1="4" x2="18" y2="10" />
                <line x1="4" y1="24" x2="10" y2="18" />
                <line x1="24" y1="24" x2="18" y2="18" />
              </svg>
            )}
          </div>
        </div>
      )}

      {/* Desktop Interact Prompt */}
      {hud.interactPrompt && (
        <div className="hidden lg:block fixed left-1/2 bottom-28 -translate-x-1/2 bg-[#0c1015]/92 border border-[#d99b43] px-4 py-1.5 text-xs font-semibold text-white tracking-wide">
          {hud.interactPrompt}
        </div>
      )}

      {/* Mobile Compact Bottom-Center Weapon & Ammo Bar (sits cleanly between joystick & fire button) */}
      <div
        className="lg:hidden fixed bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 pointer-events-auto"
        style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="flex items-center gap-1">
          {(['primary', 'sniper', 'secondary'] as WeaponSlot[]).map((slot, i) => (
            <button
              key={slot}
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onSwitchSlot(slot);
              }}
              className={`w-8 h-7 text-[11px] font-mono-num font-bold cursor-pointer border ${
                hud.activeSlot === slot
                  ? 'bg-[#d99b43] text-[#0c1015] border-[#d99b43]'
                  : 'bg-[#0b1016]/80 text-[#cbd5e1] border-white/20'
              }`}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <div className="bg-[#0b1016]/86 border border-white/15 px-3 py-1 flex items-baseline gap-1.5 leading-none">
          <span className="font-mono-num text-xl font-bold text-white">
            {hud.reloading ? '···' : hud.ammo}
          </span>
          <span className="font-mono-num text-[11px] text-[#94a3b8]">/{hud.reserveAmmo}</span>
        </div>
      </div>

      {/* Desktop Bottom-Left Cluster: Vitality + Delayed Ghost Bar + Armor + Tourniquet + Squad */}
      <div className="hidden lg:flex fixed bottom-4 left-4 flex-col gap-2 min-w-[235px]">
        <div className="bg-[#0b1016]/86 border border-white/14 px-3.5 py-2.5 flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between">
            <span className="text-[11px] text-[#94a3b8] tracking-wide">
              SAĞLAMLIQ {hud.bleeding ? '· QANAXMA' : ''}
            </span>
            <span className={`font-mono-num text-xl font-bold leading-none ${hud.health <= 30 ? 'text-[#ef4444]' : 'text-white'}`}>
              {hud.health}
            </span>
          </div>

          <div className="relative h-2 w-full bg-white/10 overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 bg-[#ef4444]/60"
              style={{ width: `${hud.ghostHealth}%` }}
            />
            <div
              className="absolute inset-y-0 left-0 transition-all duration-100"
              style={{
                width: `${hud.health}%`,
                backgroundColor: hud.health <= 30 ? '#ef4444' : '#e2e8f0',
              }}
            />
          </div>

          <div className="relative h-1 w-full bg-white/10 overflow-hidden">
            <div className="absolute inset-y-0 left-0 bg-[#38bdf8]" style={{ width: `${hud.armor}%` }} />
          </div>

          <div className="flex items-center justify-between pt-1 text-[11px] text-[#cbd5e1]">
            <span className="font-mono-num">ZİREH {hud.armor}</span>
            <span className="font-mono-num">
              {hud.crouching ? 'ƏYİLMİŞ' : hud.lean !== 0 ? 'BOYLANMA' : 'AYAQDA'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onTriggerTourniquet();
            }}
            className={`px-2.5 py-1.5 border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer ${
              hud.bleeding
                ? 'bg-[#7f1d1d]/90 border-[#ef4444] text-white'
                : 'bg-[#0b1016]/86 border-white/14 text-[#dce2e8] hover:border-[#d99b43]'
            }`}
          >
            <MedIcon />
            <span>[T] Jgut</span>
            <span className="font-mono-num text-[#d99b43]">{hud.tourniquets}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleSquad();
            }}
            className="px-2.5 py-1.5 bg-[#0b1016]/86 border border-white/14 hover:border-[#38bdf8] text-[#dce2e8] text-[11px] font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <SquadIcon />
            <span>[G] {hud.squadOrder}</span>
          </button>
        </div>
      </div>

      {/* Desktop Bottom-Right Cluster: Weapon, Hero Ammo Counter & Tactical Gadgets */}
      <div className="hidden lg:flex fixed bottom-4 right-4 flex-col items-end gap-2">
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleNvg();
            }}
            className={`px-2.5 py-1.5 border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer ${
              hud.nvg !== 'off'
                ? 'bg-[#143522] border-[#4ade80] text-[#bbf7d0]'
                : 'bg-[#0b1016]/86 border-white/14 text-[#dce2e8] hover:border-[#d99b43]'
            }`}
          >
            <NvgIcon />
            <span>[N] NVG</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleDrone();
            }}
            className={`px-2.5 py-1.5 border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer ${
              hud.droneActive
                ? 'bg-[#3b2d14] border-[#d99b43] text-[#fde68a]'
                : 'bg-[#0b1016]/86 border-white/14 text-[#dce2e8] hover:border-[#d99b43]'
            }`}
          >
            <DroneIcon />
            <span>[B] TB2</span>
            <span className="font-mono-num text-[#d99b43]">{hud.droneBattery}%</span>
          </button>
        </div>

        <div className="bg-[#0b1016]/86 border border-white/14 px-4 py-2.5 flex items-end gap-5">
          <div className="flex flex-col items-end gap-1">
            <div className="flex items-center gap-1.5 pointer-events-auto">
              {(['primary', 'sniper', 'secondary'] as WeaponSlot[]).map((slot, i) => (
                <button
                  key={slot}
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSwitchSlot(slot);
                  }}
                  className={`w-6 h-5 text-[10px] font-mono-num font-bold cursor-pointer border ${
                    hud.activeSlot === slot
                      ? 'bg-[#d99b43] text-[#0c1015] border-[#d99b43]'
                      : 'bg-transparent text-[#94a3b8] border-white/15 hover:text-white'
                  }`}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <div className="font-display text-base font-bold text-white tracking-wide leading-none">
              {hud.weaponName}
            </div>
            <div className="text-[11px] text-[#94a3b8] flex items-center gap-1.5">
              <span>{hud.fireMode}</span>
              <span aria-hidden="true">·</span>
              <span>{hud.suppressed ? 'Səsboğucu' : hud.weaponCaliber}</span>
            </div>
          </div>

          <div className="flex flex-col items-end leading-none">
            <span className="font-mono-num text-4xl font-bold text-white hud-text-shadow">
              {hud.reloading ? '···' : hud.ammo}
            </span>
            <span className="font-mono-num text-xs text-[#94a3b8] mt-1">
              / {hud.reserveAmmo}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
