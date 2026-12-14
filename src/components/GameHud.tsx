import { useEffect, useState } from 'react';
import { formatKeyCode, type KeybindConfig } from '../game/keybinds';
import type { CharacterClass, HudSnapshot } from '../game/types';
import { ULTIMATE_DEFS } from '../game/ultimates';

interface GameHudProps {
  hud: HudSnapshot;
  keybinds: KeybindConfig;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onToggleMap: () => void;
  onOpenCharms: () => void;
  onLeaveRoom: () => void;
}

type VesselAccent = 'soul' | 'crimson' | 'arcane';

function accentForClass(cls: CharacterClass): VesselAccent {
  if (cls === 'archer') return 'crimson';
  if (cls === 'mage') return 'arcane';
  return 'soul';
}

/**
 * Iconic Hollow Knight Soul Vessel:
 * Horned obsidian-rimmed glass orb filled with luminous liquid Soul.
 */
function SoulVesselSvg({
  soul,
  maxSoul,
  focusing,
  cracked,
  accent = 'soul',
  idPrefix = 'p1',
  size = 78,
}: {
  soul: number;
  maxSoul: number;
  focusing: boolean;
  cracked: boolean;
  accent?: VesselAccent;
  idPrefix?: string;
  size?: number;
}) {
  const ratio = Math.max(0, Math.min(1, soul / Math.max(1, maxSoul)));
  const ready = soul >= 33;
  const fillHeight = 56 * ratio;
  const fillY = 74 - fillHeight;
  const uid = `${idPrefix}-${accent}`;

  const glowColor =
    accent === 'crimson'
      ? 'rgba(248, 190, 210, 0.55)'
      : accent === 'arcane'
        ? 'rgba(116, 224, 255, 0.62)'
        : 'rgba(235, 246, 255, 0.55)';
  const liquidMid =
    accent === 'crimson' ? '#f5cddc' : accent === 'arcane' ? '#b5eeff' : '#dcecf9';
  const liquidBot =
    accent === 'crimson' ? '#c26c8a' : accent === 'arcane' ? '#3f9cd6' : '#9dbad8';
  const hornStroke =
    accent === 'crimson' ? '#e5becb' : accent === 'arcane' ? '#a5def7' : '#cfdbe8';
  const rimReady =
    accent === 'crimson' ? '#f7dce6' : accent === 'arcane' ? '#c9f2ff' : '#eef5fc';
  const rimIdle =
    accent === 'crimson' ? '#9a687c' : accent === 'arcane' ? '#548eb2' : '#7b93b3';

  return (
    <div
      className="relative shrink-0"
      style={{ width: `${size}px`, height: `${size}px` }}
      aria-label={cracked ? `Âme ${soul} sur ${maxSoul} (Vaisseau fissuré)` : `Âme ${soul} sur ${maxSoul}`}
    >
      <svg viewBox="0 0 84 84" className="w-full h-full overflow-visible">
        <defs>
          <clipPath id={`hk-soul-orb-clip-${uid}`}>
            <circle cx="42" cy="46" r="26" />
          </clipPath>
          <radialGradient id={`hk-soul-ready-glow-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={glowColor} />
            <stop offset="100%" stopColor="rgba(160, 210, 255, 0)" />
          </radialGradient>
          <linearGradient id={`hk-soul-liquid-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="55%" stopColor={liquidMid} />
            <stop offset="100%" stopColor={liquidBot} />
          </linearGradient>
        </defs>

        {(ready || focusing) && (
          <circle
            cx="42"
            cy="46"
            r={focusing ? 42 : 36}
            fill={`url(#hk-soul-ready-glow-${uid})`}
            opacity={focusing ? 0.95 : 0.6}
          />
        )}

        <path
          d="M15 36 C7 22, 13 10, 26 16 C22 22, 23 28, 28 31 M69 36 C77 22, 71 10, 58 16 C62 22, 61 28, 56 31 M30 71 Q42 81 54 71"
          fill="none"
          stroke={hornStroke}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M15 36 C7 22, 13 10, 26 16 M69 36 C77 22, 71 10, 58 16"
          fill="none"
          stroke="#060911"
          strokeWidth="1.2"
          strokeLinecap="round"
        />

        <circle cx="42" cy="46" r="28" fill="#080c15" stroke="#04070d" strokeWidth="3.5" />
        <circle cx="42" cy="46" r="26" fill="#0d1422" />

        <g clipPath={`url(#hk-soul-orb-clip-${uid})`}>
          <rect
            x="14"
            y={fillY}
            width="56"
            height={fillHeight + 4}
            fill={`url(#hk-soul-liquid-${uid})`}
            style={{ transition: 'y 160ms ease-out, height 160ms ease-out' }}
          />
          {ratio > 0.04 && (
            <ellipse
              cx="42"
              cy={fillY}
              rx="26"
              ry="3.5"
              fill="#ffffff"
              opacity="0.92"
              style={{ transition: 'cy 160ms ease-out' }}
            />
          )}
        </g>

        <ellipse
          cx="34"
          cy="45"
          rx="4.2"
          ry="6.6"
          fill="#070b14"
          stroke={ready ? 'rgba(255,255,255,0.55)' : 'rgba(130,158,190,0.34)'}
          strokeWidth="1.2"
        />
        <ellipse
          cx="50"
          cy="45"
          rx="4.2"
          ry="6.6"
          fill="#070b14"
          stroke={ready ? 'rgba(255,255,255,0.55)' : 'rgba(130,158,190,0.34)'}
          strokeWidth="1.2"
        />

        {cracked && (
          <path
            d="M27 28 L39 40 L33 52 L44 64 M56 30 L47 42 L54 55"
            fill="none"
            stroke="#060911"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        <circle
          cx="42"
          cy="46"
          r="27"
          fill="none"
          stroke={cracked ? '#c9785d' : ready ? rimReady : rimIdle}
          strokeWidth="2.8"
        />
        <circle cx="42" cy="46" r="29.2" fill="none" stroke="#05080f" strokeWidth="1.6" />
      </svg>
    </div>
  );
}

function MaskIconSvg({
  filled,
  animState,
  compact = false,
}: {
  filled: boolean;
  animState: 'none' | 'damage' | 'heal';
  compact?: boolean;
}) {
  const animClass =
    animState === 'damage'
      ? 'animate-mask-crack'
      : animState === 'heal'
        ? 'animate-mask-heal'
        : '';

  return (
    <svg
      viewBox="0 0 32 36"
      className={`${compact ? 'w-[20px] h-[23px]' : 'w-[28px] h-[32px]'} shrink-0 ${animClass}`}
      aria-hidden="true"
    >
      <path
        d="M16 2 C24.5 2, 29 9.5, 27.5 19.5 C26.5 26.5, 22 32.5, 16 34 C10 32.5, 5.5 26.5, 4.5 19.5 C3 9.5, 7.5 2, 16 2 Z"
        fill={filled ? '#eef4fb' : '#0b101b'}
        stroke="#04070d"
        strokeWidth="2.6"
      />
      {filled ? (
        <>
          <path
            d="M16 4.5 C21.5 4.5, 24.5 8.5, 24.8 14"
            fill="none"
            stroke="#ffffff"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.9"
          />
          <ellipse cx="11.2" cy="17.5" rx="2.9" ry="4.5" fill="#060911" />
          <ellipse cx="20.8" cy="17.5" rx="2.9" ry="4.5" fill="#060911" />
        </>
      ) : (
        <>
          <path
            d="M16 4.2 C22.5 4.2, 26.2 10.5, 25 19 C24.1 24.8, 20.6 29.8, 16 31.2 C11.4 29.8, 7.9 24.8, 7 19 C5.8 10.5, 9.5 4.2, 16 4.2 Z"
            fill="none"
            stroke="#364861"
            strokeWidth="1.5"
          />
          <path
            d="M12 11 L15.5 17 L13 23 M20 13 L17.5 19"
            fill="none"
            stroke="#2a384d"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}

export function GameHud({
  hud,
  keybinds,
  onTogglePause,
  onToggleMute,
  onToggleMap,
  onOpenCharms,
  onLeaveRoom,
}: GameHudProps) {
  const [ghostBossHp, setGhostBossHp] = useState(1);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (!hud.bossActive) {
      setGhostBossHp(1);
      return;
    }
    const timer = window.setTimeout(() => {
      setGhostBossHp(hud.bossHpRatio);
    }, 220);
    return () => clearTimeout(timer);
  }, [hud.bossActive, hud.bossHpRatio]);

  if (hud.screen === 'title') return null;

  const canCast = hud.soul >= 33;
  const p1IsArcher = hud.p1Class === 'archer';
  const p1IsMage = hud.p1Class === 'mage';
  const p1Accent = accentForClass(hud.p1Class);

  const upKey = formatKeyCode(keybinds.p1.up);
  const downKey = formatKeyCode(keybinds.p1.down);
  const attackKey = formatKeyCode(keybinds.p1.attack);
  const dashKey = formatKeyCode(keybinds.p1.dash);
  const spellKey = formatKeyCode(keybinds.p1.spell);
  const focusKey = formatKeyCode(keybinds.p1.focus);
  const mapKey = formatKeyCode(keybinds.map);
  const charmsKey = formatKeyCode(keybinds.charms);
  const ultDef = ULTIMATE_DEFS[hud.p1Class];
  const ultRatio = Math.max(0, Math.min(1, hud.ultimateCharge / Math.max(1, hud.ultimateMax)));

  const handleCopyRoomCode = () => {
    if (!hud.roomCode) return;
    navigator.clipboard?.writeText(hud.roomCode).catch(() => {});
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 pointer-events-none z-20 flex flex-col justify-between p-4 sm:p-6"
      data-testid="game-hud"
    >
      {/* TOP BAR ROW: Left = P1 Diegetic Vitals | Right = Utility Controls + P2 Co-op Vitals */}
      <div className="flex items-start justify-between gap-4">
        {/* TOP-LEFT: P1 HOLLOW KNIGHT DIEGETIC VITALS */}
        <div className="flex items-start gap-2.5">
          <SoulVesselSvg
            soul={hud.soul}
            maxSoul={hud.maxSoul}
            focusing={hud.focusing}
            cracked={hud.vesselCracked}
            accent={p1Accent}
            idPrefix="p1"
          />

          <div className="pt-2 flex flex-col gap-1.5">
            {/* Masks Row + Optional Co-op J1 Label */}
            <div className="flex items-center gap-2">
              <div
                className="flex items-center gap-1.5"
                role="status"
                aria-label={`Santé : ${hud.masks} sur ${hud.maxMasks} masques`}
                data-testid="hud-masks"
              >
                {Array.from({ length: hud.maxMasks }).map((_, idx) => {
                  const filled = idx < hud.masks;
                  let animState: 'none' | 'damage' | 'heal' = 'none';
                  if (hud.lastMaskEvent === 'damage' && idx === hud.masks) animState = 'damage';
                  if (hud.lastMaskEvent === 'heal' && idx === hud.masks - 1) animState = 'heal';
                  return (
                    <MaskIconSvg
                      key={`${idx}-${animState === 'none' ? 'idle' : hud.maskEventSeq}`}
                      filled={filled}
                      animState={animState}
                    />
                  );
                })}
              </div>
              {hud.p2?.active && (
                <span
                  className={`font-display text-[11px] tracking-[0.14em] uppercase ${
                    p1IsArcher
                      ? 'text-[#f2b3c6]'
                      : p1IsMage
                        ? 'text-[#8ee0ff]'
                        : 'text-[#b7d3f0]'
                  }`}
                  style={{ textShadow: '0 2px 6px rgba(0,0,0,0.95)' }}
                >
                  J1 · {p1IsArcher ? 'Archère' : p1IsMage ? 'Mage' : 'Chevalier'}
                </span>
              )}
            </div>

            {/* Ornate carved-bone divider flourish */}
            <svg viewBox="0 0 210 10" className="w-[186px] h-[10px] -mt-0.5" aria-hidden="true">
              <path
                d="M2 5 L176 5 L186 2 L198 5 L186 8 L176 5"
                fill={p1IsArcher ? '#d8a9ba' : p1IsMage ? '#8fd8f7' : '#c2d2e3'}
                stroke={p1IsArcher ? '#d8a9ba' : p1IsMage ? '#8fd8f7' : '#c2d2e3'}
                strokeWidth="1.2"
                opacity="0.72"
              />
            </svg>

            {/* Geo Counter + Live Ability Readouts */}
            <div className="flex items-center gap-3.5 text-[13px] text-[#dce8f5]">
              <div
                className="flex items-center gap-1.5"
                aria-label={`Geo : ${hud.geo}`}
                data-testid="hud-geo"
              >
                <svg viewBox="0 0 20 20" className="w-4 h-4 shrink-0" aria-hidden="true">
                  <path
                    d="M10 1 L17 10 L10 19 L3 10 Z"
                    fill="#d7e4f2"
                    stroke="#070b14"
                    strokeWidth="1.6"
                  />
                  <path d="M10 4.5 L13.5 10 L10 15.5 L6.5 10 Z" fill="#8ea7c4" />
                </svg>
                <span
                  className="font-mono-nums text-[17px] font-semibold tracking-tight text-[#f2f7fc]"
                  style={{ textShadow: '0 2px 6px rgba(0,0,0,0.92)' }}
                >
                  {hud.geo}
                </span>
              </div>

              <span className="text-[#5d7694]" aria-hidden="true">
                ·
              </span>

              <div
                className="flex items-center gap-2 text-[11px] tracking-[0.06em]"
                style={{ textShadow: '0 1px 4px rgba(0,0,0,0.95)' }}
              >
                <span className={hud.dashReady ? 'text-[#cde2f8]' : 'text-[#5b6f89]'}>
                  Ruée [{dashKey}]
                </span>
                <span className="text-[#4a607a]" aria-hidden="true">
                  /
                </span>
                <span className={canCast ? 'text-[#f4f9ff] font-semibold' : 'text-[#5b6f89]'}>
                  {p1IsArcher
                    ? `Éventail [${spellKey}] · Pluie [${downKey}+${spellKey}] · Soin [${focusKey}]`
                    : p1IsMage
                      ? `Orbes [${spellKey}] · Nova [${downKey}+${spellKey}] · Soin [${focusKey}]`
                      : `Esprit [${spellKey}] · Soin [${focusKey}]${hud.hasDesolateDive ? ` · Plongeon [${downKey}+${spellKey}]` : ''}`}
                </span>
              </div>
            </div>

            {/* Forged weapon & relic progression readouts */}
            {(hud.pureNail || hud.nailUpgraded || hud.longNail || hud.hasDoubleJump || hud.hasDesolateDive) && (
              <div
                className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10.5px] tracking-[0.09em] uppercase"
                style={{ textShadow: '0 1px 4px rgba(0,0,0,0.96)' }}
              >
                {hud.pureNail ? (
                  <span className="text-[#f5dfa4] font-semibold">
                    {p1IsArcher ? '✦ Arc Pur' : p1IsMage ? '✦ Bâton Pur' : '✦ Aiguillon Pur'}
                  </span>
                ) : hud.nailUpgraded ? (
                  <span
                    className={
                      p1IsArcher
                        ? 'text-[#f0a8bf] font-semibold'
                        : p1IsMage
                          ? 'text-[#8de0ff] font-semibold'
                          : 'text-[#9fd2ff] font-semibold'
                    }
                  >
                    {p1IsArcher ? '✦ Arc Forgé' : p1IsMage ? '✦ Bâton Forgé' : '✦ Aiguillon Forgé'}
                  </span>
                ) : null}
                {hud.longNail && <span className="text-[#c6dbf2]">◇ Portée +</span>}
                {hud.hasDoubleJump && <span className="text-[#e1f1ff]">✦ Ailes</span>}
                {hud.hasDesolateDive && !p1IsArcher && !p1IsMage && (
                  <span className="text-[#9ecfff]">✦ Plongeon</span>
                )}
              </div>
            )}

            {/* Bespoke Class Ultimate Crest & Ritual Trigger Readout */}
            <div
              className="flex items-center gap-2.5 mt-0.5"
              data-testid="hud-ultimate"
              aria-label={`${ultDef.name} : ${hud.ultimateReady ? 'Prêt' : `${Math.round(ultRatio * 100)}%`}`}
            >
              {hud.p1Class === 'knight' && (
                <div className="flex items-center gap-2">
                  <div className="relative w-[108px] h-[6px] bg-[#070b14] border border-[#3d526e] overflow-hidden">
                    <div
                      className="h-full transition-transform duration-150"
                      style={{
                        width: '100%',
                        transform: `scaleX(${hud.ultimateChargingRatio > 0 ? hud.ultimateChargingRatio : ultRatio})`,
                        transformOrigin: 'left center',
                        backgroundColor: hud.ultimateActive
                          ? '#ffffff'
                          : hud.ultimateChargingRatio >= 1
                            ? '#ffffff'
                            : hud.ultimateReady
                              ? '#d6ebff'
                              : '#5e7da6',
                      }}
                    />
                  </div>
                  <span
                    className={`text-[10.5px] tracking-[0.07em] ${
                      hud.ultimateActive
                        ? 'text-white font-semibold'
                        : hud.ultimateReady
                          ? 'text-[#eef6ff] font-semibold'
                          : 'text-[#6c84a1]'
                    }`}
                    style={{ textShadow: '0 1px 5px rgba(0,0,0,0.96)' }}
                  >
                    {hud.ultimateActive
                      ? '✦ CRI DES ABYSSES'
                      : hud.ultimateChargingRatio >= 1
                        ? `✦ RELÂCHEZ [${attackKey}] !`
                        : hud.ultimateChargingRatio > 0.05
                          ? `✦ Canalisation du Vide...`
                          : hud.ultimateReady
                            ? `✦ ${ultDef.name} · Maintenir [${attackKey}]`
                            : `Vide ${Math.round(hud.ultimateCharge)}/${hud.ultimateMax}`}
                  </span>
                </div>
              )}

              {hud.p1Class === 'archer' && (
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1" aria-hidden="true">
                    {Array.from({ length: 5 }).map((_, idx) => {
                      const lit = hud.ultimateActive || hud.ultimateCharge >= idx + 1;
                      return (
                        <svg key={idx} viewBox="0 0 14 14" className="w-[12px] h-[12px]">
                          <path
                            d="M7 1 L12.5 7 L7 13 L1.5 7 Z"
                            fill={lit ? (hud.ultimateReady || hud.ultimateActive ? '#ffd6e6' : '#c95c80') : '#0b0e18'}
                            stroke={lit ? '#ffffff' : '#4a3548'}
                            strokeWidth="1.2"
                          />
                        </svg>
                      );
                    })}
                  </div>
                  <span
                    className={`text-[10.5px] tracking-[0.07em] ${
                      hud.ultimateActive || hud.ultimateReady
                        ? 'text-[#ffdbe9] font-semibold'
                        : 'text-[#8e6f80]'
                    }`}
                    style={{ textShadow: '0 1px 5px rgba(0,0,0,0.96)' }}
                  >
                    {hud.ultimateActive
                      ? '✦ PLUIE DE SOIE ÉCARLATE'
                      : hud.ultimateReady
                        ? `✦ ${ultDef.name} · Sauter + [${upKey}] + [${spellKey}]`
                        : `Sceaux ${Math.floor(hud.ultimateCharge)}/5`}
                  </span>
                </div>
              )}

              {hud.p1Class === 'mage' && (
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    {[0, 1, 2].map((idx) => {
                      const fill = hud.ultimateActive
                        ? 1
                        : Math.max(0, Math.min(1, hud.ultimateCharge - idx));
                      const full = fill >= 0.99;
                      return (
                        <svg key={idx} viewBox="0 0 16 16" className="w-[14px] h-[14px]">
                          <circle
                            cx="8"
                            cy="8"
                            r="6.2"
                            fill={full ? '#133154' : '#08101c'}
                            stroke={full ? '#9be8ff' : '#33506e'}
                            strokeWidth="1.3"
                          />
                          {idx === 1 ? (
                            <path
                              d="M8 3 L9.5 6.5 L13 8 L9.5 9.5 L8 13 L6.5 9.5 L3 8 L6.5 6.5 Z"
                              fill={full ? '#f8e6b0' : '#446a8c'}
                              opacity={0.35 + fill * 0.65}
                            />
                          ) : (
                            <path
                              d={
                                idx === 0
                                  ? 'M9.5 4.2 A4 4 0 1 0 9.5 11.8 A3 3 0 1 1 9.5 4.2 Z'
                                  : 'M6.5 4.2 A4 4 0 1 1 6.5 11.8 A3 3 0 1 0 6.5 4.2 Z'
                              }
                              fill={full ? '#9be8ff' : '#446a8c'}
                              opacity={0.35 + fill * 0.65}
                            />
                          )}
                        </svg>
                      );
                    })}
                  </div>
                  <span
                    className={`text-[10.5px] tracking-[0.07em] ${
                      hud.ultimateActive || hud.ultimateDoubleTapWindow
                        ? 'text-[#fff4ce] font-semibold'
                        : hud.ultimateReady
                          ? 'text-[#a8ecff] font-semibold'
                          : 'text-[#6189a8]'
                    }`}
                    style={{ textShadow: '0 1px 5px rgba(0,0,0,0.96)' }}
                  >
                    {hud.ultimateActive
                      ? '✦ SINGULARITÉ ASTRALE'
                      : hud.ultimateDoubleTapWindow
                        ? `✦ APPUYEZ ENCORE [${spellKey}] !`
                        : hud.ultimateReady
                          ? `✦ ${ultDef.name} · [${spellKey}]×2`
                          : `Runes ${Math.floor(hud.ultimateCharge)}/3`}
                  </span>
                </div>
              )}
            </div>

            {/* Focusing channel progress hairline */}
            {hud.focusing && (
              <div className="w-[150px] h-[3px] bg-[#0c1320] overflow-hidden mt-0.5">
                <div
                  className="h-full bg-[#f4f9ff]"
                  style={{
                    transform: `scaleX(${hud.focusProgress})`,
                    transformOrigin: 'left center',
                  }}
                />
              </div>
            )}
          </div>
        </div>

        {/* TOP-RIGHT: UTILITY CONTROLS + OPTIONAL ONLINE ROOM CODE + P2 CO-OP VITALS */}
        <div className="flex flex-col items-end gap-2.5">
          <div className="flex items-center gap-2 pointer-events-auto">
            {hud.roomCode && (
              <div className="flex items-center bg-[#0a111f]/92 border border-[#4c698c] text-[11.5px] text-[#dce9f7]">
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    handleCopyRoomCode();
                  }}
                  title="Copier le code de salle"
                  className="px-2.5 py-2 font-mono-nums tracking-[0.14em] hover:text-white cursor-pointer"
                >
                  {copiedCode ? 'COPIÉ ✓' : `SALLE ${hud.roomCode}`}
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onLeaveRoom();
                  }}
                  title="Quitter la salle en ligne"
                  className="px-2 py-2 border-l border-[#344b69] text-[#a7bed7] hover:text-[#ffadb9] cursor-pointer"
                  aria-label="Quitter la salle en ligne"
                >
                  ✕
                </button>
              </div>
            )}

            <span
              className="hidden sm:inline-block font-display text-[12px] tracking-[0.14em] text-[#a7bdd6] mr-1 whitespace-nowrap"
              style={{ textShadow: '0 2px 6px rgba(0,0,0,0.95)' }}
            >
              {hud.zoneName}
              {hud.gamepadConnected ? ' · Manette' : ''}
            </span>

            <button
              type="button"
              tabIndex={-1}
              aria-label={`Ouvrir la carte d'Hallownest (${mapKey})`}
              title={`Carte (${mapKey})`}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMap();
              }}
              className="w-10 h-10 flex items-center justify-center bg-[#0c1322]/90 border border-[#3c516e] text-[#dce8f5] hover:border-[#9ebbd9] hover:text-white transition-colors cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6z" />
                <path d="M9 4v14M15 6v14" />
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.muted ? 'Activer le son (M)' : 'Couper le son (M)'}
              title="Son (M)"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-10 h-10 flex items-center justify-center bg-[#0c1322]/90 border border-[#3c516e] text-[#dce8f5] hover:border-[#9ebbd9] hover:text-white transition-colors cursor-pointer"
            >
              {hud.muted ? (
                <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <path d="M22 9l-6 6M16 9l6 6" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <path d="M15.5 8.5a5 5 0 010 7M19 5a9.5 9.5 0 010 14" />
                </svg>
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause (Échap)"
              title="Pause (Échap / P)"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              className="w-10 h-10 flex items-center justify-center bg-[#0c1322]/90 border border-[#3c516e] text-[#dce8f5] hover:border-[#9ebbd9] hover:text-white transition-colors cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            </button>
          </div>

          {/* COMPACT P2 CO-OP VITALS (Mirrored Right-Aligned) */}
          {hud.p2?.active && (
            <div className="flex items-center gap-2" data-testid="hud-p2">
              <div className="flex flex-col items-end gap-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`font-display text-[11px] tracking-[0.14em] uppercase ${
                      hud.p2.characterClass === 'archer'
                        ? 'text-[#f2b3c6]'
                        : hud.p2.characterClass === 'mage'
                          ? 'text-[#8ee0ff]'
                          : 'text-[#b7d3f0]'
                    }`}
                    style={{ textShadow: '0 2px 6px rgba(0,0,0,0.95)' }}
                  >
                    J2 ·{' '}
                    {hud.p2.characterClass === 'archer'
                      ? 'Vespera'
                      : hud.p2.characterClass === 'mage'
                        ? 'Maelis'
                        : 'Chevalier'}
                  </span>
                  {hud.p2.downed ? (
                    <span className="text-[10.5px] font-semibold tracking-[0.1em] text-[#ffadb9] uppercase">
                      À TERRE
                    </span>
                  ) : hud.p2.ultimateReady ? (
                    <span
                      className="text-[10px] font-semibold tracking-[0.1em] text-[#f5e7b8] uppercase"
                      style={{ textShadow: '0 1px 4px rgba(0,0,0,0.95)' }}
                    >
                      ✦ ULTIME
                    </span>
                  ) : null}
                </div>

                <div className="flex items-center gap-1">
                  {Array.from({ length: hud.p2.maxMasks }).map((_, idx) => (
                    <MaskIconSvg
                      key={idx}
                      filled={idx < hud.p2!.masks}
                      animState="none"
                      compact
                    />
                  ))}
                </div>

                {hud.p2.downed && hud.p2.reviveProgress > 0 && (
                  <div className="w-[100px] h-[3px] bg-[#0c1320] overflow-hidden">
                    <div
                      className="h-full bg-[#f4d8e4]"
                      style={{
                        transform: `scaleX(${hud.p2.reviveProgress})`,
                        transformOrigin: 'right center',
                      }}
                    />
                  </div>
                )}
              </div>

              <SoulVesselSvg
                soul={hud.p2.soul}
                maxSoul={hud.p2.maxSoul}
                focusing={hud.p2.focusing}
                cracked={hud.p2.downed}
                accent={accentForClass(hud.p2.characterClass)}
                idPrefix="p2"
                size={50}
              />
            </div>
          )}
        </div>
      </div>

      {/* CENTER-TOP: TRANSIENT ZONE REVEAL BANNER & RELIC TOAST */}
      <div className="flex flex-col items-center pointer-events-none">
        {hud.zoneSeq > 0 && hud.screen === 'playing' && (
          <div
            key={`zone-${hud.zoneSeq}`}
            className="animate-zone-banner flex flex-col items-center text-center"
          >
            <span
              className="font-display text-[22px] sm:text-[28px] tracking-[0.18em] text-[#eef5fc]"
              style={{ textShadow: '0 3px 16px rgba(0,0,0,0.95)' }}
            >
              {hud.zoneName}
            </span>
            <svg viewBox="0 0 280 14" className="w-[240px] h-[12px] my-1" aria-hidden="true">
              <path
                d="M8 7 L126 7 L140 2 L154 7 L272 7 M126 7 L140 12 L154 7"
                fill="none"
                stroke="#cbdced"
                strokeWidth="1.2"
                opacity="0.82"
              />
            </svg>
            <span
              className="text-[12px] tracking-[0.08em] text-[#a7bed7]"
              style={{ textShadow: '0 2px 8px rgba(0,0,0,0.95)' }}
            >
              {hud.zoneSubtitle}
            </span>
          </div>
        )}

        {hud.toastTitle && (
          <div
            key={`toast-${hud.toastSeq}`}
            className="mt-3 px-5 py-2.5 bg-[#090f1b]/95 border border-[#4c678a] text-center"
            style={{ boxShadow: '0 8px 28px rgba(0,0,0,0.65)' }}
          >
            <div className="font-display text-[15px] tracking-[0.12em] text-[#f3f8ff]">
              {hud.toastTitle}
            </div>
            {hud.toastBody && (
              <div className="text-[12px] text-[#b4c9df] mt-0.5">{hud.toastBody}</div>
            )}
          </div>
        )}
      </div>

      {/* BOTTOM REGION: DIEGETIC BENCH/NPC PROMPT OR BOSS BAR */}
      <div className="flex flex-col items-center gap-2 pb-1">
        {hud.promptText && !hud.bossActive && (
          <div className="flex items-center gap-2.5">
            <div
              className="text-[13px] tracking-[0.06em] text-[#e5effa] px-4 py-1.5 bg-[#080d18]/88 border border-[#3a506e]"
              style={{ textShadow: '0 1px 4px rgba(0,0,0,0.9)' }}
            >
              {hud.promptText}
            </div>
            {hud.restingOnBench && !hud.charmsOpen && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenCharms();
                }}
                className="pointer-events-auto px-3.5 py-1.5 bg-[#132038] border border-[#8fb2d6] hover:border-white text-[#f2f7fc] text-[13px] tracking-[0.08em] transition-colors cursor-pointer whitespace-nowrap"
              >
                Charmes [{charmsKey}]
              </button>
            )}
          </div>
        )}

        {hud.bossActive && (
          <div className="w-full max-w-[560px] flex flex-col items-center gap-1.5" data-testid="boss-hud">
            <div className="w-full flex items-baseline justify-between px-1">
              <span
                className="font-display text-[17px] tracking-[0.16em] text-[#f2f7fc]"
                style={{ textShadow: '0 2px 8px rgba(0,0,0,0.95)' }}
              >
                {hud.bossName}
              </span>
              <span
                className={`text-[12px] tracking-[0.06em] ${
                  hud.bossAccent === 'soul'
                    ? 'text-[#9bd8ff]'
                    : hud.bossAccent === 'crimson'
                      ? 'text-[#f4a4b3]'
                      : 'text-[#f7c58c]'
                }`}
                style={{ textShadow: '0 2px 6px rgba(0,0,0,0.95)' }}
              >
                {hud.bossStaggered
                  ? hud.bossAccent === 'soul'
                    ? 'Le Maître chancelle !'
                    : hud.bossAccent === 'crimson'
                      ? 'Hornet chancelle !'
                      : 'Armure brisée — Frappez le pilote !'
                  : `Phase ${hud.bossPhase} / ${hud.bossAccent === 'orange' ? 3 : 2}`}
              </span>
            </div>

            <div className="relative w-full h-[10px] bg-[#080c15] border border-[#516887] overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-[#e6edf5]/65 transition-transform duration-300"
                style={{
                  width: '100%',
                  transform: `scaleX(${ghostBossHp})`,
                  transformOrigin: 'left center',
                }}
              />
              <div
                className="absolute inset-y-0 left-0"
                style={{
                  width: '100%',
                  backgroundColor:
                    hud.bossAccent === 'soul'
                      ? '#6ec6ff'
                      : hud.bossAccent === 'crimson'
                        ? '#c93b4f'
                        : '#d96c2b',
                  transform: `scaleX(${hud.bossHpRatio})`,
                  transformOrigin: 'left center',
                }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
