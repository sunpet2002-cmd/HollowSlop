import { useState } from 'react';
import { formatKeyCode, type KeybindConfig } from '../game/keybinds';
import type { CharacterClass } from '../game/types';

type MenuTab = 'solo' | 'local' | 'online';

interface TitleOverlayProps {
  bestClearSec: number | null;
  hasSavedGame: boolean;
  p1Class: CharacterClass;
  p2Class: CharacterClass;
  roomCode: string | null;
  onlineStatus: 'offline' | 'connecting' | 'waiting' | 'connected';
  keybinds: KeybindConfig;
  onSelectCharacters: (p1: CharacterClass, p2: CharacterClass) => void;
  onStartSolo: (cls: CharacterClass) => void;
  onContinue: () => void;
  onStartLocalCoop: (p1: CharacterClass, p2: CharacterClass) => void;
  onCreateRoom: (cls: CharacterClass) => void;
  onJoinRoom: (code: string, cls: CharacterClass) => void;
}

function formatSec(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function KnightCrestSvg({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 44" className={className} aria-hidden="true">
      <path
        d="M14 18 C7 10, 11 2, 18 6 C19 10, 20 13, 22 14 C24 13, 25 10, 26 6 C33 2, 37 10, 30 18 C34 25, 30 35, 22 37 C14 35, 10 25, 14 18 Z"
        fill="#eef5fc"
        stroke="#05080f"
        strokeWidth="2.2"
      />
      <ellipse cx="18" cy="24" rx="2.5" ry="4.2" fill="#060a13" />
      <ellipse cx="26" cy="24" rx="2.5" ry="4.2" fill="#060a13" />
      <path d="M5 39 L16 32 M39 39 L28 32" stroke="#9db9d6" strokeWidth="1.4" opacity="0.7" />
    </svg>
  );
}

function ArcherCrestSvg({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 44" className={className} aria-hidden="true">
      {/* Curved Greatbow behind mask */}
      <path
        d="M35 7 C41 15, 41 29, 35 37"
        fill="none"
        stroke="#e6edf6"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path d="M35 8 L33 22 L35 36" fill="none" stroke="#e48ea6" strokeWidth="1" opacity="0.85" />
      {/* Swept antler-moth hunter mask */}
      <path
        d="M11 19 C4 12, 4 4, 11 5 C14 9, 17 12, 20 13 C23 12, 26 9, 29 5 C35 4, 34 12, 28 19 C31 25, 28 34, 20 38 C12 34, 9 25, 11 19 Z"
        fill="#f2eaf0"
        stroke="#07050c"
        strokeWidth="2.2"
      />
      {/* Crimson mantle collar */}
      <path d="M12 33 Q20 39 28 33 L30 40 L10 40 Z" fill="#8f2940" stroke="#07050c" strokeWidth="1.6" />
      {/* Slanted hunter eyes */}
      <path d="M13.5 23 L18 24.5 L15 26.8 Z" fill="#08060d" />
      <path d="M26.5 23 L22 24.5 L25 26.8 Z" fill="#08060d" />
    </svg>
  );
}

function MageCrestSvg({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 44" className={className} aria-hidden="true">
      {/* Midnight Soul Sanctum pointed cowl */}
      <path
        d="M22 3 C14 9, 9 18, 8 31 L14 39 L30 39 L36 31 C35 18, 30 9, 22 3 Z"
        fill="#19294d"
        stroke="#05080f"
        strokeWidth="2.1"
      />
      {/* Gilded trim */}
      <path
        d="M11 32 Q22 38 33 32"
        fill="none"
        stroke="#c9a96e"
        strokeWidth="1.5"
        opacity="0.88"
      />
      {/* Crescent-horned ivory scholar mask */}
      <path
        d="M14 19 C11 14, 13 9, 17 11 C18 14, 20 15, 22 15 C24 15, 26 14, 27 11 C31 9, 33 14, 30 19 C32 25, 28 33, 22 35 C16 33, 12 25, 14 19 Z"
        fill="#eef5fc"
        stroke="#05080f"
        strokeWidth="2"
      />
      {/* Mystic cyan eyes */}
      <ellipse cx="18.2" cy="24" rx="2.3" ry="3.7" fill="#060a13" />
      <ellipse cx="25.8" cy="24" rx="2.3" ry="3.7" fill="#060a13" />
      <circle cx="18.2" cy="23.4" r="1" fill="#8ce8ff" />
      <circle cx="25.8" cy="23.4" r="1" fill="#8ce8ff" />
      {/* Floating sapphire Soul Crystal */}
      <path
        d="M36 7 L39.5 12.5 L36 18 L32.5 12.5 Z"
        fill="#79dcff"
        stroke="#05080f"
        strokeWidth="1.4"
      />
      <path d="M36 9.5 L37.7 12.5 L36 15.5 L34.3 12.5 Z" fill="#e9fbff" />
    </svg>
  );
}

export function TitleOverlay({
  bestClearSec,
  hasSavedGame,
  p1Class,
  p2Class,
  roomCode,
  onlineStatus,
  keybinds,
  onSelectCharacters,
  onStartSolo,
  onContinue,
  onStartLocalCoop,
  onCreateRoom,
  onJoinRoom,
}: TitleOverlayProps) {
  const [tab, setTab] = useState<MenuTab>('solo');
  const [joinCode, setJoinCode] = useState('');
  const [showControls, setShowControls] = useState(false);

  const selectP1 = (cls: CharacterClass) => onSelectCharacters(cls, p2Class);
  const selectP2 = (cls: CharacterClass) => onSelectCharacters(p1Class, cls);

  const p1Left = formatKeyCode(keybinds.p1.left);
  const p1Right = formatKeyCode(keybinds.p1.right);
  const p1Up = formatKeyCode(keybinds.p1.up);
  const p1Down = formatKeyCode(keybinds.p1.down);
  const p1Jump = formatKeyCode(keybinds.p1.jump);
  const p1Atk = formatKeyCode(keybinds.p1.attack);
  const p1Dash = formatKeyCode(keybinds.p1.dash);
  const p1Spell = formatKeyCode(keybinds.p1.spell);
  const p1Focus = formatKeyCode(keybinds.p1.focus);

  const p2Left = formatKeyCode(keybinds.p2.left);
  const p2Right = formatKeyCode(keybinds.p2.right);
  const p2Jump = formatKeyCode(keybinds.p2.jump);
  const p2Atk = formatKeyCode(keybinds.p2.attack);
  const p2Dash = formatKeyCode(keybinds.p2.dash);
  const p2Spell = formatKeyCode(keybinds.p2.spell);
  const p2Focus = formatKeyCode(keybinds.p2.focus);

  const mapKey = formatKeyCode(keybinds.map);
  const charmsKey = formatKeyCode(keybinds.charms);

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col items-center justify-between px-4 py-5 sm:py-7 pointer-events-none"
      data-testid="title-overlay"
    >
      {/* Top Gothic Crest, Wordmark & Interactive Mode / Hero Selector */}
      <div className="flex flex-col items-center pointer-events-auto max-w-[780px] w-full">
        {/* Custom Inline SVG Emblem */}
        <svg
          viewBox="0 0 560 132"
          className="w-[310px] sm:w-[440px] h-auto overflow-visible"
          role="img"
          aria-label="Hollow Knight"
        >
          <path
            d="M44 98 C128 98, 184 85, 280 85 C376 85, 432 98, 516 98"
            fill="none"
            stroke="#c5d7ea"
            strokeWidth="1.4"
            opacity="0.72"
          />
          <path
            d="M110 107 L262 107 L280 116 L298 107 L450 107"
            fill="none"
            stroke="#8da7c4"
            strokeWidth="1.2"
            opacity="0.7"
          />
          <g transform="translate(280, 30)">
            <path
              d="M-10 -6 C-21 -18, -15 -31, -5 -26 C-3 -20, -2 -14, 0 -13 C2 -14, 3 -20, 5 -26 C15 -31, 21 -18, 10 -6 C15 4, 10 16, 0 18 C-10 16, -15 4, -10 -6 Z"
              fill="#eef5fc"
              stroke="#05080f"
              strokeWidth="2"
            />
            <ellipse cx="-4.5" cy="3" rx="2.6" ry="4.4" fill="#060a13" />
            <ellipse cx="4.5" cy="3" rx="2.6" ry="4.4" fill="#060a13" />
            <path
              d="M-24 2 L-96 2 M24 2 L96 2 M-22 -4 L-62 -10 M22 -4 L62 -10"
              stroke="#b9cee4"
              strokeWidth="1.1"
              opacity="0.65"
            />
          </g>
          <text
            x="280"
            y="80"
            textAnchor="middle"
            className="font-display"
            fill="#f4f8fd"
            stroke="#05080f"
            strokeWidth="3.5"
            paintOrder="stroke fill"
            style={{ fontSize: '38px', letterSpacing: '0.16em', fontWeight: 600 }}
          >
            HOLLOW KNIGHT
          </text>
          <text
            x="280"
            y="128"
            textAnchor="middle"
            className="font-display"
            fill="#9db6d2"
            style={{ fontSize: '11.5px', letterSpacing: '0.32em', fontWeight: 500 }}
          >
            LES CROISÉES D&apos;HALLOWNEST
          </text>
        </svg>

        {/* Carved Gothic Mode Selector Bar (Solo / 2 Joueurs Local / Co-op En Ligne) */}
        <div
          className="mt-4 flex items-center bg-[#080d18]/92 border border-[#3c5270]"
          role="tablist"
          aria-label="Mode de jeu"
          style={{ boxShadow: '0 8px 26px rgba(0, 0, 0, 0.72)' }}
        >
          {(
            [
              { id: 'solo', label: 'SOLO' },
              { id: 'local', label: '2 JOUEURS · LOCAL' },
              { id: 'online', label: 'CO-OP EN LIGNE' },
            ] as const
          ).map((item, idx) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`mode-tab-${item.id}`}
                onClick={() => setTab(item.id)}
                className={`px-4 sm:px-5 py-2 font-display text-[12px] tracking-[0.16em] transition-colors cursor-pointer whitespace-nowrap ${
                  idx > 0 ? 'border-l border-[#2c3f59]' : ''
                } ${
                  active
                    ? 'bg-[#16233a] text-[#f5f9ff] border-b-2 border-b-[#d7e6f7]'
                    : 'text-[#8ea8c6] hover:text-[#dce8f5] hover:bg-[#0e1729]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Character Selection Deck */}
        {tab !== 'local' ? (
          <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full max-w-[760px]">
            {/* Knight Card */}
            <button
              type="button"
              data-testid="select-p1-knight"
              onClick={() => selectP1('knight')}
              className={`text-left px-3 py-2.5 bg-[#090f1c]/92 border transition-colors cursor-pointer ${
                p1Class === 'knight'
                  ? 'border-[#d7e8fa] bg-[#121e33]/95'
                  : 'border-[#334863] hover:border-[#6f8cad]'
              }`}
              style={{ boxShadow: '0 8px 24px rgba(0,0,0,0.65)' }}
            >
              <div className="flex items-center gap-2.5">
                <KnightCrestSvg className="w-9 h-9 shrink-0" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-display text-[13px] tracking-[0.11em] text-[#f2f7fc] truncate">
                      LE CHEVALIER
                    </span>
                    {p1Class === 'knight' && (
                      <span className="text-[11px] text-[#9ec8f5]" aria-hidden="true">
                        ✦
                      </span>
                    )}
                  </div>
                  <div className="text-[10.5px] text-[#92acc8] truncate">
                    Aiguillon · Esprit [{p1Spell}] · Plongeon [{p1Down}+{p1Spell}]
                  </div>
                  <div className="text-[10px] text-[#cfe4fa] truncate mt-0.5">
                    ✦ Cri des Abysses (Maintenir {p1Atk})
                  </div>
                </div>
              </div>
            </button>

            {/* Archer Card */}
            <button
              type="button"
              data-testid="select-p1-archer"
              onClick={() => selectP1('archer')}
              className={`text-left px-3 py-2.5 bg-[#0e0a16]/92 border transition-colors cursor-pointer ${
                p1Class === 'archer'
                  ? 'border-[#e89fb5] bg-[#1f1224]/95'
                  : 'border-[#4b344d] hover:border-[#9e667c]'
              }`}
              style={{ boxShadow: '0 8px 24px rgba(0,0,0,0.65)' }}
            >
              <div className="flex items-center gap-2.5">
                <ArcherCrestSvg className="w-9 h-9 shrink-0" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-display text-[13px] tracking-[0.11em] text-[#faf0f4] truncate">
                      VESPERA · ARCHÈRE
                    </span>
                    {p1Class === 'archer' && (
                      <span className="text-[11px] text-[#f09bb4]" aria-hidden="true">
                        ✦
                      </span>
                    )}
                  </div>
                  <div className="text-[10.5px] text-[#caa3b3] truncate">
                    Arc 4 dir. · Éventail [{p1Spell}] · Pluie [{p1Down}+{p1Spell}]
                  </div>
                  <div className="text-[10px] text-[#f6c4d5] truncate mt-0.5">
                    ✦ Pluie de Soie (Saut + {p1Up}+{p1Spell})
                  </div>
                </div>
              </div>
            </button>

            {/* Mage Card */}
            <button
              type="button"
              data-testid="select-p1-mage"
              onClick={() => selectP1('mage')}
              className={`text-left px-3 py-2.5 bg-[#081220]/92 border transition-colors cursor-pointer ${
                p1Class === 'mage'
                  ? 'border-[#86dcff] bg-[#0f2238]/95'
                  : 'border-[#2d4a66] hover:border-[#62a9cf]'
              }`}
              style={{ boxShadow: '0 8px 24px rgba(0,0,0,0.65)' }}
            >
              <div className="flex items-center gap-2.5">
                <MageCrestSvg className="w-9 h-9 shrink-0" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-display text-[13px] tracking-[0.11em] text-[#ebf8ff] truncate">
                      MAELIS · MAGE
                    </span>
                    {p1Class === 'mage' && (
                      <span className="text-[11px] text-[#86dcff]" aria-hidden="true">
                        ✦
                      </span>
                    )}
                  </div>
                  <div className="text-[10.5px] text-[#92c6df] truncate">
                    Bâton 4 dir. · Orbes [{p1Spell}] · Nova [{p1Down}+{p1Spell}]
                  </div>
                  <div className="text-[10px] text-[#a7ecff] truncate mt-0.5">
                    ✦ Singularité Astrale ({p1Spell}×2)
                  </div>
                </div>
              </div>
            </button>
          </div>
        ) : (
          /* 2P Local Co-op Dual Character Picker */
          <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-[760px]">
            {/* J1 Picker */}
            <div
              className="px-3 py-2.5 bg-[#090f1c]/94 border border-[#445e7e]"
              style={{ boxShadow: '0 8px 24px rgba(0,0,0,0.68)' }}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-display text-[12px] tracking-[0.18em] text-[#b9d4f0]">
                  JOUEUR 1
                </span>
                <span className="text-[10.5px] font-mono-nums text-[#8aa4c2]">
                  {p1Left}/{p1Right} · {p1Jump} · {p1Atk} · {p1Spell}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  data-testid="coop-p1-knight"
                  onClick={() => selectP1('knight')}
                  className={`flex items-center gap-1 px-1.5 py-1.5 border text-[11.5px] cursor-pointer transition-colors ${
                    p1Class === 'knight'
                      ? 'border-[#dceafa] bg-[#162640] text-white'
                      : 'border-[#2c3f59] text-[#8da7c4] hover:border-[#6c89ab]'
                  }`}
                >
                  <KnightCrestSvg className="w-5 h-5 shrink-0" />
                  <span className="font-display tracking-[0.04em] truncate">Chevalier</span>
                </button>
                <button
                  type="button"
                  data-testid="coop-p1-archer"
                  onClick={() => selectP1('archer')}
                  className={`flex items-center gap-1 px-1.5 py-1.5 border text-[11.5px] cursor-pointer transition-colors ${
                    p1Class === 'archer'
                      ? 'border-[#e89fb5] bg-[#291529] text-[#fff2f6]'
                      : 'border-[#3f2c42] text-[#b493a2] hover:border-[#946277]'
                  }`}
                >
                  <ArcherCrestSvg className="w-5 h-5 shrink-0" />
                  <span className="font-display tracking-[0.04em] truncate">Vespera</span>
                </button>
                <button
                  type="button"
                  data-testid="coop-p1-mage"
                  onClick={() => selectP1('mage')}
                  className={`flex items-center gap-1 px-1.5 py-1.5 border text-[11.5px] cursor-pointer transition-colors ${
                    p1Class === 'mage'
                      ? 'border-[#86dcff] bg-[#10263f] text-[#eaf8ff]'
                      : 'border-[#2c4660] text-[#8ec1db] hover:border-[#62a9cf]'
                  }`}
                >
                  <MageCrestSvg className="w-5 h-5 shrink-0" />
                  <span className="font-display tracking-[0.04em] truncate">Maelis</span>
                </button>
              </div>
            </div>

            {/* J2 Picker */}
            <div
              className="px-3 py-2.5 bg-[#0e0a16]/94 border border-[#61425b]"
              style={{ boxShadow: '0 8px 24px rgba(0,0,0,0.68)' }}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-display text-[12px] tracking-[0.18em] text-[#f0b4c6]">
                  JOUEUR 2
                </span>
                <span className="text-[10.5px] font-mono-nums text-[#c297a8]">
                  {p2Left}/{p2Right} · {p2Jump} · {p2Atk} · {p2Spell}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  data-testid="coop-p2-knight"
                  onClick={() => selectP2('knight')}
                  className={`flex items-center gap-1 px-1.5 py-1.5 border text-[11.5px] cursor-pointer transition-colors ${
                    p2Class === 'knight'
                      ? 'border-[#dceafa] bg-[#162640] text-white'
                      : 'border-[#2c3f59] text-[#8da7c4] hover:border-[#6c89ab]'
                  }`}
                >
                  <KnightCrestSvg className="w-5 h-5 shrink-0" />
                  <span className="font-display tracking-[0.04em] truncate">Chevalier</span>
                </button>
                <button
                  type="button"
                  data-testid="coop-p2-archer"
                  onClick={() => selectP2('archer')}
                  className={`flex items-center gap-1 px-1.5 py-1.5 border text-[11.5px] cursor-pointer transition-colors ${
                    p2Class === 'archer'
                      ? 'border-[#e89fb5] bg-[#291529] text-[#fff2f6]'
                      : 'border-[#3f2c42] text-[#b493a2] hover:border-[#946277]'
                  }`}
                >
                  <ArcherCrestSvg className="w-5 h-5 shrink-0" />
                  <span className="font-display tracking-[0.04em] truncate">Vespera</span>
                </button>
                <button
                  type="button"
                  data-testid="coop-p2-mage"
                  onClick={() => selectP2('mage')}
                  className={`flex items-center gap-1 px-1.5 py-1.5 border text-[11.5px] cursor-pointer transition-colors ${
                    p2Class === 'mage'
                      ? 'border-[#86dcff] bg-[#10263f] text-[#eaf8ff]'
                      : 'border-[#2c4660] text-[#8ec1db] hover:border-[#62a9cf]'
                  }`}
                >
                  <MageCrestSvg className="w-5 h-5 shrink-0" />
                  <span className="font-display tracking-[0.04em] truncate">Maelis</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Primary Launch Actions per Tab */}
        <div className="mt-4 flex flex-col items-center gap-2.5 w-full">
          {tab === 'solo' && (
            <>
              {hasSavedGame ? (
                <>
                  <button
                    type="button"
                    data-start="true"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onContinue();
                    }}
                    className="group min-w-[240px] px-8 py-3 bg-[#0b1220]/92 border border-[#8aa6c7] hover:border-[#f2f7fc] hover:bg-[#131e33] text-[#f4f8fd] font-display text-[16px] tracking-[0.2em] transition-colors cursor-pointer whitespace-nowrap"
                    style={{ boxShadow: '0 10px 30px rgba(0, 0, 0, 0.72)' }}
                  >
                    <span className="inline-flex items-center justify-center gap-3">
                      <span className="text-[#9eb8d6] group-hover:text-white" aria-hidden="true">
                        ✦
                      </span>
                      <span>CONTINUER</span>
                      <span className="text-[#9eb8d6] group-hover:text-white" aria-hidden="true">
                        ✦
                      </span>
                    </span>
                  </button>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onStartSolo(p1Class);
                      }}
                      className="px-3.5 py-1 bg-[#070d18]/80 border border-[#2c405c]/80 hover:border-[#85a8cc] text-[12.5px] tracking-[0.11em] text-[#c5d8ec] hover:text-[#f5f9ff] transition-colors cursor-pointer"
                    >
                      Nouvelle partie
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowControls((v) => !v)}
                      className="px-3.5 py-1 bg-[#070d18]/80 border border-[#2c405c]/80 hover:border-[#85a8cc] text-[12.5px] tracking-[0.11em] text-[#c5d8ec] hover:text-[#f5f9ff] transition-colors cursor-pointer"
                    >
                      {showControls ? 'Masquer les contrôles' : 'Contrôles & Capacités'}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    data-start="true"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onStartSolo(p1Class);
                    }}
                    className="group min-w-[240px] px-8 py-3 bg-[#0b1220]/92 border border-[#8aa6c7] hover:border-[#f2f7fc] hover:bg-[#131e33] text-[#f4f8fd] font-display text-[16px] tracking-[0.2em] transition-colors cursor-pointer whitespace-nowrap"
                    style={{ boxShadow: '0 10px 30px rgba(0, 0, 0, 0.72)' }}
                  >
                    <span className="inline-flex items-center justify-center gap-3">
                      <span className="text-[#9eb8d6] group-hover:text-white" aria-hidden="true">
                        ✦
                      </span>
                      <span>JOUER EN SOLO</span>
                      <span className="text-[#9eb8d6] group-hover:text-white" aria-hidden="true">
                        ✦
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowControls((v) => !v)}
                    className="px-4 py-1 bg-[#070d18]/80 border border-[#2c405c]/80 hover:border-[#85a8cc] text-[12.5px] tracking-[0.11em] text-[#c5d8ec] hover:text-[#f5f9ff] transition-colors cursor-pointer"
                  >
                    {showControls ? 'Masquer les contrôles' : 'Contrôles & Capacités'}
                  </button>
                </>
              )}
            </>
          )}

          {tab === 'local' && (
            <>
              <button
                type="button"
                data-testid="start-local-coop"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onStartLocalCoop(p1Class, p2Class);
                }}
                className="group min-w-[270px] px-8 py-3 bg-[#12192c]/95 border border-[#b6cde6] hover:border-white hover:bg-[#1a2640] text-[#f5f9ff] font-display text-[16px] tracking-[0.18em] transition-colors cursor-pointer whitespace-nowrap"
                style={{ boxShadow: '0 10px 30px rgba(0, 0, 0, 0.75)' }}
              >
                <span className="inline-flex items-center justify-center gap-3">
                  <span className="text-[#e89fb5]" aria-hidden="true">
                    ✦
                  </span>
                  <span>LANCER À DEUX</span>
                  <span className="text-[#9ec8f5]" aria-hidden="true">
                    ✦
                  </span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setShowControls((v) => !v)}
                className="px-4 py-1 bg-[#070d18]/80 border border-[#2c405c]/80 hover:border-[#85a8cc] text-[12.5px] tracking-[0.11em] text-[#c5d8ec] hover:text-[#f5f9ff] transition-colors cursor-pointer"
              >
                {showControls ? 'Masquer les touches 2J' : 'Voir toutes les touches 2 Joueurs'}
              </button>
            </>
          )}

          {tab === 'online' && (
            <div className="flex flex-col sm:flex-row items-center gap-3">
              <button
                type="button"
                data-testid="create-online-room"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onCreateRoom(p1Class);
                }}
                className="px-6 py-2.5 bg-[#0e192e]/95 border border-[#95b4d6] hover:border-white hover:bg-[#162744] text-[#f4f8fd] font-display text-[14px] tracking-[0.16em] transition-colors cursor-pointer whitespace-nowrap"
                style={{ boxShadow: '0 8px 26px rgba(0, 0, 0, 0.72)' }}
              >
                ✦ CRÉER UNE SALLE
              </button>

              <span className="text-[#6982a0] text-[12px] tracking-[0.12em]">OU</span>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = joinCode.trim().toUpperCase();
                  if (clean.length === 4) {
                    onJoinRoom(clean, p1Class);
                  }
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  maxLength={4}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  placeholder="CODE"
                  aria-label="Code de salle à 4 caractères"
                  data-testid="join-room-input"
                  className="w-[96px] px-3 py-2.5 bg-[#080d18]/95 border border-[#4a6484] focus:border-[#d7e8fa] outline-none text-center font-mono-nums text-[15px] tracking-[0.22em] text-[#f4f8fd] uppercase"
                />
                <button
                  type="submit"
                  disabled={joinCode.trim().length < 4}
                  data-testid="join-online-room"
                  className="px-5 py-2.5 bg-[#1a1324]/95 border border-[#c48299] hover:border-[#f8d0dd] disabled:opacity-45 disabled:cursor-not-allowed text-[#faf0f4] font-display text-[13px] tracking-[0.16em] transition-colors cursor-pointer whitespace-nowrap"
                >
                  REJOINDRE
                </button>
              </form>
            </div>
          )}

          {tab === 'online' && onlineStatus !== 'offline' && (
            <div
              className="text-[12px] text-[#b4cde8] tracking-[0.08em]"
              style={{ textShadow: '0 1px 6px rgba(0,0,0,0.95)' }}
            >
              {onlineStatus === 'connecting' && 'Connexion au serveur Hallownest...'}
              {onlineStatus === 'waiting' && roomCode && `Salle ${roomCode} prête — En attente du joueur 2...`}
              {onlineStatus === 'connected' && roomCode && `Connecté à la salle ${roomCode}`}
            </div>
          )}

          {bestClearSec !== null && (
            <div
              className="text-[11.5px] text-[#92acc9] font-mono-nums tracking-[0.06em]"
              style={{ textShadow: '0 1px 6px rgba(0,0,0,0.95)' }}
            >
              Meilleur temps · {formatSec(bestClearSec)}
            </div>
          )}
        </div>

        {/* Optional concise Controls panel when toggled */}
        {showControls && (
          <div
            className="mt-3 w-full max-w-[660px] bg-[#090f1b]/95 border border-[#3e5573] px-5 py-3.5 grid grid-cols-2 gap-x-6 gap-y-1.5 text-[12px] text-[#d5e3f2]"
            style={{ boxShadow: '0 12px 36px rgba(0,0,0,0.78)' }}
          >
            {tab === 'local' ? (
              <>
                <div className="col-span-2 font-display text-[11px] tracking-[0.18em] text-[#9ec4ea] border-b border-[#263850] pb-1 mb-0.5">
                  CLAVIER PARTAGÉ (MODIFIABLE DANS PAUSE · ÉCHAP)
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#8ea9c7]">J1 Déplacer / Saut</span>
                  <span className="font-mono-nums text-[#f2f7fc]">
                    {p1Left} {p1Right} / {p1Jump}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#c99cb0]">J2 Déplacer / Saut</span>
                  <span className="font-mono-nums text-[#faf0f4]">
                    {p2Left} {p2Right} / {p2Jump}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#8ea9c7]">J1 Attaque / Ruée</span>
                  <span className="font-mono-nums text-[#f2f7fc]">
                    {p1Atk} / {p1Dash}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#c99cb0]">J2 Attaque / Ruée</span>
                  <span className="font-mono-nums text-[#faf0f4]">
                    {p2Atk} / {p2Dash}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#8ea9c7]">J1 Sort / Soin</span>
                  <span className="font-mono-nums text-[#f2f7fc]">
                    {p1Spell} ({p1Down}+{p1Spell}) / {p1Focus}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#c99cb0]">J2 Sort / Soin</span>
                  <span className="font-mono-nums text-[#faf0f4]">
                    {p2Spell} (↓+{p2Spell}) / {p2Focus}
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="flex justify-between gap-2">
                  <span className="text-[#8ea9c7]">Déplacer / Saut</span>
                  <span className="font-mono-nums text-[#f2f7fc]">
                    {p1Left} {p1Right} · {p1Jump}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#8ea9c7]">Attaque (4 dir.)</span>
                  <span className="font-mono-nums text-[#f2f7fc]">Clic G / {p1Atk}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#8ea9c7]">Ruée / Soin</span>
                  <span className="font-mono-nums text-[#f2f7fc]">
                    {p1Dash} / Maintenir {p1Focus}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#8ea9c7]">Sort / Spécial Bas</span>
                  <span className="font-mono-nums text-[#f2f7fc]">
                    {p1Spell} / {p1Down} + {p1Spell}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#8ea9c7]">Archère &amp; Mage (air)</span>
                  <span className="font-mono-nums text-[#a7e6ff]">{p1Down} + Tir = Impulsion</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#8ea9c7]">Carte / Banc / Charmes</span>
                  <span className="font-mono-nums text-[#f2f7fc]">
                    {mapKey} / {p1Up} / {charmsKey}
                  </span>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Bottom safe margin: Flat borderless single-line control hint */}
      <div
        className="text-center text-[11.5px] tracking-[0.06em] text-[#a2b9d2] max-w-full truncate"
        style={{ textShadow: '0 2px 8px rgba(0, 0, 0, 0.96)' }}
      >
        {tab === 'local'
          ? `J1 : ${p1Left}${p1Right} · ${p1Jump} · ${p1Atk} · ${p1Dash} · ${p1Spell} · ${p1Focus}  |  J2 : ${p2Left}${p2Right} · ${p2Jump} · ${p2Atk} · ${p2Dash} · ${p2Spell} · ${p2Focus}  |  Échap pour modifier`
          : `${p1Left}${p1Right} Déplacer · ${p1Jump} Double Saut · Clic / ${p1Atk} Attaquer · ${p1Dash} Ruée · ${p1Spell} Sort · ${p1Focus} Soin · ${mapKey} Carte · Échap Commandes`}
      </div>
    </div>
  );
}
