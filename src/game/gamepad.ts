export interface GamepadFrameInput {
  connected: boolean;
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  focusHeld: boolean;
  jumpJustPressed: boolean;
  jumpJustReleased: boolean;
  slashJustPressed: boolean;
  dashJustPressed: boolean;
  spellJustPressed: boolean;
  interactJustPressed: boolean;
  pauseJustPressed: boolean;
  mapJustPressed: boolean;
}

const EMPTY_PAD: GamepadFrameInput = {
  connected: false,
  left: false,
  right: false,
  up: false,
  down: false,
  focusHeld: false,
  jumpJustPressed: false,
  jumpJustReleased: false,
  slashJustPressed: false,
  dashJustPressed: false,
  spellJustPressed: false,
  interactJustPressed: false,
  pauseJustPressed: false,
  mapJustPressed: false,
};

/**
 * Standard Gamepad API poller (Xbox / PlayStation / Switch Pro layout)
 * supporting up to 2 simultaneous controllers (P1 = slot 0, P2 = slot 1)
 * with per-slot edge detection and dual-rumble haptic feedback.
 */
export class GamepadController {
  private prevJump = false;
  private prevSlash = false;
  private prevDash = false;
  private prevSpell = false;
  private prevInteract = false;
  private prevPause = false;
  private prevMap = false;
  private slot: number;

  constructor(slot = 0) {
    this.slot = slot;
  }

  public poll(): GamepadFrameInput {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return EMPTY_PAD;
    const pads = navigator.getGamepads();
    const connectedPads: Gamepad[] = [];
    for (let i = 0; i < pads.length; i++) {
      if (pads[i] && pads[i]!.connected) {
        connectedPads.push(pads[i]!);
      }
    }
    const pad = connectedPads[this.slot] ?? null;
    if (!pad) return EMPTY_PAD;

    const btn = (idx: number) => Boolean(pad.buttons[idx]?.pressed);
    const axX = pad.axes[0] ?? 0;
    const axY = pad.axes[1] ?? 0;

    const left = axX < -0.35 || btn(14);
    const right = axX > 0.35 || btn(15);
    const up = axY < -0.45 || btn(12);
    const down = axY > 0.45 || btn(13);

    const jump = btn(0);
    const slash = btn(2);
    const dash = btn(7) || btn(5);
    const focusHeld = btn(1);
    const spell = btn(3);
    const interact = up;
    const pause = btn(9);
    const map = btn(8) || btn(4);

    const out: GamepadFrameInput = {
      connected: true,
      left,
      right,
      up,
      down,
      focusHeld,
      jumpJustPressed: jump && !this.prevJump,
      jumpJustReleased: !jump && this.prevJump,
      slashJustPressed: slash && !this.prevSlash,
      dashJustPressed: dash && !this.prevDash,
      spellJustPressed: spell && !this.prevSpell,
      interactJustPressed: interact && !this.prevInteract,
      pauseJustPressed: pause && !this.prevPause,
      mapJustPressed: map && !this.prevMap,
    };

    this.prevJump = jump;
    this.prevSlash = slash;
    this.prevDash = dash;
    this.prevSpell = spell;
    this.prevInteract = interact;
    this.prevPause = pause;
    this.prevMap = map;

    return out;
  }

  public rumble(durationMs: number, weak = 0.25, strong = 0.55): void {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    const connectedPads: Gamepad[] = [];
    for (let i = 0; i < pads.length; i++) {
      if (pads[i] && pads[i]!.connected) connectedPads.push(pads[i]!);
    }
    const pad = connectedPads[this.slot];
    if (!pad) return;
    const actuator = (pad as unknown as {
      vibrationActuator?: {
        playEffect?: (type: string, params: Record<string, number>) => Promise<void>;
      };
    }).vibrationActuator;
    if (actuator?.playEffect) {
      actuator
        .playEffect('dual-rumble', {
          startDelay: 0,
          duration: durationMs,
          weakMagnitude: weak,
          strongMagnitude: strong,
        })
        .catch(() => {});
    }
  }
}
