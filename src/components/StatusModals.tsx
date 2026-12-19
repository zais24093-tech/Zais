import { GameOutcome, RunStats } from '../game/types';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function PauseModal({ onResume, onRestart, onTitle }: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#070a0e]/78 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Fasilə"
    >
      <div className="w-full max-w-sm bg-[#10151c] border border-white/15 p-7 flex flex-col gap-5">
        <div className="text-center">
          <h2 className="font-display text-3xl font-bold tracking-[0.08em] text-white uppercase">
            Əməliyyat Dayandırıldı
          </h2>
          <p className="text-xs text-[#94a3b8] mt-1">Davam etmək üçün Esc və ya P düyməsini basın</p>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 bg-[#d99b43] hover:bg-[#e5aa54] text-[#0c1015] font-display text-lg font-bold tracking-[0.08em] uppercase cursor-pointer"
          >
            Davam Et
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 bg-[#18202c] hover:bg-[#222d3d] border border-white/12 text-white font-display text-base font-semibold tracking-[0.07em] uppercase cursor-pointer"
          >
            Yenidən Başla
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-2.5 bg-transparent hover:bg-white/5 border border-white/12 text-[#cbd5e1] font-display text-base font-semibold tracking-[0.07em] uppercase cursor-pointer"
          >
            Baş Menyu
          </button>
        </div>
      </div>
    </div>
  );
}

interface ResultModalProps {
  outcome: GameOutcome;
  stats: RunStats;
  onRetry: () => void;
  onNextTheater: () => void;
  onTitle: () => void;
}

export function ResultModal({
  outcome,
  stats,
  onRetry,
  onNextTheater,
  onTitle,
}: ResultModalProps) {
  const victory = outcome === 'victory';
  const accuracy =
    stats.shotsFired > 0 ? Math.round((stats.shotsHit / stats.shotsFired) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#070a0e]/82 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={victory ? 'Əməliyyat Uğurlu' : 'Əməliyyat Uğursuz'}
    >
      <div className="w-full max-w-lg bg-[#10151c] border border-white/15 p-7 flex flex-col gap-6">
        <div className="text-center border-b border-white/10 pb-4">
          <div className="text-xs font-semibold text-[#d99b43] tracking-[0.16em] uppercase">
            {stats.theaterName} · {stats.missionTitle}
          </div>
          <h2
            className={`font-display text-4xl font-bold tracking-[0.06em] uppercase mt-1 ${
              victory ? 'text-[#34d399]' : 'text-[#ef4444]'
            }`}
          >
            {victory ? 'Əməliyyat Uğurlu' : 'Əməliyyat Dayandırıldı'}
          </h2>
        </div>

        <div className="grid grid-cols-3 gap-4 text-center">
          <div className="bg-[#151c26] p-3 border border-white/8">
            <div className="text-[11px] text-[#94a3b8]">Xal / Rekord</div>
            <div className="font-mono-num text-xl font-bold text-white mt-0.5">{stats.score}</div>
            <div className="font-mono-num text-[11px] text-[#d99b43]">En yüksək {stats.bestScore}</div>
          </div>
          <div className="bg-[#151c26] p-3 border border-white/8">
            <div className="text-[11px] text-[#94a3b8]">Zərərsizləşdirmə</div>
            <div className="font-mono-num text-xl font-bold text-white mt-0.5">{stats.kills}</div>
            <div className="font-mono-num text-[11px] text-[#94a3b8]">Başdan {stats.headshots}</div>
          </div>
          <div className="bg-[#151c26] p-3 border border-white/8">
            <div className="text-[11px] text-[#94a3b8]">Girov / Dəqiqlik</div>
            <div className="font-mono-num text-xl font-bold text-white mt-0.5">
              {stats.hostagesRescued}/{stats.hostagesTotal}
            </div>
            <div className="font-mono-num text-[11px] text-[#94a3b8]">Dəqiqlik {accuracy}%</div>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-[#94a3b8] px-1">
          <span>Vaxt: <span className="font-mono-num text-white">{stats.clearTimeSec} san</span></span>
          <span>Kamera: <span className="font-mono-num text-white">{stats.camerasDisabled}/{stats.camerasTotal}</span></span>
          <span>Zərər: <span className="font-mono-num text-white">{stats.damageTaken}</span></span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <button
            type="button"
            data-start="true"
            onClick={victory ? onNextTheater : onRetry}
            className="flex-1 py-3 bg-[#d99b43] hover:bg-[#e5aa54] text-[#0c1015] font-display text-lg font-bold tracking-[0.08em] uppercase cursor-pointer"
          >
            {victory ? 'Növbəti Bölgə' : 'Yenidən Cəhd Et'}
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="px-6 py-3 bg-[#18202c] hover:bg-[#222d3d] border border-white/12 text-white font-display text-base font-semibold tracking-[0.07em] uppercase cursor-pointer"
          >
            Baş Menyu
          </button>
        </div>
      </div>
    </div>
  );
}
