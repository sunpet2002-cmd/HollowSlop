import { WORLD_ZONES } from '../game/levelData';
import { CHARM_CATALOG, CHARM_ORDER, SLY_SHOP_ITEMS, getUsedNotches } from '../game/systems';
import type { CharmId, HudSnapshot } from '../game/types';

interface WorldModalsProps {
  hud: HudSnapshot;
  onCloseOverlays: () => void;
  onToggleCharm: (charmId: CharmId) => void;
  onBuyShopItem: (itemId: string) => void;
  onAdvanceDialogue: () => void;
}

const BENCH_MARKERS = [
  { id: 'bench_dirtmouth', label: 'Banc · Dirtmouth', x: 210, zoneId: 'dirtmouth_pass' },
  { id: 'bench_sanctum', label: 'Banc · Sanctuaire', x: 3560, zoneId: 'pilgrim_sanctum' },
  { id: 'bench_greenpath', label: 'Banc · Vertchemin', x: 5260, zoneId: 'greenpath' },
  { id: 'bench_city', label: 'Banc · Cité des Larmes', x: 8420, zoneId: 'city_of_tears' },
];

function CharmEmblemSvg({ charmId, accent, locked }: { charmId: CharmId; accent: string; locked: boolean }) {
  const stroke = locked ? '#4a5c73' : accent;
  const fill = locked ? '#111826' : '#162236';

  return (
    <svg viewBox="0 0 40 40" className="w-9 h-9 shrink-0" aria-hidden="true">
      <circle cx="20" cy="20" r="17" fill={fill} stroke={stroke} strokeWidth="2" />
      <circle cx="20" cy="20" r="13" fill="none" stroke={stroke} strokeWidth="0.9" opacity="0.55" />
      {charmId === 'soul_catcher' && (
        <>
          <circle cx="20" cy="20" r="7" fill={locked ? '#28364a' : '#eaf4ff'} />
          <ellipse cx="17.5" cy="19.5" rx="1.6" ry="2.6" fill="#070b14" />
          <ellipse cx="22.5" cy="19.5" rx="1.6" ry="2.6" fill="#070b14" />
        </>
      )}
      {charmId === 'mark_of_pride' && (
        <path
          d="M12 27 L20 9 L28 27 L20 22 Z M15 16 L11 11 M25 16 L29 11"
          fill={locked ? 'none' : accent}
          stroke={stroke}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      )}
      {charmId === 'shaman_stone' && (
        <path
          d="M20 9 L28 20 L20 31 L12 20 Z M16 20 L24 20"
          fill={locked ? 'none' : '#263a57'}
          stroke={stroke}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      )}
      {charmId === 'fragile_heart' && (
        <path
          d="M20 29 C13 24, 10 18.5, 13.5 14 C16 11.5, 19 13.5, 20 15.8 C21 13.5, 24 11.5, 26.5 14 C30 18.5, 27 24, 20 29 Z"
          fill={locked ? 'none' : '#4a2b20'}
          stroke={stroke}
          strokeWidth="1.8"
        />
      )}
      {charmId === 'sprintmaster' && (
        <path
          d="M11 24 L21 12 L20 19 L29 16 L19 28 L20 21 Z"
          fill={locked ? 'none' : accent}
          stroke={stroke}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )}
      {charmId === 'thorns_of_agony' && (
        <path
          d="M12 20 C14 13, 26 13, 28 20 C26 27, 14 27, 12 20 Z M14 14 L10 10 M26 14 L30 10 M14 26 L10 30 M26 26 L30 30"
          fill="none"
          stroke={stroke}
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

function CorniferMapModal({ hud, onClose }: { hud: HudSnapshot; onClose: () => void }) {
  const visitedSet = new Set(hud.visitedZones);
  const benchSet = new Set(hud.discoveredBenches);
  const worldW = Math.max(1, hud.worldWidth);
  const mapX = (wx: number) => 24 + (wx / worldW) * 712;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#04070e]/84 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Carte d'Hallownest"
      data-testid="cornifer-map-modal"
    >
      <div
        className="w-full max-w-[820px] bg-[#0b101b] border border-[#5a7394] px-6 py-6 flex flex-col gap-4"
        style={{ boxShadow: '0 24px 72px rgba(0,0,0,0.88)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-[#25354c] pb-3">
          <div>
            <h2 className="font-display text-[22px] tracking-[0.16em] text-[#f2f7fc]">
              CARTE D&apos;HALLOWNEST
            </h2>
            <p className="text-[12px] text-[#98b2ce] mt-0.5">
              Croquis à la plume de Cornifer · {hud.visitedZones.length}/{WORLD_ZONES.length} zones explorées
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la carte (Tab)"
            className="px-4 py-2 bg-[#131e33] border border-[#5a7394] hover:border-[#e6f0fa] text-[13px] tracking-[0.08em] text-[#e8f1fa] transition-colors cursor-pointer whitespace-nowrap"
          >
            Fermer [Tab]
          </button>
        </div>

        {/* Hand-drawn Cornifer Cavern Cartography SVG */}
        <div className="w-full bg-[#0d1320] border border-[#2c3f59] p-3">
          <svg
            viewBox="0 0 760 250"
            className="w-full h-auto block"
            role="img"
            aria-label="Plan des zones souterraines d'Hallownest"
          >
            {/* Subtle parchment ink grid lines */}
            <path
              d="M24 140 L736 140 M24 88 L736 88 M24 192 L736 192"
              stroke="#1b283d"
              strokeWidth="1"
              strokeDasharray="4 6"
            />

            {/* Interconnecting horizontal passage corridor line + vertical shaft up to Montée des Éboulis */}
            <path
              d="M36 144 L724 144"
              stroke="#3a4f6d"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d={`M${mapX(1640)} 104 L${mapX(1640)} 62`}
              stroke="#5b7699"
              strokeWidth="5"
              strokeLinecap="round"
            />

            {/* Zone Chambers */}
            {(() => {
              let horizIdx = 0;
              return WORLD_ZONES.map((z) => {
                const visited = visitedSet.has(z.id);
                const isVerticalShaft = z.id === 'boulder_ascent';
                const rowParity = isVerticalShaft ? 0 : horizIdx++ % 2;
                const x1 = mapX(z.xMin);
                const x2 = mapX(z.xMax);
                const w = Math.max(24, x2 - x1 - 4);
                const y = isVerticalShaft ? 24 : rowParity === 0 ? 100 : 110;
                const h = isVerticalShaft
                  ? 56
                  : z.id === 'false_knight_arena' || z.id === 'hornet_glade' || z.id === 'soul_sanctum'
                    ? 76
                    : 64;
                const fill = !visited
                  ? '#0f1624'
                  : isVerticalShaft
                    ? '#212940'
                    : z.biome === 'greenpath'
                      ? '#123129'
                      : z.biome === 'city_of_tears'
                        ? z.id === 'soul_sanctum'
                          ? '#1d1d42'
                          : '#14223d'
                        : z.id === 'false_knight_arena'
                          ? '#231b2c'
                          : '#18253a';
                const stroke = !visited
                  ? '#273549'
                  : isVerticalShaft
                    ? '#e6b877'
                    : z.biome === 'greenpath'
                      ? '#57b88d'
                      : z.biome === 'city_of_tears'
                        ? z.id === 'soul_sanctum'
                          ? '#76c8ff'
                          : '#5e96dc'
                        : z.id === 'false_knight_arena'
                          ? '#d98a52'
                          : '#8db0d4';

                return (
                  <g key={z.id}>
                    <rect
                      x={x1 + 2}
                      y={y}
                      width={w}
                      height={h}
                      rx="3"
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={hud.zoneId === z.id ? 2.4 : 1.3}
                      strokeDasharray={visited ? undefined : '4 4'}
                    />
                    {isVerticalShaft && visited && (
                      <path
                        d={`M${x1 + w - 10} ${y + 14} L${x1 + 12} ${y + 24} L${x1 + w - 10} ${y + 36} L${x1 + 12} ${y + 46}`}
                        fill="none"
                        stroke="rgba(230, 184, 119, 0.5)"
                        strokeWidth="1.4"
                        strokeLinecap="round"
                      />
                    )}
                    <text
                      x={x1 + 2 + w * 0.5}
                      y={isVerticalShaft ? 16 : rowParity === 0 ? 92 : 202}
                      textAnchor="middle"
                      fill={visited ? '#dce8f5' : '#536782'}
                      style={{ fontSize: '9.5px', letterSpacing: '0.04em' }}
                    >
                      {visited ? z.name : 'Zone inconnue'}
                    </text>
                  </g>
                );
              });
            })()}

            {/* Sly's Shop marker in Dirtmouth */}
            <g transform={`translate(${mapX(392)}, 152)`}>
              <polygon points="0,-7 6,0 0,7 -6,0" fill="#e5c16c" stroke="#060911" strokeWidth="1.2" />
            </g>

            {/* Bench markers */}
            {BENCH_MARKERS.map((b) => {
              const known = benchSet.has(b.id) || visitedSet.has(b.zoneId);
              if (!known) return null;
              const bx = mapX(b.x);
              return (
                <g key={b.id} transform={`translate(${bx}, 142)`}>
                  <rect x="-6" y="-4" width="12" height="8" rx="1.5" fill="#d9e7f5" stroke="#060911" strokeWidth="1.2" />
                  <line x1="-4" y1="0" x2="4" y2="0" stroke="#18263b" strokeWidth="1.4" />
                </g>
              );
            })}

            {/* False Knight Boss Marker */}
            {visitedSet.has('false_knight_arena') && (
              <g transform={`translate(${mapX(4220)}, 140)`}>
                <circle
                  cx="0"
                  cy="0"
                  r="8"
                  fill={hud.falseKnightDefeated ? '#1b2636' : '#d96c2b'}
                  stroke="#f4f8fd"
                  strokeWidth="1.4"
                />
                {hud.falseKnightDefeated && (
                  <path d="M-5 -5 L5 5 M5 -5 L-5 5" stroke="#89a6c7" strokeWidth="1.6" />
                )}
              </g>
            )}

            {/* Hornet Boss Marker */}
            {visitedSet.has('hornet_glade') && (
              <g transform={`translate(${mapX(6460)}, 140)`}>
                <circle
                  cx="0"
                  cy="0"
                  r="8"
                  fill={hud.hornetDefeated ? '#1b2636' : '#c93b4f'}
                  stroke="#f4f8fd"
                  strokeWidth="1.4"
                />
                {hud.hornetDefeated && (
                  <path d="M-5 -5 L5 5 M5 -5 L-5 5" stroke="#89a6c7" strokeWidth="1.6" />
                )}
              </g>
            )}

            {/* Soul Master Boss Marker */}
            {visitedSet.has('soul_sanctum') && (
              <g transform={`translate(${mapX(9755)}, 140)`}>
                <circle
                  cx="0"
                  cy="0"
                  r="8"
                  fill={hud.soulMasterDefeated ? '#1b2636' : '#58b4f7'}
                  stroke="#f4f8fd"
                  strokeWidth="1.4"
                />
                {hud.soulMasterDefeated && (
                  <path d="M-5 -5 L5 5 M5 -5 L-5 5" stroke="#89a6c7" strokeWidth="1.6" />
                )}
              </g>
            )}

            {/* Active Shade Marker */}
            {hud.shadeActive && (
              <g transform={`translate(${mapX(hud.shadeX)}, 120)`}>
                <circle cx="0" cy="0" r="8" fill="#070a12" stroke="#dce8f5" strokeWidth="1.6" />
                <circle cx="-2.5" cy="-1" r="1.4" fill="#ffffff" />
                <circle cx="2.5" cy="-1" r="1.4" fill="#ffffff" />
              </g>
            )}

            {/* Live Knight Horned Crest Position */}
            <g
              transform={`translate(${mapX(hud.playerX)}, ${
                hud.zoneId === 'boulder_ascent'
                  ? 72 + Math.max(-44, Math.min(0, (hud.playerY / 1200) * 44))
                  : 136
              })`}
            >
              <path
                d="M-6 -4 C-11 -11, -7 -16, -2 -13 C-1 -10, 0 -8, 0 -8 C0 -8, 1 -10, 2 -13 C7 -16, 11 -11, 6 -4 C8 2, 5 8, 0 9 C-5 8, -8 2, -6 -4 Z"
                fill="#ffffff"
                stroke="#060911"
                strokeWidth="1.8"
              />
              <circle cx="-2.3" cy="1" r="1.3" fill="#060911" />
              <circle cx="2.3" cy="1" r="1.3" fill="#060911" />
            </g>
          </svg>
        </div>

        {/* Clean Unboxed Legend & Current Zone Summary */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#a7bed7]">
          <div className="flex flex-wrap items-center gap-4">
            <span>Position actuelle : <strong className="text-[#f2f7fc]">{hud.zoneName}</strong></span>
            <span aria-hidden="true" className="text-[#4a607a]">·</span>
            <span>Bancs découverts : <strong className="font-mono-nums text-[#f2f7fc]">{hud.discoveredBenches.length}/4</strong></span>
            {hud.shadeActive && (
              <>
                <span aria-hidden="true" className="text-[#4a607a]">·</span>
                <span className="text-[#f7c58c]">Ombre active ({hud.shadeGeo} Geo retenus)</span>
              </>
            )}
          </div>
          <div className="text-[#8ba6c4]">
            Losange doré : Boutique de Sly · Carré ivoire : Banc · Cercle : Boss
          </div>
        </div>
      </div>
    </div>
  );
}

function BenchCharmsModal({
  hud,
  onToggleCharm,
  onClose,
}: {
  hud: HudSnapshot;
  onToggleCharm: (charmId: CharmId) => void;
  onClose: () => void;
}) {
  const usedNotches = getUsedNotches(hud.equippedCharms);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#04070e]/84 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Charmes au banc"
      data-testid="bench-charms-modal"
    >
      <div
        className="w-full max-w-[660px] bg-[#0b101b] border border-[#5a7394] px-6 py-6 flex flex-col gap-5"
        style={{ boxShadow: '0 24px 72px rgba(0,0,0,0.88)' }}
      >
        {/* Header & Notch Budget */}
        <div className="flex items-start justify-between gap-4 border-b border-[#25354c] pb-3.5">
          <div>
            <h2 className="font-display text-[22px] tracking-[0.16em] text-[#f2f7fc]">
              CHARMES DU CHEVALIER
            </h2>
            <p className="text-[12px] text-[#98b2ce] mt-0.5">
              Équipez vos charmes pendant le repos sur un banc. Vos modifications sont sauvegardées automatiquement.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer les Charmes"
            className="px-4 py-2 bg-[#131e33] border border-[#5a7394] hover:border-[#e6f0fa] text-[13px] tracking-[0.08em] text-[#e8f1fa] transition-colors cursor-pointer whitespace-nowrap"
          >
            Fermer [Échap]
          </button>
        </div>

        {/* Notch Sockets Row */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-[12px] tracking-[0.1em] uppercase text-[#8ea9c7]">
              Encoches utilisées
            </span>
            <span className="font-mono-nums text-[15px] font-semibold text-[#f3f8ff]" data-testid="notches-readout">
              {usedNotches} / {hud.maxNotches}
            </span>
          </div>
          <div className="flex items-center gap-2" aria-hidden="true">
            {Array.from({ length: hud.maxNotches }).map((_, idx) => {
              const filled = idx < usedNotches;
              return (
                <span
                  key={idx}
                  className={`w-4 h-4 rounded-full border ${
                    filled
                      ? 'bg-[#e6f2ff] border-[#ffffff]'
                      : 'bg-[#0e1626] border-[#4e6685]'
                  }`}
                />
              );
            })}
          </div>
        </div>

        {/* 6 Charms Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {CHARM_ORDER.map((charmId) => {
            const def = CHARM_CATALOG[charmId];
            const unlocked = hud.unlockedCharms.includes(charmId);
            const equipped = hud.equippedCharms.includes(charmId);
            const canAffordNotch = equipped || usedNotches + def.cost <= hud.maxNotches;

            return (
              <button
                key={charmId}
                type="button"
                disabled={!unlocked || (!equipped && !canAffordNotch)}
                onClick={() => onToggleCharm(charmId)}
                aria-pressed={equipped}
                className={`text-left p-3.5 border transition-colors flex items-start gap-3 ${
                  !unlocked
                    ? 'bg-[#090e18] border-[#1f2c40] opacity-55 cursor-not-allowed'
                    : equipped
                      ? 'bg-[#15243b] border-[#a8c8ea] cursor-pointer'
                      : canAffordNotch
                        ? 'bg-[#0d1524] border-[#334863] hover:border-[#7c9bbf] cursor-pointer'
                        : 'bg-[#0a101b] border-[#26344a] opacity-65 cursor-not-allowed'
                }`}
              >
                <CharmEmblemSvg charmId={charmId} accent={def.accent} locked={!unlocked} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-[14px] tracking-[0.06em] text-[#f2f7fc] truncate">
                      {def.name}
                    </span>
                    <span className="font-mono-nums text-[11px] text-[#9eb8d6] shrink-0">
                      {def.cost} {def.cost > 1 ? 'enc.' : 'enc.'}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#9eb5ce] mt-1 leading-snug">
                    {unlocked ? def.description : 'Verrouillé · À trouver en explorant ou chez Sly.'}
                  </p>
                  <div className="mt-1.5 text-[11px] tracking-[0.08em] uppercase">
                    {!unlocked ? (
                      <span className="text-[#5e748f]">Non débloqué</span>
                    ) : equipped ? (
                      <span className="text-[#e8f4ff] font-semibold">Équipé · Cliquer pour retirer</span>
                    ) : canAffordNotch ? (
                      <span className="text-[#9ec2e6]">Disponible · Cliquer pour équiper</span>
                    ) : (
                      <span className="text-[#c98b62]">Encoches insuffisantes</span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function SlyShopModal({
  hud,
  onBuyShopItem,
  onClose,
}: {
  hud: HudSnapshot;
  onBuyShopItem: (itemId: string) => void;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#04070e]/84 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Boutique de Sly"
      data-testid="sly-shop-modal"
    >
      <div
        className="w-full max-w-[620px] bg-[#0b101b] border border-[#5a7394] px-6 py-6 flex flex-col gap-4"
        style={{ boxShadow: '0 24px 72px rgba(0,0,0,0.88)' }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#25354c] pb-3.5">
          <div>
            <h2 className="font-display text-[22px] tracking-[0.16em] text-[#f2f7fc]">
              BOUTIQUE DE SLY
            </h2>
            <p className="text-[12px] text-[#98b2ce] mt-0.5">
              « Patamas Geo ! Des charmes rares et des encoches pour survivre dans Hallownest. »
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right">
              <div className="text-[10px] tracking-[0.12em] uppercase text-[#88a3c2]">Vos Geo</div>
              <div className="font-mono-nums text-[19px] font-semibold text-[#f3f8ff]" data-testid="shop-geo-balance">
                {hud.geo}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer la boutique de Sly"
              className="px-4 py-2 bg-[#131e33] border border-[#5a7394] hover:border-[#e6f0fa] text-[13px] tracking-[0.08em] text-[#e8f1fa] transition-colors cursor-pointer whitespace-nowrap"
            >
              Quitter [Échap]
            </button>
          </div>
        </div>

        {/* Shop Item List */}
        <div className="flex flex-col gap-2.5">
          {SLY_SHOP_ITEMS.map((item) => {
            const owned = hud.purchasedShopIds.includes(item.id);
            const canAfford = hud.geo >= item.price;

            return (
              <div
                key={item.id}
                className={`p-3.5 border flex items-center justify-between gap-4 ${
                  owned
                    ? 'bg-[#090e18] border-[#213044] opacity-75'
                    : 'bg-[#0e1626] border-[#334863]'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-display text-[15px] tracking-[0.08em] text-[#f2f7fc]">
                    {item.name}
                  </div>
                  <div className="text-[12px] text-[#9db4cd] mt-0.5">{item.description}</div>
                </div>

                <button
                  type="button"
                  disabled={owned || !canAfford}
                  onClick={() => onBuyShopItem(item.id)}
                  className={`px-4 py-2 text-[13px] font-mono-nums tracking-[0.04em] border transition-colors shrink-0 whitespace-nowrap ${
                    owned
                      ? 'bg-[#0c1320] border-[#2d4059] text-[#7c97b5] cursor-default'
                      : canAfford
                        ? 'bg-[#162742] border-[#96b8de] hover:bg-[#1f3659] hover:border-white text-[#f4f9ff] cursor-pointer'
                        : 'bg-[#0c121e] border-[#2b394d] text-[#6d7f96] cursor-not-allowed'
                  }`}
                >
                  {owned ? 'Possédé' : `Acheter · ${item.price} Geo`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function DialogueOverlay({
  speaker,
  text,
  onAdvance,
}: {
  speaker: string;
  text: string;
  onAdvance: () => void;
}) {
  return (
    <div
      className="fixed inset-x-0 bottom-6 z-40 flex justify-center px-4 pointer-events-none"
      role="dialog"
      aria-modal="false"
      aria-label={`Dialogue avec ${speaker}`}
      data-testid="npc-dialogue"
    >
      <div
        className="pointer-events-auto w-full max-w-[660px] bg-[#090e19]/96 border border-[#5a7394] px-6 py-5 flex flex-col gap-2.5"
        style={{ boxShadow: '0 18px 54px rgba(0,0,0,0.85)' }}
      >
        <div className="flex items-center justify-between gap-4 border-b border-[#24344b] pb-2">
          <span className="font-display text-[16px] tracking-[0.14em] text-[#f2f7fc]">
            {speaker}
          </span>
          <button
            type="button"
            onClick={onAdvance}
            className="text-[12px] tracking-[0.08em] text-[#a7c4e3] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            Continuer [Espace]
          </button>
        </div>
        <p className="text-[14px] leading-relaxed text-[#dce8f5]">{text}</p>
      </div>
    </div>
  );
}

export function WorldModals({
  hud,
  onCloseOverlays,
  onToggleCharm,
  onBuyShopItem,
  onAdvanceDialogue,
}: WorldModalsProps) {
  if (hud.screen !== 'playing') return null;

  if (hud.mapOpen) {
    return <CorniferMapModal hud={hud} onClose={onCloseOverlays} />;
  }
  if (hud.charmsOpen) {
    return (
      <BenchCharmsModal
        hud={hud}
        onToggleCharm={onToggleCharm}
        onClose={onCloseOverlays}
      />
    );
  }
  if (hud.shopOpen) {
    return (
      <SlyShopModal
        hud={hud}
        onBuyShopItem={onBuyShopItem}
        onClose={onCloseOverlays}
      />
    );
  }
  if (hud.dialogue) {
    return (
      <DialogueOverlay
        speaker={hud.dialogue.speaker}
        text={hud.dialogue.text}
        onAdvance={onAdvanceDialogue}
      />
    );
  }
  return null;
}
