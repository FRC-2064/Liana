import { decodeMulti, encode } from '@msgpack/msgpack';
import { NT4_TYPE_CODES, type NtTypeName } from './types';

export interface Nt4Transport {
  readonly isConnected: boolean;
  readonly serverAddress: string;
  onConnectionChange(listener: (connected: boolean) => void): () => void;
  subscribe(path: string, interval: number, onValue: (value: unknown) => void): number;
  unsubscribe(subscriptionId: number): void;
  publish(path: string, ntType: NtTypeName): number;
  unpublish(publicationId: number): void;
  addSample(publicationId: number, value: unknown): void;
  reconnect(serverAddress: string): void;
  dispose(): void;
}

interface SubscriptionRecord {
  uid: number;
  path: string;
  interval: number;
  onValue: (value: unknown) => void;
}

interface PublicationRecord {
  uid: number;
  path: string;
  ntType: NtTypeName;
  typeCode: number;
  lastValue?: unknown;
  hasLastValue: boolean;
}

interface AnnounceMessage {
  method: 'announce';
  params: {
    name: string;
    id: number;
    type: string;
    pubuid?: number;
    properties?: Record<string, unknown>;
  };
}

interface UnannounceMessage {
  method: 'unannounce';
  params: {
    name: string;
    id: number;
  };
}

type ServerTextMessage = AnnounceMessage | UnannounceMessage | { method: string; params?: unknown };

const NT4_PORT = 5810;
const NT4_PROTOCOLS = ['v4.1.networktables.first.wpi.edu', 'networktables.first.wpi.edu'];
const RECONNECT_DELAY_MS = 1000;
const TIMESTAMP_SYNC_INTERVAL_MS = 5000;

export function normalizeNt4ServerAddress(serverAddress: string): string {
  const raw = serverAddress.trim();
  if (raw.startsWith('ws://') || raw.startsWith('wss://')) {
    return raw;
  }
  return raw.includes(':') ? raw : `${raw}:${NT4_PORT}`;
}

function localTimeUs(): number {
  const perf = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return Math.round(perf * 1000);
}

export class WebSocketNt4Transport implements Nt4Transport {
  private _serverAddress: string;
  private _isConnected = false;
  private _disposed = false;
  private _ws: WebSocket | null = null;
  private _reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private _syncTimer: ReturnType<typeof setInterval> | null = null;
  private _serverTimeOffsetUs = 0;

  private _nextSubUid = 1;
  private _nextPubUid = 1;
  private _clientId = `Liana-${Math.floor(Math.random() * 100000)}`;

  private readonly _connectionListeners = new Set<(connected: boolean) => void>();
  private readonly _subscriptions = new Map<number, SubscriptionRecord>();
  private readonly _publications = new Map<number, PublicationRecord>();
  private readonly _topicIdToName = new Map<number, string>();
  private readonly _nameToSubs = new Map<string, Set<SubscriptionRecord>>();

  constructor(serverAddress: string) {
    this._serverAddress = serverAddress;
    if (typeof WebSocket !== 'undefined') {
      this._connect();
    }
  }

  get isConnected(): boolean {
    return this._isConnected;
  }

  get serverAddress(): string {
    return this._serverAddress;
  }

  onConnectionChange(listener: (connected: boolean) => void): () => void {
    this._connectionListeners.add(listener);
    return () => {
      this._connectionListeners.delete(listener);
    };
  }

  subscribe(path: string, interval: number, onValue: (value: unknown) => void): number {
    const uid = this._nextSubUid++;
    const record: SubscriptionRecord = { uid, path, interval, onValue };
    this._subscriptions.set(uid, record);

    let bucket = this._nameToSubs.get(path);
    if (!bucket) {
      bucket = new Set();
      this._nameToSubs.set(path, bucket);
    }
    bucket.add(record);

    if (this._isConnected) {
      this._sendSubscribe(record);
    }

    return uid;
  }

  unsubscribe(subscriptionId: number): void {
    const record = this._subscriptions.get(subscriptionId);
    if (!record) return;
    this._subscriptions.delete(subscriptionId);
    const bucket = this._nameToSubs.get(record.path);
    if (bucket) {
      bucket.delete(record);
      if (bucket.size === 0) this._nameToSubs.delete(record.path);
    }

    if (this._isConnected) {
      this._sendJson([{ method: 'unsubscribe', params: { subuid: subscriptionId } }]);
    }
  }

  publish(path: string, ntType: NtTypeName): number {
    const uid = this._nextPubUid++;
    const record: PublicationRecord = {
      uid,
      path,
      ntType,
      typeCode: NT4_TYPE_CODES[ntType],
      hasLastValue: false
    };
    this._publications.set(uid, record);

    if (this._isConnected) {
      this._sendPublish(record);
    }

    return uid;
  }

  unpublish(publicationId: number): void {
    const record = this._publications.get(publicationId);
    if (!record) return;
    this._publications.delete(publicationId);

    if (this._isConnected) {
      this._sendJson([{ method: 'unpublish', params: { pubuid: publicationId } }]);
    }
  }

  addSample(publicationId: number, value: unknown): void {
    const record = this._publications.get(publicationId);
    if (!record) return;
    record.lastValue = value;
    record.hasLastValue = true;

    if (this._isConnected) {
      this._sendSample(record, value);
    }
  }

  reconnect(serverAddress: string): void {
    if (this._disposed) return;
    const endpointChanged =
      normalizeNt4ServerAddress(serverAddress) !== normalizeNt4ServerAddress(this._serverAddress);
    if (!endpointChanged && this._ws) return;

    this._serverAddress = serverAddress;
    if (endpointChanged) {
      this._publications.clear();
      this._topicIdToName.clear();
      this._serverTimeOffsetUs = 0;
    }
    this._teardownSocket();
    this._connect();
  }

  dispose(): void {
    if (this._disposed) return;
    this._disposed = true;
    this._teardownSocket();
    this._connectionListeners.clear();
    this._subscriptions.clear();
    this._publications.clear();
    this._nameToSubs.clear();
    this._topicIdToName.clear();
  }

  private _buildWsUrl(): string {
    const normalized = normalizeNt4ServerAddress(this._serverAddress);
    if (normalized.startsWith('ws://') || normalized.startsWith('wss://')) {
      return normalized;
    }
    return `ws://${normalized}/nt/${encodeURIComponent(this._clientId)}`;
  }

  private _connect(): void {
    if (this._disposed || typeof WebSocket === 'undefined') return;
    this._clearTimers();
    this._topicIdToName.clear();

    let ws: WebSocket;
    try {
      ws = new WebSocket(this._buildWsUrl(), NT4_PROTOCOLS);
    } catch {
      this._scheduleReconnect();
      return;
    }

    ws.binaryType = 'arraybuffer';
    this._ws = ws;

    ws.onopen = () => {
      if (this._ws !== ws || this._disposed) return;
      this._setConnected(true);
      this._sendTimestampSync();
      this._syncTimer = setInterval(() => this._sendTimestampSync(), TIMESTAMP_SYNC_INTERVAL_MS);

      for (const sub of this._subscriptions.values()) {
        this._sendSubscribe(sub);
      }
      for (const pub of this._publications.values()) {
        this._sendPublish(pub);
        if (pub.hasLastValue) {
          this._sendSample(pub, pub.lastValue);
        }
      }
    };

    ws.onmessage = (event) => {
      if (this._ws !== ws || this._disposed) return;
      if (typeof event.data === 'string') {
        this._handleTextFrame(event.data);
      } else if (event.data instanceof ArrayBuffer) {
        this._handleBinaryFrame(new Uint8Array(event.data));
      }
    };

    ws.onerror = () => {
      // onclose will handle reconnection cleanly
    };

    ws.onclose = () => {
      if (this._ws !== ws) return;
      this._ws = null;
      this._clearTimers();
      this._setConnected(false);
      if (!this._disposed) {
        this._scheduleReconnect();
      }
    };
  }

  private _teardownSocket(): void {
    this._clearTimers();
    const ws = this._ws;
    this._ws = null;
    if (ws) {
      ws.onopen = null;
      ws.onmessage = null;
      ws.onerror = null;
      ws.onclose = null;
      try {
        ws.close();
      } catch {
        // ignore close errors
      }
    }
    this._setConnected(false);
  }

  private _clearTimers(): void {
    if (this._reconnectTimer !== null) {
      clearTimeout(this._reconnectTimer);
      this._reconnectTimer = null;
    }
    if (this._syncTimer !== null) {
      clearInterval(this._syncTimer);
      this._syncTimer = null;
    }
  }

  private _scheduleReconnect(): void {
    if (this._disposed || this._reconnectTimer !== null) return;
    this._reconnectTimer = setTimeout(() => {
      this._reconnectTimer = null;
      this._connect();
    }, RECONNECT_DELAY_MS);
  }

  private _setConnected(connected: boolean): void {
    if (this._isConnected === connected) return;
    this._isConnected = connected;
    for (const listener of this._connectionListeners) {
      listener(connected);
    }
  }

  private _sendJson(messages: unknown[]): void {
    if (!this._ws || this._ws.readyState !== WebSocket.OPEN) return;
    this._ws.send(JSON.stringify(messages));
  }

  private _sendSubscribe(sub: SubscriptionRecord): void {
    this._sendJson([
      {
        method: 'subscribe',
        params: {
          topics: [sub.path],
          subuid: sub.uid,
          options: {
            periodic: sub.interval,
            all: false,
            topicsonly: false,
            prefix: false
          }
        }
      }
    ]);
  }

  private _sendPublish(pub: PublicationRecord): void {
    this._sendJson([
      {
        method: 'publish',
        params: {
          name: pub.path,
          pubuid: pub.uid,
          type: pub.ntType,
          properties: {}
        }
      }
    ]);
  }

  private _sendSample(pub: PublicationRecord, value: unknown): void {
    if (!this._ws || this._ws.readyState !== WebSocket.OPEN) return;
    const timestampUs = localTimeUs() + this._serverTimeOffsetUs;
    const encoded = encode([pub.uid, Math.max(0, timestampUs), pub.typeCode, value]);
    this._ws.send(encoded);
  }

  private _sendTimestampSync(): void {
    if (!this._ws || this._ws.readyState !== WebSocket.OPEN) return;
    const encoded = encode([-1, 0, NT4_TYPE_CODES.int, localTimeUs()]);
    this._ws.send(encoded);
  }

  private _handleTextFrame(raw: string): void {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return;
    }
    if (!Array.isArray(parsed)) return;

    for (const msg of parsed as ServerTextMessage[]) {
      if (!msg || typeof msg !== 'object') continue;
      if (msg.method === 'announce') {
        const params = (msg as AnnounceMessage).params;
        if (params && typeof params.id === 'number' && typeof params.name === 'string') {
          this._topicIdToName.set(params.id, params.name);
        }
      } else if (msg.method === 'unannounce') {
        const params = (msg as UnannounceMessage).params;
        if (params && typeof params.id === 'number') {
          this._topicIdToName.delete(params.id);
        }
      }
    }
  }

  private _handleBinaryFrame(bytes: Uint8Array): void {
    try {
      for (const item of decodeMulti(bytes)) {
        if (!Array.isArray(item) || item.length < 4) continue;
        const [topicId, timestampUs, , value] = item as [number, number, number, unknown];

        if (topicId === -1 && typeof value === 'number' && typeof timestampUs === 'number') {
          const now = localTimeUs();
          const rtt = Math.max(0, now - value);
          this._serverTimeOffsetUs = timestampUs - now + Math.floor(rtt / 2);
          continue;
        }

        const topicName = this._topicIdToName.get(topicId);
        if (!topicName) continue;
        const subs = this._nameToSubs.get(topicName);
        if (!subs) continue;
        for (const sub of subs) {
          sub.onValue(value);
        }
      }
    } catch {
      // Ignore malformed frames from partial disconnects
    }
  }
}
