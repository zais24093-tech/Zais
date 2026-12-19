import { useState } from 'react';
import { ATTACHMENTS, WEAPONS } from '../game/data';
import { computeWeaponStats, getWeaponById } from '../game/rules';
import { AttachmentCategory, WeaponLoadout, WeaponOrigin, WeaponSlot } from '../game/types';

interface GunsmithModalProps {
  loadout: WeaponLoadout;
  preferredNvg: 'green' | 'white';
  onChangeLoadout: (next: WeaponLoadout) => void;
  onChangeNvg: (pref: 'green' | 'white') => void;
  onClose: () => void;
}

const SLOT_LABELS: Record<WeaponSlot, string> = {
  primary: '1. Əsas Silah',
  sniper: '2. Snayper',
  secondary: '3. Tapança',
};

const ATT_LABELS: Record<AttachmentCategory, string> = {
  muzzle: 'Ağızlıq (Səsboğucu)',
  optic: 'Nişangah (Optika)',
  grip: 'Tutacaq / Lazer',
  magazine: 'Maqazin',
};

function StatRow({ label, value, max = 100, suffix = '' }: { label: string; value: number; max?: number; suffix?: string }) {
  const pct = Math.min(100, Math.max(4, Math.round((value / max) * 100)));
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[#94a3b8]">{label}</span>
        <span className="font-mono-num font-semibold text-white">
          {value}
          {suffix}
        </span>
      </div>
      <div className="h-1.5 w-full bg-white/10">
        <div
          className="h-full bg-[#d99b43] transition-all duration-150"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function GunsmithModal({
  loadout,
  preferredNvg,
  onChangeLoadout,
  onChangeNvg,
  onClose,
}: GunsmithModalProps) {
  const [slotTab, setSlotTab] = useState<WeaponSlot>('primary');
  const [originFilter, setOriginFilter] = useState<'ALL' | WeaponOrigin>('ALL');

  const equippedId =
    slotTab === 'primary'
      ? loadout.primaryId
      : slotTab === 'sniper'
        ? loadout.sniperId
        : loadout.secondaryId;
  const activeWeapon = getWeaponById(equippedId);
  const stats = computeWeaponStats(activeWeapon, loadout.attachments);

  const visibleWeapons = WEAPONS.filter(
    (w) => w.slot === slotTab && (originFilter === 'ALL' || w.origin === originFilter)
  );

  const equipWeapon = (id: string) => {
    const next: WeaponLoadout = {
      ...loadout,
      attachments: { ...loadout.attachments },
    };
    if (slotTab === 'primary') next.primaryId = id;
    else if (slotTab === 'sniper') next.sniperId = id;
    else next.secondaryId = id;
    onChangeLoadout(next);
  };

  const setAttachment = (cat: AttachmentCategory, id: string) => {
    onChangeLoadout({
      ...loadout,
      attachments: {
        ...loadout.attachments,
        [cat]: id,
      },
    });
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-2 sm:p-6 bg-[#070a0e]/85"
      role="dialog"
      aria-modal="true"
      aria-label="Cəbbəxana və Gunsmith"
    >
      <div className="w-full max-w-5xl max-h-[92vh] sm:max-h-[88vh] bg-[#10151c] border border-white/15 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b border-white/10">
          <div className="min-w-0 pr-2">
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-[0.06em] text-white uppercase truncate">
              Cəbbəxana — Gunsmith
            </h2>
            <p className="text-[11px] sm:text-xs text-[#94a3b8] mt-0.5 truncate">
              Azərbaycan MSN və beynəlxalq arsenal
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Bağla"
            className="min-h-[40px] px-3.5 py-1.5 text-xs font-medium text-[#cbd5e1] hover:text-white border border-white/15 hover:border-white/35 cursor-pointer shrink-0"
          >
            Bağla
          </button>
        </div>

        {/* Slot Tabs & Origin filter */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-2.5 border-b border-white/10 bg-[#0d1117]">
          <div className="flex items-center gap-1 overflow-x-auto">
            {(['primary', 'sniper', 'secondary'] as WeaponSlot[]).map((slot) => (
              <button
                key={slot}
                type="button"
                onClick={() => setSlotTab(slot)}
                className={`min-h-[36px] px-3 sm:px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  slotTab === slot
                    ? 'bg-[#d99b43] text-[#0c1015]'
                    : 'bg-[#171e27] text-[#cbd5e1] hover:text-white'
                }`}
              >
                {SLOT_LABELS[slot]}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            {(['ALL', 'MSN', 'INT'] as const).map((orig) => (
              <button
                key={orig}
                type="button"
                onClick={() => setOriginFilter(orig)}
                className={`min-h-[32px] px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  originFilter === orig
                    ? 'bg-[#2a3442] text-white'
                    : 'bg-transparent text-[#8a97a6] hover:text-white'
                }`}
              >
                {orig === 'ALL' ? 'Hamısı' : orig === 'MSN' ? 'Azərbaycan MSN' : 'Beynəlxalq'}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 overflow-hidden">
          {/* Weapon List */}
          <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-white/10 divide-y divide-white/5 overflow-y-auto tactical-scroll max-h-[24vh] md:max-h-full">
            {visibleWeapons.map((w) => {
              const selected = w.id === activeWeapon.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => equipWeapon(w.id)}
                  className={`w-full text-left px-4 sm:px-5 py-2.5 sm:py-4 transition-colors cursor-pointer ${
                    selected ? 'bg-[#1c2430] text-white' : 'hover:bg-[#161d27] text-[#cbd5e1]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-lg sm:text-xl font-bold tracking-[0.04em] truncate">{w.name}</span>
                    <span className="font-mono-num text-[11px] text-[#d99b43] shrink-0">{w.originLabel}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[#8a97a6] mt-0.5 sm:mt-1">
                    <span className="font-mono-num">{w.caliber}</span>
                    <span aria-hidden="true">·</span>
                    <span>Zərər {w.damage}</span>
                  </div>
                </button>
              );
            })}

            {/* PVS-31 Phosphor Selector */}
            <div className="px-5 py-4 bg-[#0d1117]">
              <div className="text-xs font-semibold text-[#cbd5e1] mb-2">
                PVS-31 Gecəgörmə Fosforu
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onChangeNvg('green')}
                  className={`flex-1 py-2 text-xs font-semibold cursor-pointer border ${
                    preferredNvg === 'green'
                      ? 'bg-[#173d24] border-[#4ade80] text-[#bbf7d0]'
                      : 'bg-[#141920] border-white/10 text-[#94a3b8]'
                  }`}
                >
                  Yaşıl Fosfor
                </button>
                <button
                  type="button"
                  onClick={() => onChangeNvg('white')}
                  className={`flex-1 py-2 text-xs font-semibold cursor-pointer border ${
                    preferredNvg === 'white'
                      ? 'bg-[#183344] border-[#7dd3fc] text-[#e0f2fe]'
                      : 'bg-[#141920] border-white/10 text-[#94a3b8]'
                  }`}
                >
                  Ağ Fosfor
                </button>
              </div>
            </div>
          </div>

          {/* Right Panel: Weapon stats & attachments */}
          <div className="md:col-span-8 p-3.5 sm:p-5 overflow-y-auto tactical-scroll flex flex-col gap-3 sm:gap-4 min-h-0">
            <div>
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-[0.04em]">
                  {activeWeapon.name}
                </h3>
                <span className="font-mono-num text-xs text-[#d99b43]">
                  {activeWeapon.caliber} · {stats.suppressed ? 'Səsboğucu aktiv' : 'Standart səs'}
                </span>
              </div>
              <p className="text-xs text-[#9fb0c0] mt-0.5">{activeWeapon.description}</p>
            </div>

            {/* Stat Bars */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-2.5 border-t border-b border-white/10 py-3">
              <StatRow label="Zərər Gücü" value={stats.damage} max={160} />
              <StatRow label="Dəqiqlik" value={stats.accuracy} max={100} suffix="%" />
              <StatRow label="Təpmə Nəzarəti" value={100 - stats.recoil} max={100} suffix="%" />
              <StatRow label="Çeviklik" value={stats.mobility} max={100} suffix="%" />
              <StatRow label="Maqazin Tutumu" value={stats.magSize} max={45} suffix=" ptr" />
              <StatRow label="Səs Radiusu" value={stats.noiseRadius} max={60} suffix=" m" />
            </div>

            {/* Attachments */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {(['muzzle', 'optic', 'grip', 'magazine'] as AttachmentCategory[]).map((cat) => {
                const items = ATTACHMENTS.filter((a) => a.category === cat);
                return (
                  <div key={cat} className="flex flex-col gap-1.5">
                    <div className="text-[11px] font-semibold text-[#cbd5e1] uppercase tracking-wide">
                      {ATT_LABELS[cat]}
                    </div>
                    <div className="flex flex-col gap-1">
                      {items.map((att) => {
                        const eq = loadout.attachments[cat] === att.id;
                        return (
                          <button
                            key={att.id}
                            type="button"
                            onClick={() => setAttachment(cat, att.id)}
                            className={`w-full text-left px-3 py-1.5 border text-xs transition-colors cursor-pointer ${
                              eq
                                ? 'bg-[#1c2430] border-[#d99b43] text-white'
                                : 'bg-[#131922] border-white/10 text-[#9fb0c0] hover:text-white'
                            }`}
                          >
                            <div className="font-semibold leading-tight">{att.name}</div>
                            <div className="text-[10px] text-[#8391a1] leading-tight mt-0.5">{att.description}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
