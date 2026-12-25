import {
  ref,
  set,
  get,
  push,
  onValue,
  onChildAdded,
  onDisconnect,
  remove,
  Unsubscribe,
} from 'firebase/database';
import { rtdb } from './firebaseConfig';
import { OnlinePayload } from '../types/chess';

function generateRoomCode(): string {
  return Math.floor(1000 + Math.random() * 9000).toString();
}

export interface PeerCallbacks {
  onOpen: () => void;
  onClose: () => void;
  onMessage: (payload: OnlinePayload) => void;
}

interface RoomMessage {
  sender: 'host' | 'guest';
  payloadJson: string;
  ts: number;
}

/**
 * 100% Firebase Realtime Database transport.
 * Works reliably across 4G, strict NAT, corporate firewalls, mobile browsers,
 * and supports seamless F5 page reload for BOTH host and guest.
 */
export class WebRTCPeer {
  private callbacks: PeerCallbacks;
  private roomCode: string | null = null;
  private role: 'host' | 'guest' | null = null;
  private connected = false;
  private unsubs: Unsubscribe[] = [];
  private seenMsgIds = new Set<string>();

  constructor(callbacks: PeerCallbacks) {
    this.callbacks = callbacks;
  }

  private subscribeMessages(roomCode: string, myRole: 'host' | 'guest') {
    const msgsRef = ref(rtdb, `rooms/${roomCode}/messages`);
    const unsub = onChildAdded(
      msgsRef,
      (snap) => {
        const key = snap.key;
        if (key && this.seenMsgIds.has(key)) return;
        if (key) this.seenMsgIds.add(key);

        const data = snap.val() as RoomMessage | null;
        if (!data || data.sender === myRole || !data.payloadJson) return;
        try {
          const payload = JSON.parse(data.payloadJson) as OnlinePayload;
          this.callbacks.onMessage(payload);
        } catch (err) {
          console.error('[Online] Lỗi giải mã gói tin:', err);
        }
      },
      (err) => {
        console.error('[Online] Lỗi lắng nghe tin nhắn Firebase:', err);
      }
    );
    this.unsubs.push(unsub);
  }

  private watchGuestPresence(code: string) {
    const guestFlagRef = ref(rtdb, `rooms/${code}/guestOnline`);
    const unsubPresence = onValue(guestFlagRef, (snap) => {
      const guestOnline = Boolean(snap.val());
      if (guestOnline && !this.connected) {
        this.connected = true;
        this.callbacks.onOpen();
      } else if (!guestOnline && this.connected) {
        this.connected = false;
        this.callbacks.onClose();
      }
    });
    this.unsubs.push(unsubPresence);
  }

  public async createRoom(): Promise<string> {
    this.close(false);
    const code = generateRoomCode();
    this.roomCode = code;
    this.role = 'host';
    this.connected = false;

    const roomRef = ref(rtdb, `rooms/${code}`);
    await set(roomRef, {
      hostOnline: true,
      guestOnline: false,
      createdAt: Date.now(),
    });

    const hostFlagRef = ref(rtdb, `rooms/${code}/hostOnline`);
    onDisconnect(hostFlagRef).set(false).catch(() => {});

    this.subscribeMessages(code, 'host');
    this.watchGuestPresence(code);

    return code;
  }

  public async rejoinAsHost(rawCode: string): Promise<string> {
    this.close(false);
    const code = rawCode.trim();
    if (!code) throw new Error('Mã phòng trống');

    this.roomCode = code;
    this.role = 'host';
    this.connected = false;

    // Mark pre-existing messages as seen so we don't replay old moves
    const existingSnap = await get(ref(rtdb, `rooms/${code}/messages`));
    existingSnap.forEach((child) => {
      if (child.key) this.seenMsgIds.add(child.key);
    });

    this.subscribeMessages(code, 'host');

    const hostFlagRef = ref(rtdb, `rooms/${code}/hostOnline`);
    onDisconnect(hostFlagRef).set(false).catch(() => {});
    await set(hostFlagRef, true);

    this.watchGuestPresence(code);

    return code;
  }

  public async joinRoom(rawCode: string): Promise<void> {
    this.close(false);
    const code = rawCode.trim();
    if (!code) throw new Error('Mã phòng trống');

    const hostSnap = await get(ref(rtdb, `rooms/${code}/hostOnline`));
    if (hostSnap.val() !== true) {
      throw new Error('Không tìm thấy phòng hoặc chủ phòng đã thoát');
    }

    this.roomCode = code;
    this.role = 'guest';
    this.connected = true;

    // Mark all pre-existing messages as seen so reconnecting doesn't replay half of old moves
    const existingSnap = await get(ref(rtdb, `rooms/${code}/messages`));
    existingSnap.forEach((child) => {
      if (child.key) this.seenMsgIds.add(child.key);
    });

    // Subscribe to new messages BEFORE marking guestOnline = true so we never miss host's init/sync packet
    this.subscribeMessages(code, 'guest');

    const guestFlagRef = ref(rtdb, `rooms/${code}/guestOnline`);
    onDisconnect(guestFlagRef).set(false).catch(() => {});
    await set(guestFlagRef, true);

    const hostFlagRef = ref(rtdb, `rooms/${code}/hostOnline`);
    const unsubPresence = onValue(hostFlagRef, (snap) => {
      const hostOnline = Boolean(snap.val());
      if (!hostOnline && this.connected) {
        this.connected = false;
        this.callbacks.onClose();
      } else if (hostOnline && !this.connected) {
        this.connected = true;
        this.callbacks.onOpen();
      }
    });
    this.unsubs.push(unsubPresence);

    this.callbacks.onOpen();
  }

  public send(payload: OnlinePayload): boolean {
    if (!this.roomCode || !this.role || !this.connected) return false;
    const msgsRef = ref(rtdb, `rooms/${this.roomCode}/messages`);
    push(msgsRef, {
      sender: this.role,
      payloadJson: JSON.stringify(payload),
      ts: Date.now(),
    } as RoomMessage).catch((err) => {
      console.error('[Online] Lỗi gửi gói tin Firebase:', err);
    });
    return true;
  }

  public close(deleteRoom = false) {
    for (const unsub of this.unsubs) {
      try { unsub(); } catch { /* noop */ }
    }
    this.unsubs = [];
    this.seenMsgIds.clear();

    if (this.roomCode && this.role) {
      const code = this.roomCode;
      const role = this.role;
      if (role === 'host') {
        set(ref(rtdb, `rooms/${code}/hostOnline`), false).catch(() => {});
        if (deleteRoom) {
          remove(ref(rtdb, `rooms/${code}`)).catch(() => {});
        }
      } else {
        set(ref(rtdb, `rooms/${code}/guestOnline`), false).catch(() => {});
      }
    }

    this.roomCode = null;
    this.role = null;
    this.connected = false;
  }
}
