import {
  cloneNtValue,
  convertNtPayload,
  ntMissing,
  ntPresent,
  resolveNtTopicPath,
  topicInterval,
  type NtTopic,
  type NtTypeName,
  type NtValue,
  type NtValueTypeMap
} from './types';
import {
  normalizeNt4ServerAddress,
  WebSocketNt4Transport,
  type Nt4Transport
} from './nt4Client';

export interface NtEntrySnapshot {
  readonly path: string;
  readonly type: NtTypeName;
  readonly interval: number;
  readonly hasValue: boolean;
  readonly value: unknown;
  readonly updatedAt: number | null;
}

export interface NtEntry<T> {
  readonly path: string;
  readonly type: NtTypeName;
  readonly interval: number;
  readonly current: NtValue<T>;
  readonly updatedAt: number | null;
  set(value: T): void;
  subscribe(listener: (value: NtValue<T>) => void): () => void;
}

export interface NtRepository {
  /** Aborted synchronously before disconnect, endpoint change or disposal. */
  readonly session: AbortSignal;
  readonly isConnected: boolean;
  readonly serverAddress: string | null;
  readonly entries: NtEntrySnapshot[];
  entry<K extends NtTypeName>(topic: NtTopic<K>): NtEntry<NtValueTypeMap[K]>;
  reconnect?(serverAddress: string): void;
  dispose(): void;
}

class ReactiveNtEntry<K extends NtTypeName> implements NtEntry<NtValueTypeMap[K]> {
  readonly path: string;
  readonly type: K;
  readonly interval: number;

  private _current = $state<NtValue<NtValueTypeMap[K]>>(ntMissing());
  private _updatedAt = $state<number | null>(null);
  private _disposed = false;
  private readonly _listeners = new Set<(value: NtValue<NtValueTypeMap[K]>) => void>();
  private readonly _onWrite: (value: NtValueTypeMap[K]) => void;

  constructor(options: {
    path: string;
    type: K;
    interval: number;
    initialValue?: NtValueTypeMap[K];
    hasInitialValue?: boolean;
    onWrite: (value: NtValueTypeMap[K]) => void;
  }) {
    this.path = options.path;
    this.type = options.type;
    this.interval = options.interval;
    this._onWrite = options.onWrite;

    if (options.hasInitialValue && options.initialValue !== undefined) {
      this._current = ntPresent(cloneNtValue(options.initialValue));
      this._updatedAt = Date.now();
    }
  }

  get current(): NtValue<NtValueTypeMap[K]> {
    return this._current;
  }

  get updatedAt(): number | null {
    return this._updatedAt;
  }

  validate(requestedType: NtTypeName, requestedInterval: number): void {
    if (this.type !== requestedType || this.interval !== requestedInterval) {
      throw new Error(
        `Conflicting declaration for ${this.path}: ${this.type}/${this.interval} vs ${requestedType}/${requestedInterval}`
      );
    }
  }

  receive(payload: unknown): void {
    if (this._disposed) return;
    const converted = convertNtPayload(this.type, payload);
    if (converted === null) return;
    this._update(converted);
  }

  set(value: NtValueTypeMap[K]): void {
    if (this._disposed) throw new Error('NtEntry is disposed');
    const cloned = cloneNtValue(value);
    this._onWrite(cloned);
    this._update(cloned);
  }

  subscribe(listener: (value: NtValue<NtValueTypeMap[K]>) => void): () => void {
    this._listeners.add(listener);
    return () => {
      this._listeners.delete(listener);
    };
  }

  reset(): void {
    if (this._disposed) return;
    if (!this._current.hasValue && this._updatedAt === null) return;
    this._current = ntMissing();
    this._updatedAt = null;
    for (const listener of this._listeners) {
      listener(this._current);
    }
  }

  dispose(): void {
    if (this._disposed) return;
    this._disposed = true;
    this._listeners.clear();
  }

  private _update(value: NtValueTypeMap[K]): void {
    this._current = ntPresent(value);
    this._updatedAt = Date.now();
    for (const listener of this._listeners) {
      listener(this._current);
    }
  }
}

export class MemoryNtRepository implements NtRepository {
  private _session = new AbortController();
  get session(): AbortSignal {
    return this._session.signal;
  }

  private readonly _entries = new Map<string, ReactiveNtEntry<NtTypeName>>();
  private _version = $state(0);
  private _disposed = false;

  get isConnected(): boolean {
    return true;
  }

  get serverAddress(): string | null {
    return null;
  }

  get entries(): NtEntrySnapshot[] {
    void this._version;
    return Array.from(this._entries.values(), (entry) => ({
      path: entry.path,
      type: entry.type,
      interval: entry.interval,
      hasValue: entry.current.hasValue,
      value: entry.current.value,
      updatedAt: entry.updatedAt
    }));
  }

  entry<K extends NtTypeName>(topic: NtTopic<K>): NtEntry<NtValueTypeMap[K]> {
    if (this._disposed) throw new Error('MemoryNtRepository is disposed');
    const path = resolveNtTopicPath(topic.path);
    const interval = topicInterval(topic);
    const existing = this._entries.get(path);
    if (existing) {
      existing.validate(topic.type, interval);
      return existing as unknown as NtEntry<NtValueTypeMap[K]>;
    }

    const created = new ReactiveNtEntry<K>({
      path,
      type: topic.type,
      interval,
      initialValue: topic.testValue,
      hasInitialValue: true,
      onWrite: () => {
        // local in-memory only
      }
    });
    this._entries.set(path, created as unknown as ReactiveNtEntry<NtTypeName>);
    this._scheduleVersionBump();
    return created;
  }

  private _scheduleVersionBump(): void {
    queueMicrotask(() => {
      if (!this._disposed) this._version++;
    });
  }

  dispose(): void {
    if (this._disposed) return;
    this._session.abort();
    this._disposed = true;
    for (const entry of this._entries.values()) {
      entry.dispose();
    }
    this._entries.clear();
    this._version++;
  }
}

export class Nt4Repository implements NtRepository {
  private _session = new AbortController();
  get session(): AbortSignal {
    return this._session.signal;
  }

  private readonly _transport: Nt4Transport;
  private readonly _entries = new Map<
    string,
    {
      entry: ReactiveNtEntry<NtTypeName>;
      subscriptionId: number;
      publicationId: number | null;
    }
  >();
  private readonly _unsubConnection: () => void;
  private _isConnected = $state(false);
  private _serverAddress = $state('');
  private _version = $state(0);
  private _disposed = false;

  constructor(serverAddress: string, transport?: Nt4Transport) {
    this._transport = transport ?? new WebSocketNt4Transport(serverAddress);
    this._isConnected = this._transport.isConnected;
    this._serverAddress = this._transport.serverAddress;
    this._unsubConnection = this._transport.onConnectionChange((connected) => {
      this._isConnected = connected;
      // Release held commands before NT4 can replay its cached publications.
      if (!connected) this._session.abort();
      else if (this.session.aborted) this._session = new AbortController();
    });
  }

  get isConnected(): boolean {
    return this._isConnected;
  }

  get serverAddress(): string {
    return this._serverAddress;
  }

  get entries(): NtEntrySnapshot[] {
    void this._version;
    return Array.from(this._entries.values(), ({ entry }) => ({
      path: entry.path,
      type: entry.type,
      interval: entry.interval,
      hasValue: entry.current.hasValue,
      value: entry.current.value,
      updatedAt: entry.updatedAt
    }));
  }

  entry<K extends NtTypeName>(topic: NtTopic<K>): NtEntry<NtValueTypeMap[K]> {
    if (this._disposed) throw new Error('Nt4Repository is disposed');
    const path = resolveNtTopicPath(topic.path);
    const interval = topicInterval(topic);
    const existing = this._entries.get(path);
    if (existing) {
      existing.entry.validate(topic.type, interval);
      return existing.entry as unknown as NtEntry<NtValueTypeMap[K]>;
    }

    const record: {
      entry: ReactiveNtEntry<NtTypeName>;
      subscriptionId: number;
      publicationId: number | null;
    } = {
      entry: null as unknown as ReactiveNtEntry<NtTypeName>,
      subscriptionId: 0,
      publicationId: null
    };

    const created = new ReactiveNtEntry<K>({
      path,
      type: topic.type,
      interval,
      hasInitialValue: false,
      onWrite: (value) => {
        if (record.publicationId === null) {
          record.publicationId = this._transport.publish(path, topic.type);
        }
        this._transport.addSample(record.publicationId, value);
      }
    });

    record.entry = created as unknown as ReactiveNtEntry<NtTypeName>;
    record.subscriptionId = this._transport.subscribe(path, interval, (payload) => {
      created.receive(payload);
    });

    this._entries.set(path, record);
    this._scheduleVersionBump();
    return created;
  }

  private _scheduleVersionBump(): void {
    queueMicrotask(() => {
      if (!this._disposed) this._version++;
    });
  }

  reconnect(serverAddress: string): void {
    if (this._disposed) throw new Error('Nt4Repository is disposed');
    if (
      normalizeNt4ServerAddress(serverAddress) === normalizeNt4ServerAddress(this._serverAddress)
    ) {
      return;
    }
    this._session.abort();
    this._serverAddress = serverAddress;
    for (const record of this._entries.values()) {
      if (record.publicationId !== null) {
        this._transport.unpublish(record.publicationId);
        record.publicationId = null;
      }
      record.entry.reset();
    }
    this._transport.reconnect(serverAddress);
  }

  dispose(): void {
    if (this._disposed) return;
    this._session.abort();
    this._disposed = true;
    this._unsubConnection();
    for (const record of this._entries.values()) {
      this._transport.unsubscribe(record.subscriptionId);
      if (record.publicationId !== null) {
        this._transport.unpublish(record.publicationId);
      }
      record.entry.dispose();
    }
    this._entries.clear();
    this._transport.dispose();
    this._version++;
  }
}
