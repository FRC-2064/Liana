// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { ExampleTopics } from '$lib/layouts/example/topics';
import { MockWebSocket } from '$lib/nt/testing/MockWebSocket';
import { MemoryNtRepository, Nt4Repository, type NtRepository } from '$lib/nt/repository.svelte';
import NtMomentary from './NtMomentary.svelte';
import NtAdjustment from './NtAdjustment.svelte';

let repo: NtRepository;
let component: ReturnType<typeof mount> | undefined;

beforeEach(() => {
  vi.useFakeTimers();
  repo = new MemoryNtRepository();
  // jsdom does not implement pointer capture.
  Object.assign(HTMLElement.prototype, {
    setPointerCapture: vi.fn(),
    hasPointerCapture: () => true,
    releasePointerCapture: vi.fn()
  });
});

afterEach(async () => {
  if (component) await unmount(component);
  repo.dispose();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function pointer(target: EventTarget, type: string, pointerId = 1) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true });
  target.dispatchEvent(Object.assign(event, { pointerId }));
  flushSync();
  return event;
}

function momentary() {
  const topic = ExampleTopics.momentary;
  const writes = vi.spyOn(repo.entry(topic), 'set');
  component = mount(NtMomentary, { target: document.body, props: { repository: repo, topic, name: 'Hold' } });
  return { button: document.querySelector('button')!, writes };
}

it('keeps one owner through long presses, duplicate clicks and 100 releases outside', () => {
  const { button, writes } = momentary();
  for (let i = 0; i < 100; i++) {
    pointer(button, 'pointerdown');
    pointer(button, 'pointerdown', 2);
    pointer(button, 'pointerup', 2);
    vi.advanceTimersByTime(2000);
    expect(pointer(button, 'contextmenu').defaultPrevented).toBe(true);
    expect(button.dataset.held).toBe('true');
    pointer(window, 'pointerup');
    button.click();
    expect(button.dataset.held).toBe('false');
  }
  expect(writes.mock.calls.flat()).toEqual(Array(100).fill([true, false]).flat());
});

it.each(['pointercancel', 'lostpointercapture', 'blur', 'pagehide', 'hidden', 'dispose', 'unmount'])(
  'releases exactly once on %s', async (reason) => {
    const { button, writes } = momentary();
    pointer(button, 'pointerdown');
    if (reason === 'dispose') repo.dispose();
    else if (reason === 'unmount') {
      await unmount(component!);
      component = undefined;
    } else if (reason === 'hidden') {
      vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
      document.dispatchEvent(new Event('visibilitychange'));
    } else if (reason === 'blur' || reason === 'pagehide') window.dispatchEvent(new Event(reason));
    else pointer(button, reason);
    pointer(window, 'pointerup');
    expect(writes.mock.calls).toEqual([[true], [false]]);
  }
);

it.each(['Enter', ' '])('holds with %j without auto-repeat or reactivation after release', (key) => {
  const { button, writes } = momentary();
  for (const repeat of [false, true]) {
    button.dispatchEvent(new KeyboardEvent('keydown', { key, repeat, bubbles: true }));
  }
  window.dispatchEvent(new KeyboardEvent('keyup', { key }));
  button.dispatchEvent(new KeyboardEvent('keydown', { key, repeat: true, bubbles: true }));
  expect(writes.mock.calls).toEqual([[true], [false]]);
});

it('preserves adjustment timing, limits and keyboard steps and cancels both timers', () => {
  const topic = ExampleTopics.shotOffset;
  const entry = repo.entry(topic);
  component = mount(NtAdjustment, { target: document.body, props: {
    repository: repo, title: 'Offset', topic, incrementAmount: 0.5, maxValue: 2
  } });
  const [minus, plus] = document.querySelectorAll('button');
  pointer(plus, 'pointerdown');
  pointer(plus, 'pointerup');
  vi.advanceTimersByTime(1000);
  expect(entry.current.value).toBe(0.5);
  pointer(plus, 'pointerdown');
  pointer(minus, 'pointerdown', 2);
  vi.advanceTimersByTime(599);
  expect(entry.current.value).toBe(1);
  vi.advanceTimersByTime(1);
  expect(entry.current.value).toBe(1.5);
  window.dispatchEvent(new Event('blur'));
  vi.advanceTimersByTime(1000);
  expect(entry.current.value).toBe(1.5);
  pointer(plus, 'pointerdown');
  vi.advanceTimersByTime(900);
  pointer(plus, 'pointercancel');
  expect(entry.current.value).toBe(2);
  minus.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
  expect(entry.current.value).toBe(1.5);
});

it('requires a bound simulator topic and replays only false after an interrupted hold', () => {
  vi.stubGlobal('WebSocket', MockWebSocket);
  repo = new Nt4Repository('127.0.0.1:5810');
  const first = MockWebSocket.instances[0];
  first.open();
  const { button } = momentary();
  expect(button.disabled).toBe(true);
  pointer(button, 'pointerdown');
  expect(first.dataSampleFrames()).toEqual([]);
  first.receiveText([{ method: 'announce', params: {
    id: 42, name: 'Liana/Example/Momentary', type: 'boolean', properties: {}
  } }]);
  first.receiveBinary([42, 0, 0, false]);
  flushSync();
  expect(button.disabled).toBe(false);
  pointer(button, 'pointerdown');
  expect(first.dataSampleFrames().map((frame) => frame[3])).toEqual([true]);
  first.closeFromServer();
  flushSync();
  expect(button.dataset.held).toBe('false');
  expect(button.disabled).toBe(true);
  vi.advanceTimersByTime(1000);
  const second = MockWebSocket.instances[1];
  second.open();
  flushSync();
  expect(second.dataSampleFrames().map((frame) => frame[3])).toEqual([false]);
  pointer(button, 'pointerdown');
  pointer(button, 'pointercancel');
  expect(second.dataSampleFrames().map((frame) => frame[3])).toEqual([false, true, false]);
});
