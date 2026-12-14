import { useEffect, useState } from 'react';
import {
  ACTION_LABELS,
  cloneKeybinds,
  formatKeyCode,
  type ControlAction,
  type KeybindConfig,
} from '../game/keybinds';
import type { HudSnapshot } from '../game/types';

interface StatusModalsProps {
  hud: HudSnapshot;
  keybinds: KeybindConfig;
  onUpdateKeybinds: (cfg: KeybindConfig) => void;
  onResetKeybinds: () => void;
  onRebindingChange: (active: boolean) => void;
  onResume: () => void;
  onContinueVictory: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
}

type ListeningTarget =
  | { kind: 'player'; player: 'p1' | 'p2'; action: ControlAction }
  | { kind: 'extra'; extra: 'map' | 'charms' }
  | null;

const CONTROL_ACTIONS: ControlAction[] = [
  'left',
  'right',
  'up',
  'down',
  'jump',
  'attack',
  'dash',
  'spell',
  'focus',
];

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function StatusModals({
  hud,
  keybinds,
  onUpdateKeybinds,
  onResetKeybinds,
  onRebindingChange,
  onResume,
  onContinueVictory,
  onRestart,
  onReturnTitle,
}: StatusModalsProps) {
  const [showControls, setShowControls] = useState(false);
  const [controlsTab, setControlsTab] = useState<'p1' | 'p2'>('p1');
  const [listeningTarget, setListeningTarget] = useState<ListeningTarget>(null);

  const isPaused = hud.screen === 'paused';

  useEffect(() => {
    if (!isPaused) {
      setShowControls(false);
      setListeningTarget(null);
    }
  }, [isPaused]);

  useEffect(() => {
    onRebindingChange(listeningTarget !== null);
    return () => {
      onRebindingChange(false);
    };
  }, [listeningTarget, onRebindingChange]);

  useEffect(() => {
    if (!listeningTarget) return;

    const handleCapture = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setListeningTarget(null);
        return;
      }
      const next = cloneKeybinds(keybinds);
      if (listeningTarget.kind === 'player') {
        next[listeningTarget.player][listeningTarget.action] = e.code;
      } else {
        next[listeningTarget.extra] = e.code;
      }
      onUpdateKeybinds(next);
      setListeningTarget(null);
    };

    window.addEventListener('keydown', handleCapture, true);
    return () => {
      window.removeEventListener('keydown', handleCapture, true);
    };
  }, [listeningTarget, keybinds, onUpdateKeybinds]);

  if (hud.screen !== 'paused' && hud.screen !== 'gameover') {
    return null;
  }

  const isVictory = hud.screen === 'gameover' && hud.outcome === 'victory';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#04070e]/78 px-4"
      role="dialog"
      aria-modal="true"
      aria-label={
        isPaused
          ? showControls
            ? 'Commandes et touches'
            : 'Jeu en pause'
          : isVictory
            ? 'Victoire'
            : 'Défaite'
      }
      data-testid="status-modal"
    >
      <div
        className={`w-full ${
          isPaused && showControls ? 'max-w-[660px]' : 'max-w-[440px]'
        } bg-[#0a101d] border border-[#4f688a] px-6 sm:px-7 py-6 sm:py-7 flex flex-col items-center text-center`}
        style={{ boxShadow: '0 20px 64px rgba(0, 0, 0, 0.85)' }}
      >
        {/* Ornate gothic crest header */}
        <svg viewBox="0 0 180 18" className="w-[150px] h-[16px] mb-3" aria-hidden="true">
          <path
            d="M4 9 L76 9 L90 2 L104 9 L176 9 M76 9 L90 16 L104 9"
            fill="none"
            stroke={isVictory ? '#e7f2ff' : '#7b95b5'}
            strokeWidth="1.4"
          />
        </svg>

        {isPaused && showControls ? (
          <>
            <h2 className="font-display text-[23px] tracking-[0.16em] text-[#f3f8ff]">
              COMMANDES &amp; TOUCHES
            </h2>
            <p className="mt-1 text-[12.5px] text-[#9bb3cd]">
              Cliquez sur une touche puis appuyez sur la nouvelle · Échap annule la saisie
            </p>

            {/* Player 1 / Player 2 Tabs */}
            <div
              className="mt-4 flex items-center bg-[#080d18] border border-[#384e6b]"
              role="tablist"
              aria-label="Sélection du joueur"
            >
              {(
                [
                  { id: 'p1', label: 'JOUEUR 1' },
                  { id: 'p2', label: 'JOUEUR 2 (LOCAL)' },
                ] as const
              ).map((tabItem, idx) => {
                const active = controlsTab === tabItem.id;
                return (
                  <button
                    key={tabItem.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={`controls-tab-${tabItem.id}`}
                    onClick={() => {
                      setListeningTarget(null);
                      setControlsTab(tabItem.id);
                    }}
                    className={`px-5 py-2 font-display text-[12px] tracking-[0.16em] transition-colors cursor-pointer whitespace-nowrap ${
                      idx > 0 ? 'border-l border-[#2c3f59]' : ''
                    } ${
                      active
                        ? 'bg-[#16233a] text-[#f5f9ff] border-b-2 border-b-[#9ed0ff]'
                        : 'text-[#8ea8c6] hover:text-[#dce8f5] hover:bg-[#0e1729]'
                    }`}
                  >
                    {tabItem.label}
                  </button>
                );
              })}
            </div>

            {/* Keybind Rows Grid */}
            <div
              className="mt-4 w-full grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2 border-y border-[#233249] py-4 text-left"
              data-testid="controls-list"
            >
              {CONTROL_ACTIONS.map((action) => {
                const code = keybinds[controlsTab][action];
                const isListening =
                  listeningTarget?.kind === 'player' &&
                  listeningTarget.player === controlsTab &&
                  listeningTarget.action === action;

                return (
                  <div
                    key={action}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#0c1424] border border-[#1f2f46]"
                  >
                    <span className="text-[12.5px] text-[#c3d6ea] truncate">
                      {ACTION_LABELS[action]}
                    </span>
                    <button
                      type="button"
                      data-testid={`rebind-${controlsTab}-${action}`}
                      onClick={() =>
                        setListeningTarget(
                          isListening ? null : { kind: 'player', player: controlsTab, action }
                        )
                      }
                      className={`min-w-[92px] px-2.5 py-1 border font-mono-nums text-[12px] tracking-[0.06em] text-center transition-colors cursor-pointer whitespace-nowrap ${
                        isListening
                          ? 'bg-[#17304d] border-[#8ce0ff] text-[#dff6ff]'
                          : 'bg-[#111c30] border-[#425a7a] hover:border-[#9ebbd9] text-[#f2f7fc]'
                      }`}
                    >
                      {isListening ? 'Appuyez...' : formatKeyCode(code)}
                    </button>
                  </div>
                );
              })}

              {controlsTab === 'p1' && (
                <>
                  {(
                    [
                      { extra: 'map', label: 'Carte du royaume' },
                      { extra: 'charms', label: 'Charmes (au banc)' },
                    ] as const
                  ).map(({ extra, label }) => {
                    const code = keybinds[extra];
                    const isListening =
                      listeningTarget?.kind === 'extra' && listeningTarget.extra === extra;

                    return (
                      <div
                        key={extra}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#0c1424] border border-[#1f2f46]"
                      >
                        <span className="text-[12.5px] text-[#c3d6ea] truncate">{label}</span>
                        <button
                          type="button"
                          data-testid={`rebind-extra-${extra}`}
                          onClick={() =>
                            setListeningTarget(isListening ? null : { kind: 'extra', extra })
                          }
                          className={`min-w-[92px] px-2.5 py-1 border font-mono-nums text-[12px] tracking-[0.06em] text-center transition-colors cursor-pointer whitespace-nowrap ${
                            isListening
                              ? 'bg-[#17304d] border-[#8ce0ff] text-[#dff6ff]'
                              : 'bg-[#111c30] border-[#425a7a] hover:border-[#9ebbd9] text-[#f2f7fc]'
                          }`}
                        >
                          {isListening ? 'Appuyez...' : formatKeyCode(code)}
                        </button>
                      </div>
                    );
                  })}
                </>
              )}
            </div>

            {/* Bespoke Class Ultimates Guide (dynamically reflects rebound keys!) */}
            <div className="mt-3 w-full bg-[#080e1a] border border-[#24364f] px-3.5 py-2.5 text-left">
              <div className="font-display text-[10.5px] tracking-[0.16em] text-[#9ec4ea] mb-1.5">
                ULTIMES DE CLASSE ({controlsTab === 'p1' ? 'JOUEUR 1' : 'JOUEUR 2'})
              </div>
              <div className="grid grid-cols-1 gap-1 text-[11.5px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#dce9f7]">Chevalier · Cri des Abysses</span>
                  <span className="font-mono-nums text-[#b8d4f2]">
                    Maintenir [{formatKeyCode(keybinds[controlsTab].attack)}] puis relâcher
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#f5c8d8]">Vespera · Pluie de Soie Écarlate</span>
                  <span className="font-mono-nums text-[#f2a8c0]">
                    Sauter [{formatKeyCode(keybinds[controlsTab].jump)}] puis [
                    {formatKeyCode(keybinds[controlsTab].up)}] + [
                    {formatKeyCode(keybinds[controlsTab].spell)}]
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#b5eeff]">Maelis · Singularité Astrale</span>
                  <span className="font-mono-nums text-[#8de0ff]">
                    Appuyer 2× vite sur [{formatKeyCode(keybinds[controlsTab].spell)}]
                  </span>
                </div>
              </div>
            </div>

            <p className="mt-2 text-[11.5px] text-[#7f99b8]">
              {controlsTab === 'p1'
                ? 'Le clic gauche déclenche aussi l’attaque principale en solo. Manette supportée.'
                : 'En mode 2 Joueurs Local, une seconde manette est également prise en charge.'}
            </p>

            {/* Footer Actions */}
            <div className="mt-4 w-full grid grid-cols-2 gap-2.5">
              <button
                type="button"
                data-testid="reset-keybinds-btn"
                onClick={() => {
                  setListeningTarget(null);
                  onResetKeybinds();
                }}
                className="py-2.5 bg-[#0d1526] border border-[#3e5573] hover:border-[#95b4d6] text-[#cbdbee] text-[12.5px] tracking-[0.08em] transition-colors cursor-pointer whitespace-nowrap"
              >
                Réinitialiser par défaut
              </button>
              <button
                type="button"
                data-testid="controls-back-btn"
                onClick={() => {
                  setListeningTarget(null);
                  setShowControls(false);
                }}
                className="py-2.5 bg-[#152238] border border-[#8fb0d4] hover:border-white hover:bg-[#1d2f4d] text-[#f5f9ff] font-display text-[13px] tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap"
              >
                ← RETOUR
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 className="font-display text-[26px] tracking-[0.16em] text-[#f3f8ff]">
              {isPaused ? 'PAUSE' : isVictory ? 'HALLOWNEST MAÎTRISÉ' : 'COQUILLE BRISÉE'}
            </h2>

            <p className="mt-1.5 text-[13px] text-[#9bb3cd]">
              {isPaused
                ? `${hud.zoneName} · Les profondeurs patientent.`
                : isVictory
                  ? "Le Maître de l'Âme est vaincu — la pluie de la Cité des Larmes s'incline devant vous."
                  : `Chute dans ${hud.zoneName}. Relevez-vous, voyageur.`}
            </p>

            {/* 3 Tabular Stat Tiles */}
            <div className="mt-6 w-full grid grid-cols-3 gap-3 border-y border-[#233249] py-4">
              <div className="flex flex-col items-center">
                <span className="text-[11px] tracking-[0.12em] uppercase text-[#7f99b8]">
                  Temps
                </span>
                <span className="font-mono-nums text-[20px] font-semibold text-[#f1f7fd] mt-0.5">
                  {formatTime(hud.elapsedSec)}
                </span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-[11px] tracking-[0.12em] uppercase text-[#7f99b8]">
                  Geo
                </span>
                <span className="font-mono-nums text-[20px] font-semibold text-[#f1f7fd] mt-0.5">
                  {hud.geo}
                </span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-[11px] tracking-[0.12em] uppercase text-[#7f99b8]">
                  {isVictory ? 'Dégâts subis' : 'Ennemis'}
                </span>
                <span className="font-mono-nums text-[20px] font-semibold text-[#f1f7fd] mt-0.5">
                  {isVictory ? hud.damageTaken : hud.enemiesDefeated}
                </span>
              </div>
            </div>

            {/* Extra compact mastery line */}
            <div className="mt-3 text-[12px] text-[#8ea8c6] flex flex-wrap items-center justify-center gap-2">
              <span>
                Reliques {hud.relicsFound}/{hud.totalRelics}
              </span>
              <span aria-hidden="true">·</span>
              <span>Charmes {hud.unlockedCharms.length}/6</span>
              {hud.bestClearSec !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-nums">Record {formatTime(hud.bestClearSec)}</span>
                </>
              )}
            </div>

            {/* Modal Action Buttons */}
            <div className="mt-6 w-full flex flex-col gap-2.5">
              {isPaused ? (
                <>
                  <button
                    type="button"
                    onClick={onResume}
                    className="w-full py-3 bg-[#152238] border border-[#96b4d6] hover:bg-[#1d2f4d] hover:border-white text-[#f5f9ff] font-display text-[15px] tracking-[0.16em] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    REPRENDRE
                  </button>
                  <button
                    type="button"
                    data-testid="pause-controls-btn"
                    onClick={() => setShowControls(true)}
                    className="w-full py-2.5 bg-[#0f1a2d] border border-[#4e6d91] hover:bg-[#162540] hover:border-[#a7c8eb] text-[#e3effb] font-display text-[13.5px] tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    COMMANDES &amp; TOUCHES
                  </button>
                </>
              ) : isVictory ? (
                <button
                  type="button"
                  data-start="true"
                  onClick={onContinueVictory}
                  className="w-full py-3 bg-[#152238] border border-[#96b4d6] hover:bg-[#1d2f4d] hover:border-white text-[#f5f9ff] font-display text-[15px] tracking-[0.16em] transition-colors cursor-pointer whitespace-nowrap"
                >
                  CONTINUER L&apos;EXPLORATION
                </button>
              ) : (
                <button
                  type="button"
                  data-start="true"
                  onClick={onRestart}
                  className="w-full py-3 bg-[#152238] border border-[#96b4d6] hover:bg-[#1d2f4d] hover:border-white text-[#f5f9ff] font-display text-[15px] tracking-[0.16em] transition-colors cursor-pointer whitespace-nowrap"
                >
                  RÉESSAYER
                </button>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                {(isPaused || isVictory) && (
                  <button
                    type="button"
                    onClick={onRestart}
                    className="py-2.5 bg-[#0d1526] border border-[#384e6b] hover:border-[#7c99bc] text-[#cbdbee] text-[13px] tracking-[0.08em] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {isVictory ? 'Rejouer' : 'Recommencer'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onReturnTitle}
                  className={`py-2.5 bg-[#0d1526] border border-[#384e6b] hover:border-[#7c99bc] text-[#cbdbee] text-[13px] tracking-[0.08em] transition-colors cursor-pointer whitespace-nowrap ${
                    isPaused || isVictory ? '' : 'col-span-2'
                  }`}
                >
                  Menu principal
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

