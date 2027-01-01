import { decodeMulti, encode } from '@msgpack/msgpack';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppController } from '$lib/app/controller.svelte';
import { DEFAULT_SETTINGS } from '$lib/app/settings';
import { WebSocketNt4Transport } from './nt4Client';
import { Nt4Repository } from './repository.svelte';
import { NT4_TYPE_CODES, type NtTopic } from './types';

interface SentTextMessage {
  method: string;
  params?: Record<string, unknown>;
}

class MockWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;

  static instances: MockWebSocket[] = [];

  readonly url: string;
  readonly protocols: string | string[] | undefined;
  readyState = MockWebSocket.CONNECTING;
  binaryType = 'blob';

  onopen: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;

  readonly sentText: string[] = [];
  readonly sentBinary: Uint8Array[] = [];
  closeCalls = 0;

  constructor(url: string, protocols?: string | string[]) {
    this.url = url;
    this.protocols = protocols;
    MockWebSocket.instances.push(this);
  }

  send(data: string | Uint8Array | ArrayBuffer): void {
    if (typeof data === 'string') {
      this.sentText.push(data);
    } else if (data instanceof Uint8Array) {
      this.sentBinary.push(new Uint8Array(data));
    } else if (data instanceof ArrayBuffer) {
      this.sentBinary.push(new Uint8Array(data));
    }
  }

  close(): void {
    this.closeCalls++;
    this.readyState = MockWebSocket.CLOSED;
  }

  open(): void {
    this.readyState = MockWebSocket.OPEN;
    this.onopen?.({} as Event);
  }

  closeFromServer(): void {
    this.readyState = MockWebSocket.CLOSED;
    this.onclose?.({} as CloseEvent);
  }

  receiveText(messages: unknown[]): void {
    this.onmessage?.({ data: JSON.stringify(messages) } as MessageEvent);
  }

  receiveBinary(frame: unknown[]): void {
    const bytes = encode(frame);
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    this.onmessage?.({ data: buffer } as MessageEvent);
  }

  parsedTextMessages(): SentTextMessage[] {
    const out: SentTextMessage[] = [];
    for (const raw of this.sentText) {
      const parsed = JSON.parse(raw) as SentTextMessage[];
      out.push(...parsed);
    }
    return out;
  }

  decodedBinaryFrames(): unknown[][] {
    const out: unknown[][] = [];
    for (const bytes of this.sentBinary) {
      for (const item of decodeMulti(bytes)) {
        if (Array.isArray(item)) out.push(item);
      }
    }
    return out;
  }

  dataSampleFrames(): unknown[][] {
    return this.decodedBinaryFrames().filter((frame) => frame[0] !== -1);
  }
}

describe('WebSocketNt4Transport', () => {
  beforeEach(() => {
    MockWebSocket.instances = [];
    vi.stubGlobal('WebSocket', MockWebSocket);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('clears publications and endpoint state when reconnecting to a different robot', () => {
    const transport = new WebSocketNt4Transport('10.20.64.2');
    expect(MockWebSocket.instances).toHaveLength(1);
    const ws1 = MockWebSocket.instances[0];
    expect(ws1.url).toContain('ws://10.20.64.2:5810/nt/');

    const received: unknown[] = [];
    transport.subscribe('Liana/Robot/SelectedAuto', 0.033, (v) => received.push(v));

    ws1.open();
    const pubId = transport.publish('Liana/Robot/SelectedAuto', 'string');
    transport.addSample(pubId, 'Auto A');

    // Simulate a large server clock offset on endpoint 1
    ws1.receiveBinary([-1, 9_000_000_000, NT4_TYPE_CODES.int, 0]);

    expect(ws1.parsedTextMessages().some((m) => m.method === 'publish')).toBe(true);
    expect(ws1.dataSampleFrames().map((f) => f[3])).toEqual(['Auto A']);

    // Switch to a different team endpoint
    transport.reconnect('10.12.34.2');
    expect(ws1.closeCalls).toBe(1);
    expect(MockWebSocket.instances).toHaveLength(2);

    const ws2 = MockWebSocket.instances[1];
    expect(ws2.url).toContain('ws://10.12.34.2:5810/nt/');
    ws2.open();

    const ws2Text = ws2.parsedTextMessages();
    const ws2Subscribes = ws2Text.filter((m) => m.method === 'subscribe');
    const ws2Publishes = ws2Text.filter((m) => m.method === 'publish');

    expect(ws2Subscribes).toHaveLength(1);
    expect(ws2Subscribes[0].params?.topics).toEqual(['Liana/Robot/SelectedAuto']);
    expect(ws2Publishes).toHaveLength(0);
    expect(ws2.dataSampleFrames()).toHaveLength(0);

    // Endpoint 2 telemetry still reaches existing subscriptions
    ws2.receiveText([
      {
        method: 'announce',
        params: { name: 'Liana/Robot/SelectedAuto', id: 42, type: 'string' }
      }
    ]);
    ws2.receiveBinary([42, 1000, NT4_TYPE_CODES.string, 'Auto B']);
    expect(received).toEqual(['Auto B']);

    // A fresh publication on endpoint 2 works and does not inherit endpoint 1's clock offset
    const pubId2 = transport.publish('Liana/Robot/SelectedAuto', 'string');
    transport.addSample(pubId2, 'Auto C');
    const samples2 = ws2.dataSampleFrames();
    expect(samples2).toHaveLength(1);
    expect(samples2[0][3]).toBe('Auto C');
    expect(Number(samples2[0][1])).toBeLessThan(1_000_000_000);

    transport.dispose();
  });

  it('replays subscriptions and publications on ordinary reconnect to the same robot', () => {
    vi.useFakeTimers();

    const transport = new WebSocketNt4Transport('10.20.64.2');
    const ws1 = MockWebSocket.instances[0];
    transport.subscribe('Liana/Robot/SelectedAuto', 0.033, () => {});
    ws1.open();

    const pubId = transport.publish('Liana/Robot/SelectedAuto', 'string');
    transport.addSample(pubId, 'Auto A');

    // Drop connection to the same robot and let auto-reconnect fire
    ws1.closeFromServer();
    expect(transport.isConnected).toBe(false);

    vi.advanceTimersByTime(1000);
    expect(MockWebSocket.instances).toHaveLength(2);
    const ws2 = MockWebSocket.instances[1];
    expect(ws2.url).toContain('ws://10.20.64.2:5810/nt/');

    ws2.open();
    const ws2Text = ws2.parsedTextMessages();
    expect(ws2Text.filter((m) => m.method === 'subscribe')).toHaveLength(1);
    expect(ws2Text.filter((m) => m.method === 'publish')).toHaveLength(1);
    expect(ws2.dataSampleFrames().map((f) => f[3])).toEqual(['Auto A']);

    transport.dispose();
  });

  it('preserves publications when explicitly reconnecting to the same robot after disconnect', () => {
    const transport = new WebSocketNt4Transport('10.20.64.2');
    const ws1 = MockWebSocket.instances[0];
    transport.subscribe('Liana/Robot/SelectedAuto', 0.033, () => {});
    ws1.open();

    const pubId = transport.publish('Liana/Robot/SelectedAuto', 'string');
    transport.addSample(pubId, 'Auto A');

    ws1.closeFromServer();
    transport.reconnect('10.20.64.2');

    expect(MockWebSocket.instances).toHaveLength(2);
    const ws2 = MockWebSocket.instances[1];
    ws2.open();

    expect(ws2.parsedTextMessages().filter((m) => m.method === 'publish')).toHaveLength(1);
    expect(ws2.dataSampleFrames().map((f) => f[3])).toEqual(['Auto A']);

    transport.dispose();
  });

  it('treats equivalent default-port addresses as the same endpoint', () => {
    const transport = new WebSocketNt4Transport('10.20.64.2');
    const ws1 = MockWebSocket.instances[0];
    ws1.open();

    transport.reconnect('10.20.64.2:5810');
    expect(MockWebSocket.instances).toHaveLength(1);
    expect(ws1.closeCalls).toBe(0);

    transport.dispose();
  });

  it('resets Nt4Repository entry state and avoids replaying commands on endpoint switch', () => {
    const selectedAutoTopic: NtTopic<'string'> = {
      path: '/SelectedAuto',
      type: 'string',
      testValue: 'Default'
    };
    const repo = new Nt4Repository('10.20.64.2');
    const ws1 = MockWebSocket.instances[0];
    const entry = repo.entry(selectedAutoTopic);

    ws1.open();
    entry.set('Auto A');
    expect(entry.current).toEqual({ hasValue: true, value: 'Auto A' });
    expect(ws1.dataSampleFrames().map((f) => f[3])).toEqual(['Auto A']);

    repo.reconnect('10.12.34.2');
    expect(entry.current).toEqual({ hasValue: false, value: null });
    expect(entry.updatedAt).toBeNull();
    expect(MockWebSocket.instances).toHaveLength(2);

    const ws2 = MockWebSocket.instances[1];
    expect(ws2.url).toContain('ws://10.12.34.2:5810/nt/');
    ws2.open();

    expect(ws2.parsedTextMessages().filter((m) => m.method === 'subscribe')).toHaveLength(1);
    expect(ws2.parsedTextMessages().filter((m) => m.method === 'publish')).toHaveLength(0);
    expect(ws2.dataSampleFrames()).toHaveLength(0);

    // Receiving state from the new robot populates the entry, and a new operator write publishes cleanly
    ws2.receiveText([
      { method: 'announce', params: { name: 'Liana/SelectedAuto', id: 7, type: 'string' } }
    ]);
    ws2.receiveBinary([7, 2000, NT4_TYPE_CODES.string, 'Auto B']);
    expect(entry.current).toEqual({ hasValue: true, value: 'Auto B' });

    entry.set('Auto C');
    expect(ws2.parsedTextMessages().filter((m) => m.method === 'publish')).toHaveLength(1);
    expect(ws2.dataSampleFrames().map((f) => f[3])).toEqual(['Auto C']);

    repo.dispose();
  });

  it('starts a fresh NT4 session without replaying previous commands when AppController changes team', () => {
    const selectedAutoTopic: NtTopic<'string'> = {
      path: '/SelectedAuto',
      type: 'string',
      testValue: 'Default'
    };
    const controller = new AppController({
      initialSettings: { ...DEFAULT_SETTINGS, mode: 'robot', teamNumber: 2064 },
      validLayoutIds: ['reefscape-2025'],
      defaultLayoutId: 'reefscape-2025'
    });

    const firstRepo = controller.repository;
    const firstEntry = firstRepo.entry(selectedAutoTopic);
    const ws1 = MockWebSocket.instances[0];
    expect(ws1.url).toContain('ws://10.20.64.2:5810/nt/');

    ws1.open();
    firstEntry.set('Auto A');
    expect(ws1.dataSampleFrames().map((f) => f[3])).toEqual(['Auto A']);

    // Switching teams in robot mode replaces the repository and starts a fresh session
    controller.applySettings({ ...controller.settings, teamNumber: 1234 });

    expect(controller.repository).not.toBe(firstRepo);
    expect(controller.serverAddress).toBe('10.12.34.2');
    expect(ws1.closeCalls).toBe(1);
    expect(() => firstEntry.set('Stale')).toThrow();
    expect(MockWebSocket.instances).toHaveLength(2);

    const secondEntry = controller.repository.entry(selectedAutoTopic);
    expect(secondEntry.current).toEqual({ hasValue: false, value: null });

    const ws2 = MockWebSocket.instances[1];
    expect(ws2.url).toContain('ws://10.12.34.2:5810/nt/');
    ws2.open();

    const ws2Text = ws2.parsedTextMessages();
    expect(ws2Text.filter((m) => m.method === 'subscribe')).toHaveLength(1);
    expect(ws2Text.filter((m) => m.method === 'publish')).toHaveLength(0);
    expect(ws2.dataSampleFrames()).toHaveLength(0);

    controller.dispose();
  });
});
