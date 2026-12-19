import { THEATERS, SHUSHA_KEYART } from '../game/data';
import { TheaterSpec } from '../game/types';

interface TheaterModalProps {
  selectedId: string;
  completedIds: string[];
  onSelect: (theaterId: string) => void;
  onDeploy: (theaterId: string) => void;
  onClose: () => void;
}

export function TheaterModal({
  selectedId,
  completedIds,
  onSelect,
  onDeploy,
  onClose,
}: TheaterModalProps) {
  const active: TheaterSpec =
    THEATERS.find((t) => t.id === selectedId) ?? THEATERS[0];

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-2 sm:p-6 bg-[#070a0e]/85"
      role="dialog"
      aria-modal="true"
      aria-label="Əməliyyat Teatrı"
    >
      <div className="w-full max-w-5xl max-h-[92vh] sm:max-h-[88vh] bg-[#10151c] border border-white/15 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b border-white/10">
          <div className="min-w-0 pr-2">
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-[0.06em] text-white uppercase truncate">
              Əməliyyat Teatrı
            </h2>
            <p className="text-[11px] sm:text-xs text-[#94a3b8] mt-0.5 truncate">
              9 iqtisadi və coğrafi bölgə · Real hava şəraiti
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

        {/* Body */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 overflow-hidden">
          {/* Region List */}
          <div className="md:col-span-5 overflow-y-auto tactical-scroll border-b md:border-b-0 md:border-r border-white/10 divide-y divide-white/5 max-h-[26vh] md:max-h-full">
            {THEATERS.map((theater) => {
              const isSelected = theater.id === active.id;
              const isDone = completedIds.includes(theater.id);
              return (
                <button
                  key={theater.id}
                  type="button"
                  onClick={() => onSelect(theater.id)}
                  className={`w-full text-left px-4 sm:px-5 py-2.5 sm:py-3 transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'bg-[#1c2430] text-white'
                      : 'bg-transparent text-[#cbd5e1] hover:bg-[#161d27]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold truncate">
                      <span className="font-mono-num text-xs text-[#d99b43]">
                        {String(theater.index).padStart(2, '0')}.
                      </span>
                      <span className="truncate">{theater.regionName}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-[#8a97a6] mt-0.5 truncate">
                      <span>{theater.shortName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{theater.weatherLabel}</span>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono-num text-[#94a3b8] shrink-0">
                    {isDone ? 'TAMAM' : theater.unit}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Region Briefing */}
          <div className="md:col-span-7 flex flex-col min-h-0 overflow-hidden">
            <div className="flex-1 overflow-y-auto tactical-scroll">
              {/* Visual banner using keyart with theater color tint scrim */}
              <div className="relative h-28 sm:h-48 w-full overflow-hidden bg-[#17202b]">
                <img
                  src={active.keyArt || SHUSHA_KEYART}
                  alt={active.shortName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-[50%_20%] opacity-85"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background: `linear-gradient(180deg, rgba(16,21,28,0.2) 0%, rgba(16,21,28,0.92) 100%)`,
                  }}
                />
                <div className="absolute bottom-2.5 left-4 right-4 sm:bottom-4 sm:left-6 sm:right-6">
                  <div className="text-[11px] sm:text-xs font-medium text-[#d99b43] flex items-center gap-2">
                    <span>{active.unit}</span>
                    <span aria-hidden="true">·</span>
                    <span>{active.missionType}</span>
                  </div>
                  <h3 className="font-display text-xl sm:text-3xl font-bold text-white tracking-[0.04em] mt-0.5 leading-tight">
                    {active.missionTitle}
                  </h3>
                </div>
              </div>

              <div className="p-3.5 sm:p-6 flex flex-col gap-3 sm:gap-4">
                <p className="text-xs sm:text-sm leading-relaxed text-[#c9d3dd]">{active.briefing}</p>

                <div className="text-xs text-[#94a3b8] border-t border-white/10 pt-3">
                  Məkanlar: <span className="text-[#dce2e8]">{active.locations}</span>
                </div>

                {/* Tabular Mission Specs */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 border-t border-white/10 pt-3">
                  <div>
                    <div className="text-[11px] text-[#8a97a6]">Hava</div>
                    <div className="text-xs sm:text-sm font-semibold text-white mt-0.5">{active.weatherLabel}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#8a97a6]">Külək</div>
                    <div className="font-mono-num text-xs sm:text-sm font-semibold text-white mt-0.5">
                      {active.windSpeedMps.toFixed(1)} m/s
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#8a97a6]">Düşmən / Girov</div>
                    <div className="font-mono-num text-xs sm:text-sm font-semibold text-white mt-0.5">
                      {active.enemyCount} / {active.hostageCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#8a97a6]">Təhlükə</div>
                    <div className="font-mono-num text-xs sm:text-sm font-semibold text-[#d99b43] mt-0.5">
                      Səviyyə {active.threatLevel}/5
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="shrink-0 px-4 sm:px-6 py-3 sm:py-4 border-t border-white/10 flex items-center justify-end gap-2.5 bg-[#0d1117]">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 sm:px-5 py-2 text-sm font-medium text-[#cbd5e1] hover:text-white border border-white/15 cursor-pointer"
              >
                Geri
              </button>
              <button
                type="button"
                onClick={() => onDeploy(active.id)}
                className="min-h-[44px] flex-1 sm:flex-none px-5 sm:px-7 py-2 bg-[#d99b43] hover:bg-[#e5aa54] text-[#0c1015] font-display text-lg font-bold tracking-[0.08em] uppercase cursor-pointer"
              >
                Bu Bölgəyə Göndər
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
