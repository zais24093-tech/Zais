import { useEffect, useRef, useState } from 'react';
import { GunsmithModal } from './components/GunsmithModal';
import { HudOverlay } from './components/HudOverlay';
import { MobileControls } from './components/MobileControls';
import { PauseModal, ResultModal } from './components/StatusModals';
import { TheaterModal } from './components/TheaterModal';
import { TitleScreen } from './components/TitleScreen';
import { THEATERS } from './game/data';
import { QalxanGameEngine } from './game/engine';
import { getTheaterById, loadSavedProgress, saveProgress } from './game/rules';
import {
  GameOutcome,
  GameState,
  HudSnapshot,
  RunStats,
  SavedProgress,
  WeaponLoadout,
} from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<QalxanGameEngine | null>(null);

  const [saved, setSaved] = useState<SavedProgress>(() => loadSavedProgress());
  const [selectedTheaterId, setSelectedTheaterId] = useState<string>(THEATERS[0].id);
  const [gameState, setGameState] = useState<GameState>('title');
  const [outcome, setOutcome] = useState<GameOutcome>('none');
  const [runStats, setRunStats] = useState<RunStats | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [modal, setModal] = useState<'none' | 'theaters' | 'gunsmith'>('none');

  const savedRef = useRef(saved);
  savedRef.current = saved;

  const theaterRef = useRef(selectedTheaterId);
  theaterRef.current = selectedTheaterId;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initial = savedRef.current;
    const engine = new QalxanGameEngine(
      container,
      theaterRef.current,
      initial.loadout,
      initial.bestScore,
      initial.muted,
      initial.preferredNvg,
      {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
        },
        onStateChange: (nextState, nextOutcome, stats) => {
          setGameState(nextState);
          setOutcome(nextOutcome);
          if (stats) {
            setRunStats(stats);
            setSaved((prev) => {
              const completed =
                nextOutcome === 'victory' && !prev.completedTheaters.includes(theaterRef.current)
                  ? [...prev.completedTheaters, theaterRef.current]
                  : prev.completedTheaters;
              const updated: SavedProgress = {
                ...prev,
                bestScore: Math.max(prev.bestScore, stats.bestScore),
                completedTheaters: completed,
              };
              saveProgress(updated);
              return updated;
            });
          }
        },
      }
    );
    engineRef.current = engine;

    // Support ?autostart=1 for direct testing and instant play
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startMission(theaterRef.current);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = (theaterId?: string) => {
    const id = theaterId || selectedTheaterId;
    setSelectedTheaterId(id);
    setModal('none');
    engineRef.current?.startMission(id);
  };

  const handleSelectTheater = (theaterId: string) => {
    setSelectedTheaterId(theaterId);
    engineRef.current?.setTheater(theaterId);
  };

  const handleChangeLoadout = (nextLoadout: WeaponLoadout) => {
    const updated: SavedProgress = { ...saved, loadout: nextLoadout };
    setSaved(updated);
    saveProgress(updated);
    engineRef.current?.setLoadout(nextLoadout);
  };

  const handleChangeNvg = (pref: 'green' | 'white') => {
    const updated: SavedProgress = { ...saved, preferredNvg: pref };
    setSaved(updated);
    saveProgress(updated);
    engineRef.current?.setPreferredNvg(pref);
  };

  const handleToggleMute = () => {
    const nextMuted = engineRef.current?.toggleMute() ?? !saved.muted;
    const updated: SavedProgress = { ...saved, muted: nextMuted };
    setSaved(updated);
    saveProgress(updated);
  };

  const handleNextTheater = () => {
    const idx = THEATERS.findIndex((t) => t.id === selectedTheaterId);
    const next = THEATERS[(idx + 1) % THEATERS.length];
    handleStart(next.id);
  };

  const activeTheater = getTheaterById(selectedTheaterId);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b0e12]">
      {/* Isolated WebGL canvas mount container (never re-created on React state updates) */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {/* Title Screen */}
      {gameState === 'title' && modal === 'none' && (
        <TitleScreen
          activeTheater={activeTheater}
          bestScore={saved.bestScore}
          muted={saved.muted}
          onStart={() => handleStart()}
          onOpenTheaters={() => setModal('theaters')}
          onOpenGunsmith={() => setModal('gunsmith')}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Theater Selection Modal */}
      {modal === 'theaters' && (
        <TheaterModal
          selectedId={selectedTheaterId}
          completedIds={saved.completedTheaters}
          onSelect={handleSelectTheater}
          onDeploy={(id) => handleStart(id)}
          onClose={() => setModal('none')}
        />
      )}

      {/* Gunsmith Arsenal Modal */}
      {modal === 'gunsmith' && (
        <GunsmithModal
          loadout={saved.loadout}
          preferredNvg={saved.preferredNvg}
          onChangeLoadout={handleChangeLoadout}
          onChangeNvg={handleChangeNvg}
          onClose={() => setModal('none')}
        />
      )}

      {/* Active Gameplay HUD */}
      {gameState === 'playing' && hud && (
        <>
          <HudOverlay
            hud={hud}
            onToggleMute={handleToggleMute}
            onTogglePause={() => engineRef.current?.togglePause()}
            onRestart={() => handleStart(selectedTheaterId)}
            onToggleNvg={() => engineRef.current?.toggleNvg()}
            onToggleDrone={() => engineRef.current?.toggleDrone()}
            onTriggerTourniquet={() => engineRef.current?.triggerTourniquet()}
            onCycleSquad={() => engineRef.current?.cycleSquadOrder()}
            onSwitchSlot={(slot) => engineRef.current?.switchSlot(slot)}
            onRequestPointerLock={() => engineRef.current?.requestPointerLock()}
          />
          <MobileControls
            hud={hud}
            onMove={(dx, dz) => engineRef.current?.setVirtualMove(dx, dz)}
            onLook={(dx, dy) => engineRef.current?.addLookDelta(dx, dy)}
            onFireChange={(firing) => engineRef.current?.setFiring(firing)}
            onToggleAds={() => engineRef.current?.toggleAds()}
            onToggleCrouch={() => engineRef.current?.toggleCrouch()}
            onReload={() => engineRef.current?.triggerReload()}
            onInteract={() => engineRef.current?.triggerInteract()}
          />
        </>
      )}

      {/* Pause Modal */}
      {gameState === 'paused' && (
        <PauseModal
          onResume={() => engineRef.current?.togglePause()}
          onRestart={() => handleStart(selectedTheaterId)}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {/* Victory / Game Over Modal */}
      {gameState === 'gameover' && runStats && (
        <ResultModal
          outcome={outcome}
          stats={runStats}
          onRetry={() => handleStart(selectedTheaterId)}
          onNextTheater={handleNextTheater}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}
    </div>
  );
}
