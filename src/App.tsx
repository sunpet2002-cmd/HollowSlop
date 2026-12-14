import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { StatusModals } from './components/StatusModals';
import { TitleOverlay } from './components/TitleOverlay';
import { WorldModals } from './components/WorldModals';
import { HallownestEngine } from './game/engine';
import { loadKeybinds, type KeybindConfig } from './game/keybinds';
import type { CharacterClass, CharmId, HudSnapshot } from './game/types';

function parseClassParam(value: string | null, fallback: CharacterClass): CharacterClass {
  if (value === 'knight' || value === 'archer' || value === 'mage') return value;
  return fallback;
}

const INITIAL_HUD: HudSnapshot = {
  screen: 'title',
  outcome: 'none',
  masks: 5,
  maxMasks: 5,
  lastMaskEvent: 'none',
  maskEventSeq: 0,
  soul: 33,
  maxSoul: 99,
  vesselCracked: false,
  geo: 30,
  focusing: false,
  focusProgress: 0,
  dashReady: true,
  longNail: false,
  nailUpgraded: false,
  pureNail: false,
  hasDoubleJump: true,
  hasDesolateDive: false,
  zoneId: 'dirtmouth_pass',
  zoneName: 'Passe de Dirtmouth',
  zoneSubtitle: 'Aux portes du royaume endormi',
  zoneSeq: 0,
  visitedZones: ['dirtmouth_pass'],
  discoveredBenches: ['bench_dirtmouth'],
  falseKnightDefeated: false,
  hornetDefeated: false,
  soulMasterDefeated: false,
  shadeActive: false,
  shadeX: 0,
  shadeZoneId: 'dirtmouth_pass',
  shadeGeo: 0,
  restingOnBench: false,
  unlockedCharms: ['soul_catcher'],
  equippedCharms: ['soul_catcher'],
  maxNotches: 4,
  purchasedShopIds: [],
  shopOpen: false,
  charmsOpen: false,
  mapOpen: false,
  dialogue: null,
  gamepadConnected: false,
  promptText: null,
  toastTitle: null,
  toastBody: null,
  toastSeq: 0,
  bossActive: false,
  bossName: 'Faux Chevalier',
  bossHpRatio: 1,
  bossPhase: 1,
  bossStaggered: false,
  bossAccent: 'orange',
  muted: false,
  elapsedSec: 0,
  bestClearSec: null,
  damageTaken: 0,
  enemiesDefeated: 0,
  relicsFound: 0,
  totalRelics: 5,
  playerX: 270,
  playerY: 496,
  worldWidth: 10440,
  hasSavedGame: false,
  coopMode: 'solo',
  p1Class: 'knight',
  p2Class: 'archer',
  ultimateCharge: 0,
  ultimateMax: 100,
  ultimateReady: false,
  ultimateActive: false,
  ultimateChargingRatio: 0,
  ultimateDoubleTapWindow: false,
  roomCode: null,
  onlineStatus: 'offline',
  p2: null,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<HallownestEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [keybinds, setKeybinds] = useState<KeybindConfig>(() => loadKeybinds());

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new HallownestEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    setKeybinds(engine.getKeybinds());

    // Support ?autostart=1&class=mage&coop=1&p2class=archer&x=...&y=...&upgraded=1
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const p1Class = parseClassParam(params.get('class'), 'knight');
      const p2Class = parseClassParam(params.get('p2class'), 'archer');
      const coop = params.get('coop') === '1';
      if (coop) {
        engine.startLocalCoop(p1Class, p2Class);
      } else {
        engine.startSolo(p1Class);
      }
      const px = Number(params.get('x'));
      const ultReady = params.get('ult') === '1';
      if ((Number.isFinite(px) && px > 0) || ultReady) {
        const targetX = Number.isFinite(px) && px > 0 ? px : 270;
        const py = Number(params.get('y')) || 590;
        engine.previewTeleport(
          targetX,
          py,
          params.get('upgraded') === '1',
          p1Class,
          coop,
          p2Class,
          params.get('defeatedBoss') === '1',
          ultReady
        );
      }
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectCharacters = useCallback((p1: CharacterClass, p2: CharacterClass) => {
    engineRef.current?.setCharacterSelection(p1, p2);
  }, []);

  const handleStartSolo = useCallback((cls: CharacterClass) => {
    engineRef.current?.startSolo(cls);
    canvasRef.current?.focus();
  }, []);

  const handleStartLocalCoop = useCallback((p1: CharacterClass, p2: CharacterClass) => {
    engineRef.current?.startLocalCoop(p1, p2);
    canvasRef.current?.focus();
  }, []);

  const handleCreateRoom = useCallback((cls: CharacterClass) => {
    engineRef.current?.createOnlineRoom(cls);
    canvasRef.current?.focus();
  }, []);

  const handleJoinRoom = useCallback((code: string, cls: CharacterClass) => {
    engineRef.current?.joinOnlineRoom(code, cls);
    canvasRef.current?.focus();
  }, []);

  const handleLeaveRoom = useCallback(() => {
    engineRef.current?.leaveOnlineRoom();
    canvasRef.current?.focus();
  }, []);

  const handleContinue = useCallback(() => {
    engineRef.current?.continueSavedGame();
    canvasRef.current?.focus();
  }, []);

  const handleRestart = useCallback(() => {
    engineRef.current?.restartGame();
    canvasRef.current?.focus();
  }, []);

  const handleContinueVictory = useCallback(() => {
    engineRef.current?.continueAfterVictory();
    canvasRef.current?.focus();
  }, []);

  const handleReturnTitle = useCallback(() => {
    engineRef.current?.returnToTitle();
  }, []);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleToggleMap = useCallback(() => {
    engineRef.current?.toggleMap();
  }, []);

  const handleOpenCharms = useCallback(() => {
    engineRef.current?.openCharmsModal();
  }, []);

  const handleCloseOverlays = useCallback(() => {
    engineRef.current?.closeSubOverlays();
    canvasRef.current?.focus();
  }, []);

  const handleToggleCharm = useCallback((charmId: CharmId) => {
    engineRef.current?.handleToggleCharm(charmId);
  }, []);

  const handleBuyShopItem = useCallback((itemId: string) => {
    engineRef.current?.handleBuyShopItem(itemId);
  }, []);

  const handleAdvanceDialogue = useCallback(() => {
    engineRef.current?.advanceDialogue();
  }, []);

  const handleUpdateKeybinds = useCallback((cfg: KeybindConfig) => {
    engineRef.current?.setKeybinds(cfg);
    setKeybinds(cfg);
  }, []);

  const handleResetKeybinds = useCallback(() => {
    if (engineRef.current) {
      engineRef.current.resetKeybinds();
      setKeybinds(engineRef.current.getKeybinds());
    }
  }, []);

  const handleRebindingChange = useCallback((active: boolean) => {
    engineRef.current?.setRebinding(active);
  }, []);

  return (
    <main
      className="relative w-screen h-screen overflow-hidden bg-[#05080f]"
      data-player-x={hud.playerX}
      data-player-y={hud.playerY}
      data-masks={hud.masks}
      data-soul={hud.soul}
      data-geo={hud.geo}
      data-zone={hud.zoneId}
      data-coop-mode={hud.coopMode}
      data-p1-class={hud.p1Class}
      data-p2-active={hud.p2?.active ? '1' : '0'}
      data-ult-ready={hud.ultimateReady ? '1' : '0'}
      data-ult-active={hud.ultimateActive ? '1' : '0'}
    >
      {/* Isolated full-bleed Canvas2D viewport — never torn down on HUD updates */}
      <canvas
        ref={canvasRef}
        tabIndex={0}
        data-testid="hallownest-canvas"
        className="block w-full h-full outline-none"
        aria-label="Zone de jeu Hollow Knight"
      />

      {hud.screen === 'title' && (
        <TitleOverlay
          bestClearSec={hud.bestClearSec}
          hasSavedGame={hud.hasSavedGame}
          p1Class={hud.p1Class}
          p2Class={hud.p2Class}
          roomCode={hud.roomCode}
          onlineStatus={hud.onlineStatus}
          keybinds={keybinds}
          onSelectCharacters={handleSelectCharacters}
          onStartSolo={handleStartSolo}
          onContinue={handleContinue}
          onStartLocalCoop={handleStartLocalCoop}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
        />
      )}

      <GameHud
        hud={hud}
        keybinds={keybinds}
        onTogglePause={handleTogglePause}
        onToggleMute={handleToggleMute}
        onToggleMap={handleToggleMap}
        onOpenCharms={handleOpenCharms}
        onLeaveRoom={handleLeaveRoom}
      />

      <WorldModals
        hud={hud}
        onCloseOverlays={handleCloseOverlays}
        onToggleCharm={handleToggleCharm}
        onBuyShopItem={handleBuyShopItem}
        onAdvanceDialogue={handleAdvanceDialogue}
      />

      <StatusModals
        hud={hud}
        keybinds={keybinds}
        onUpdateKeybinds={handleUpdateKeybinds}
        onResetKeybinds={handleResetKeybinds}
        onRebindingChange={handleRebindingChange}
        onResume={handleTogglePause}
        onContinueVictory={handleContinueVictory}
        onRestart={handleRestart}
        onReturnTitle={handleReturnTitle}
      />
    </main>
  );
}
