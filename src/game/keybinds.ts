export type ControlAction =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'jump'
  | 'attack'
  | 'dash'
  | 'spell'
  | 'focus';

export interface PlayerKeybinds {
  left: string;
  right: string;
  up: string;
  down: string;
  jump: string;
  attack: string;
  dash: string;
  spell: string;
  focus: string;
}

export interface KeybindConfig {
  p1: PlayerKeybinds;
  p2: PlayerKeybinds;
  map: string;
  charms: string;
}

export const KEYBIND_STORAGE_KEY = 'hallownest_keybinds_v1';

export const DEFAULT_KEYBINDS: KeybindConfig = {
  p1: {
    left: 'KeyA',
    right: 'KeyD',
    up: 'KeyW',
    down: 'KeyS',
    jump: 'Space',
    attack: 'KeyJ',
    dash: 'ShiftLeft',
    spell: 'KeyE',
    focus: 'KeyF',
  },
  p2: {
    left: 'ArrowLeft',
    right: 'ArrowRight',
    up: 'ArrowUp',
    down: 'ArrowDown',
    jump: 'ShiftRight',
    attack: 'Enter',
    dash: 'KeyL',
    spell: 'KeyO',
    focus: 'KeyI',
  },
  map: 'Tab',
  charms: 'KeyC',
};

export const ACTION_LABELS: Record<ControlAction, string> = {
  left: 'Aller à gauche',
  right: 'Aller à droite',
  up: 'Haut / Interagir',
  down: 'Bas',
  jump: 'Saut / Double saut',
  attack: 'Attaque principale',
  dash: 'Ruée',
  spell: 'Sort (et ↓ + Sort)',
  focus: 'Soin (Maintenir)',
};

export function cloneKeybinds(cfg: KeybindConfig): KeybindConfig {
  return {
    p1: { ...cfg.p1 },
    p2: { ...cfg.p2 },
    map: cfg.map,
    charms: cfg.charms,
  };
}

export function parseKeybinds(raw: string | null): KeybindConfig {
  if (!raw) return cloneKeybinds(DEFAULT_KEYBINDS);
  try {
    const parsed = JSON.parse(raw) as Partial<KeybindConfig>;
    const mergePlayer = (
      base: PlayerKeybinds,
      inc?: Partial<PlayerKeybinds>
    ): PlayerKeybinds => ({
      left: typeof inc?.left === 'string' && inc.left ? inc.left : base.left,
      right: typeof inc?.right === 'string' && inc.right ? inc.right : base.right,
      up: typeof inc?.up === 'string' && inc.up ? inc.up : base.up,
      down: typeof inc?.down === 'string' && inc.down ? inc.down : base.down,
      jump: typeof inc?.jump === 'string' && inc.jump ? inc.jump : base.jump,
      attack: typeof inc?.attack === 'string' && inc.attack ? inc.attack : base.attack,
      dash: typeof inc?.dash === 'string' && inc.dash ? inc.dash : base.dash,
      spell: typeof inc?.spell === 'string' && inc.spell ? inc.spell : base.spell,
      focus: typeof inc?.focus === 'string' && inc.focus ? inc.focus : base.focus,
    });
    return {
      p1: mergePlayer(DEFAULT_KEYBINDS.p1, parsed.p1),
      p2: mergePlayer(DEFAULT_KEYBINDS.p2, parsed.p2),
      map: typeof parsed.map === 'string' && parsed.map ? parsed.map : DEFAULT_KEYBINDS.map,
      charms:
        typeof parsed.charms === 'string' && parsed.charms ? parsed.charms : DEFAULT_KEYBINDS.charms,
    };
  } catch {
    return cloneKeybinds(DEFAULT_KEYBINDS);
  }
}

export function loadKeybinds(): KeybindConfig {
  if (typeof window === 'undefined') return cloneKeybinds(DEFAULT_KEYBINDS);
  try {
    return parseKeybinds(window.localStorage.getItem(KEYBIND_STORAGE_KEY));
  } catch {
    return cloneKeybinds(DEFAULT_KEYBINDS);
  }
}

export function saveKeybinds(cfg: KeybindConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(KEYBIND_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Formats a physical KeyboardEvent.code into a clean French AZERTY-friendly key label.
 */
export function formatKeyCode(code: string): string {
  const specials: Record<string, string> = {
    Space: 'Espace',
    ShiftLeft: 'Shift G',
    ShiftRight: 'Shift D',
    ControlLeft: 'Ctrl G',
    ControlRight: 'Ctrl D',
    AltLeft: 'Alt G',
    AltRight: 'Alt D',
    ArrowLeft: '←',
    ArrowRight: '→',
    ArrowUp: '↑',
    ArrowDown: '↓',
    Enter: 'Entrée',
    NumpadEnter: 'Entrée Pav.',
    Tab: 'Tab',
    Backspace: 'Retour',
    Semicolon: 'M',
    Period: ';',
    Comma: ',',
    Slash: ':',
    // AZERTY physical-to-visual letter swaps for the 4 swapped letters
    KeyA: 'Q',
    KeyQ: 'A',
    KeyW: 'Z',
    KeyZ: 'W',
  };
  if (specials[code]) return specials[code];
  if (code.startsWith('Key') && code.length === 4) return code.slice(3);
  if (code.startsWith('Digit') && code.length === 6) return code.slice(5);
  if (code.startsWith('Numpad')) return `Pav.${code.slice(6)}`;
  return code;
}
