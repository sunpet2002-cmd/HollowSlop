import type { CharacterClass, SlashDirection } from './types';

export interface RemotePlayerSyncPacket {
  type: 'player:sync';
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  wallSlideDir: -1 | 0 | 1;
  dashing: boolean;
  focusing: boolean;
  diving: boolean;
  downed: boolean;
  masks: number;
  maxMasks: number;
  soul: number;
  maxSoul: number;
  characterClass: CharacterClass;
  bowAimDir: SlashDirection;
  bowRecoilTimer: number;
  nailDamage: number;
  runDist: number;
  slashDir: SlashDirection | null;
}

export interface CoopWorldEventPacket {
  type: 'world:event';
  event: 'arrow' | 'spell' | 'enemy_hit' | 'pusher_hit' | 'boss_hit' | 'geo_gain';
  payload: Record<string, unknown>;
}

export interface CoopNetCallbacks {
  onStatusChange: (status: 'offline' | 'connecting' | 'waiting' | 'connected', roomCode: string | null) => void;
  onPeerJoined: (peerClass: CharacterClass, role: 'host' | 'guest', roomCode: string) => void;
  onPeerLeft: () => void;
  onRemoteSync: (pkt: RemotePlayerSyncPacket) => void;
  onWorldEvent: (evt: CoopWorldEventPacket) => void;
  onError: (message: string) => void;
}

/**
 * Lightweight browser WebSocket client for real-time 2-player Hallownest rooms.
 * Connects to /ws on the same origin (port 3000), syncs sibling movement/combat at ~30Hz.
 */
export class CoopNetClient {
  private ws: WebSocket | null = null;
  private callbacks: CoopNetCallbacks;
  private roomCode: string | null = null;
  private role: 'host' | 'guest' | null = null;
  private lastSyncSentMs = 0;

  constructor(callbacks: CoopNetCallbacks) {
    this.callbacks = callbacks;
  }

  public getRoomCode(): string | null {
    return this.roomCode;
  }

  public getRole(): 'host' | 'guest' | null {
    return this.role;
  }

  public isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  private openSocket(onOpen: () => void): void {
    this.disconnect();
    if (typeof window === 'undefined') return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    this.callbacks.onStatusChange('connecting', null);

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        onOpen();
      };

      ws.onmessage = (ev) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
        } catch {
          return;
        }
        const t = String(msg.type || '');
        if (t === 'room:created') {
          this.roomCode = String(msg.code || '');
          this.role = 'host';
          this.callbacks.onStatusChange('waiting', this.roomCode);
        } else if (t === 'room:joined') {
          this.roomCode = String(msg.code || '');
          this.role = 'guest';
          const hostClass: CharacterClass =
            msg.hostClass === 'archer' || msg.hostClass === 'mage' ? msg.hostClass : 'knight';
          this.callbacks.onStatusChange('connected', this.roomCode);
          this.callbacks.onPeerJoined(hostClass, 'guest', this.roomCode);
        } else if (t === 'peer:joined') {
          const guestClass: CharacterClass =
            msg.guestClass === 'archer' || msg.guestClass === 'mage' ? msg.guestClass : 'knight';
          this.callbacks.onStatusChange('connected', this.roomCode);
          this.callbacks.onPeerJoined(guestClass, 'host', this.roomCode ?? '');
        } else if (t === 'peer:left') {
          this.callbacks.onStatusChange(this.role === 'host' ? 'waiting' : 'offline', this.role === 'host' ? this.roomCode : null);
          this.callbacks.onPeerLeft();
        } else if (t === 'room:error') {
          this.callbacks.onError(String(msg.message || 'Erreur de connexion à la salle.'));
          this.disconnect();
        } else if (t === 'player:sync') {
          this.callbacks.onRemoteSync(msg as unknown as RemotePlayerSyncPacket);
        } else if (t === 'world:event') {
          this.callbacks.onWorldEvent(msg as unknown as CoopWorldEventPacket);
        }
      };

      ws.onerror = () => {
        this.callbacks.onError('Impossible de joindre le serveur multijoueur.');
      };

      ws.onclose = () => {
        if (this.ws === ws) {
          this.ws = null;
          this.roomCode = null;
          this.role = null;
          this.callbacks.onStatusChange('offline', null);
        }
      };
    } catch {
      this.callbacks.onError('WebSocket indisponible.');
      this.callbacks.onStatusChange('offline', null);
    }
  }

  public createRoom(characterClass: CharacterClass): void {
    this.openSocket(() => {
      this.send({ type: 'room:create', characterClass });
    });
  }

  public joinRoom(code: string, characterClass: CharacterClass): void {
    const clean = code.trim().toUpperCase();
    if (!clean) {
      this.callbacks.onError('Entrez un code de salle (4 lettres).');
      return;
    }
    this.openSocket(() => {
      this.send({ type: 'room:join', code: clean, characterClass });
    });
  }

  public sendPlayerSync(pkt: Omit<RemotePlayerSyncPacket, 'type'>): void {
    const now = performance.now();
    if (now - this.lastSyncSentMs < 33) return; // ~30Hz throttled sync
    this.lastSyncSentMs = now;
    this.send({ type: 'player:sync', ...pkt });
  }

  public sendWorldEvent(event: CoopWorldEventPacket['event'], payload: Record<string, unknown>): void {
    this.send({ type: 'world:event', event, payload });
  }

  private send(data: unknown): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(JSON.stringify(data));
    } catch {
      // ignore
    }
  }

  public disconnect(): void {
    if (this.ws) {
      const old = this.ws;
      this.ws = null;
      try {
        old.close();
      } catch {
        // ignore
      }
    }
    this.roomCode = null;
    this.role = null;
    this.callbacks.onStatusChange('offline', null);
  }
}
