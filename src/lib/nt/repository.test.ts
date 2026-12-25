import { describe, expect, it } from 'vitest';
import type { Nt4Transport } from './nt4Client';
import { MemoryNtRepository, Nt4Repository } from './repository.svelte';
import { convertNtPayload, resolveNtTopicPath, type NtTopic, type NtTypeName } from './types';

class FakeTransport implements Nt4Transport {
  isConnected = false;
  serverAddress = '10.20.64.2';
  subscribeCount = 0;
  unsubscribeCount = 0;
  publishCount = 0;
  unpublishCount = 0;
  samples: unknown[] = [];
  reconnects: string[] = [];
  private listeners = new Set<(connected: boolean) => void>();
  private subCallbacks = new Map<number, (val: unknown) => void>();
  private nextId = 1;

  onConnectionChange(listener: (connected: boolean) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  setConnected(connected: boolean): void {
    this.isConnected = connected;
    for (const l of this.listeners) l(connected);
  }

  subscribe(_path: string, _interval: number, onValue: (value: unknown) => void): number {
    this.subscribeCount++;
    const id = this.nextId++;
    this.subCallbacks.set(id, onValue);
    return id;
  }

  emit(value: unknown): void {
    for (const cb of this.subCallbacks.values()) cb(value);
  }

  unsubscribe(subscriptionId: number): void {
    this.unsubscribeCount++;
    this.subCallbacks.delete(subscriptionId);
  }

  publish(_path: string, _ntType: NtTypeName): number {
    this.publishCount++;
    return this.nextId++;
  }

  unpublish(_publicationId: number): void {
    this.unpublishCount++;
  }

  addSample(_publicationId: number, value: unknown): void {
    this.samples.push(value);
  }

  reconnect(serverAddress: string): void {
    this.serverAddress = serverAddress;
    this.reconnects.push(serverAddress);
  }

  dispose(): void {
    this.listeners.clear();
    this.subCallbacks.clear();
  }
}

describe('NT types and payload conversion', () => {
  it('strips one optional leading slash and rejects empty paths', () => {
    expect(resolveNtTopicPath('Robot/Value')).toBe('Liana/Robot/Value');
    expect(resolveNtTopicPath('/Robot/Value')).toBe('Liana/Robot/Value');
    expect(() => resolveNtTopicPath('/')).toThrow();
    expect(() => resolveNtTopicPath('')).toThrow();
  });

  it('converts supported payloads safely', () => {
    expect(convertNtPayload('boolean', true)).toBe(true);
    expect(convertNtPayload('boolean', 'yes')).toBeNull();
    expect(convertNtPayload('int', 2.9)).toBe(2);
    expect(convertNtPayload('double', 2)).toBe(2);
    expect(convertNtPayload('string', 'auto')).toBe('auto');
    expect(convertNtPayload('int[]', [1.2, 2])).toEqual([1, 2]);
    expect(convertNtPayload('double[]', [1, 2.5])).toEqual([1, 2.5]);
    expect(convertNtPayload('string[]', [1, 'a'])).toEqual(['1', 'a']);
    expect(convertNtPayload('boolean[]', [true, false])).toEqual([true, false]);
  });
});

describe('MemoryNtRepository', () => {
  it('shares entries, seeds testValue, and writes locally', () => {
    const repo = new MemoryNtRepository();
    const topic: NtTopic<'string'> = { path: '/Shared', type: 'string', testValue: 'A' };
    const first = repo.entry(topic);
    const second = repo.entry(topic);

    expect(first).toBe(second);
    expect(first.current).toEqual({ hasValue: true, value: 'A' });
    expect(repo.isConnected).toBe(true);
    expect(repo.serverAddress).toBeNull();

    let observed: unknown = null;
    first.subscribe((v) => {
      observed = v.value;
    });
    second.set('B');
    expect(first.current.value).toBe('B');
    expect(observed).toBe('B');

    repo.dispose();
    expect(() => repo.entry(topic)).toThrow();
  });

  it('rejects conflicting declarations on the same resolved path', () => {
    const repo = new MemoryNtRepository();
    repo.entry({ path: 'Same', type: 'int', testValue: 0 });
    expect(() =>
      repo.entry({ path: '/Same', type: 'int', testValue: 0, interval: 0.1 })
    ).toThrow();
    expect(() => repo.entry({ path: 'Same', type: 'double', testValue: 0 })).toThrow();
  });
});

describe('Nt4Repository', () => {
  it('subscribes once, starts missing, publishes lazily, and receives updates', () => {
    const transport = new FakeTransport();
    const repo = new Nt4Repository('10.20.64.2', transport);
    const topic: NtTopic<'double'> = { path: '/Robot/Speed', type: 'double', testValue: 4 };

    const first = repo.entry(topic);
    const second = repo.entry(topic);

    expect(first).toBe(second);
    expect(transport.subscribeCount).toBe(1);
    expect(first.current.hasValue).toBe(false);
    expect(transport.publishCount).toBe(0);

    first.set(8);
    first.set(9);
    expect(transport.publishCount).toBe(1);
    expect(transport.samples).toEqual([8, 9]);
    expect(first.current.value).toBe(9);

    transport.emit(2.5);
    expect(first.current.value).toBe(2.5);

    transport.setConnected(true);
    expect(repo.isConnected).toBe(true);

    const observed: Array<boolean> = [];
    first.subscribe((v) => observed.push(v.hasValue));

    repo.reconnect('10.12.34.2');
    expect(transport.reconnects).toEqual(['10.12.34.2']);
    expect(repo.serverAddress).toBe('10.12.34.2');
    expect(transport.unpublishCount).toBe(1);
    expect(first.current).toEqual({ hasValue: false, value: null });
    expect(first.updatedAt).toBeNull();
    expect(observed).toEqual([false]);

    // Writing after switching endpoints publishes cleanly to the new endpoint
    first.set(3.5);
    expect(transport.publishCount).toBe(2);
    expect(transport.samples).toEqual([8, 9, 3.5]);

    repo.dispose();
    expect(transport.unsubscribeCount).toBe(1);
    expect(transport.unpublishCount).toBe(2);
    expect(() => repo.entry(topic)).toThrow();
  });
});
