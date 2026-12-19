import { CrestLogo } from './CrestLogo';
import { SoundIcon } from './Icons';
import { TheaterSpec } from '../game/types';

interface TitleScreenProps {
  activeTheater: TheaterSpec;
  bestScore: number;
  muted: boolean;
  onStart: () => void;
  onOpenTheaters: () => void;
  onOpenGunsmith: () => void;
  onToggleMute: () => void;
}

export function TitleScreen({
  activeTheater,
  bestScore,
  muted,
  onStart,
  onOpenTheaters,
  onOpenGunsmith,
  onToggleMute,
}: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-6 sm:p-10 lg:p-14">
      {/* Soft edge scrim: left-third on desktop, bottom-to-top + left on portrait phone */}
      <div
        className="fixed inset-0 pointer-events-none hidden sm:block"
        style={{
          background:
            'linear-gradient(90deg, rgba(8,11,16,0.88) 0%, rgba(8,11,16,0.62) 36%, rgba(8,11,16,0.12) 65%, rgba(8,11,16,0.08) 100%)',
        }}
      />
      <div
        className="fixed inset-0 pointer-events-none sm:hidden"
        style={{
          background:
            'linear-gradient(180deg, rgba(8,11,16,0.08) 0%, rgba(8,11,16,0.34) 36%, rgba(8,11,16,0.84) 72%, rgba(8,11,16,0.92) 100%)',
        }}
      />

      {/* Top right minimal audio toggle */}
      <div className="relative z-10 flex items-center justify-end pointer-events-auto">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={muted ? 'Səsi aç' : 'Səsi bağla'}
          className="w-11 h-11 sm:w-10 sm:h-10 flex items-center justify-center bg-[#12171f]/90 border border-white/15 text-[#dce2e8] hover:border-[#d99b43] hover:text-white transition-colors cursor-pointer"
        >
          <SoundIcon muted={muted} />
        </button>
      </div>

      {/* Left-third negative-space hero lockup (lower third on portrait phone) */}
      <div className="relative z-10 max-w-md flex flex-col items-start gap-5 sm:gap-7 pointer-events-auto mt-auto mb-6 sm:my-auto">
        <CrestLogo />

        <div className="flex flex-col gap-1 text-sm text-[#c6cfd8] hud-text-shadow">
          <div className="flex items-center gap-2 font-medium text-[#f0f3f6]">
            <span>{activeTheater.shortName}</span>
            <span aria-hidden="true" className="text-[#d99b43]">·</span>
            <span>{activeTheater.unit}</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#aeb9c4]">
            <span>{activeTheater.missionTitle}</span>
            <span aria-hidden="true">·</span>
            <span>{activeTheater.weatherLabel}</span>
            {bestScore > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num text-[#d99b43]">Rekord {bestScore}</span>
              </>
            )}
          </div>
        </div>

        {/* 3 Clean menu actions */}
        <div className="flex flex-col w-full max-w-xs gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="w-full min-h-[48px] py-3.5 px-6 bg-[#d99b43] hover:bg-[#e5aa54] text-[#0c1015] font-display text-xl font-bold tracking-[0.1em] uppercase transition-colors cursor-pointer text-left flex items-center justify-between"
          >
            <span>Əməliyyata Başla</span>
            <span aria-hidden="true" className="text-base">→</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenTheaters();
            }}
            className="w-full min-h-[46px] py-3 px-6 bg-[#141a23]/92 hover:bg-[#1e2632] border border-white/15 hover:border-[#d99b43]/70 text-[#e8ecf0] font-display text-lg font-semibold tracking-[0.09em] uppercase transition-colors cursor-pointer text-left flex items-center justify-between"
          >
            <span>Əməliyyat Teatrı</span>
            <span className="font-mono-num text-xs text-[#94a3b8]">9 bölgə</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenGunsmith();
            }}
            className="w-full min-h-[46px] py-3 px-6 bg-[#141a23]/92 hover:bg-[#1e2632] border border-white/15 hover:border-[#d99b43]/70 text-[#e8ecf0] font-display text-lg font-semibold tracking-[0.09em] uppercase transition-colors cursor-pointer text-left flex items-center justify-between"
          >
            <span>Cəbbəxana</span>
            <span className="font-mono-num text-xs text-[#94a3b8]">10 silah</span>
          </button>
        </div>
      </div>

      {/* Flat borderless bottom control hint line */}
      <div className="relative z-10 flex items-center justify-between text-xs text-[#aeb9c4] hud-text-shadow">
        <span className="hidden sm:inline tracking-wide">
          WASD Hərəkət · Klik/Space Atəş · N Gecəgörmə · B Bayraktar TB2 · F Qapı/Girov · T Turniket · G Dəstə
        </span>
        <span className="sm:hidden tracking-wide">
          Sol barmaq Hərəkət · Sağ ekran Nişan · Düymələrlə Atəş
        </span>
      </div>
    </div>
  );
}
