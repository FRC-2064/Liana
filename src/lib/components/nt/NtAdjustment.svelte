<script lang="ts">
  import { Card, StatusText } from '@frc2064/ui';
  import { Minus, Plus } from 'lucide-svelte';
  import { onDestroy } from 'svelte';
  import type { NtRepository } from '$lib/nt/repository.svelte';
  import type { NtTopic } from '$lib/nt/types';

  interface Props {
    repository: NtRepository;
    title: string;
    topic: NtTopic<'double'>;
    incrementAmount: number;
    minValue?: number;
    maxValue?: number;
    unit?: string;
    negativeText?: string;
    positiveText?: string;
    class?: string;
  }

  let {
    repository,
    title,
    topic,
    incrementAmount,
    minValue = -100,
    maxValue = 100,
    unit = '',
    negativeText = '-',
    positiveText = '+',
    class: className = ''
  }: Props = $props();

  const entry = $derived(repository.entry(topic));
  const hasValue = $derived(entry.current.hasValue);
  const value = $derived(entry.current.value);

  let holdTimeout: ReturnType<typeof setTimeout> | null = null;
  let holdInterval: ReturnType<typeof setInterval> | null = null;
  let flashTimer: ReturnType<typeof setTimeout> | null = null;
  let flashingDir = $state<'neg' | 'pos' | null>(null);

  function clamp(val: number): number {
    return Math.min(maxValue, Math.max(minValue, val));
  }

  function stepBy(delta: number, dir: 'neg' | 'pos'): void {
    const curr = entry.current;
    if (!curr.hasValue || curr.value === null) return;
    // Avoid floating point drift (e.g. 0.1 + 0.2 = 0.30000000000000004)
    const next = Math.round(clamp(curr.value + delta) * 10000) / 10000;
    entry.set(next);

    flashingDir = dir;
    if (flashTimer) clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      flashingDir = null;
    }, 110);
  }

  function startHold(delta: number, dir: 'neg' | 'pos'): void {
    stopHold();
    stepBy(delta, dir);
    holdTimeout = setTimeout(() => {
      holdInterval = setInterval(() => stepBy(delta, dir), 100);
    }, 500);
  }

  function stopHold(): void {
    if (holdTimeout !== null) {
      clearTimeout(holdTimeout);
      holdTimeout = null;
    }
    if (holdInterval !== null) {
      clearInterval(holdInterval);
      holdInterval = null;
    }
  }

  onDestroy(() => {
    stopHold();
    if (flashTimer) clearTimeout(flashTimer);
  });

  const isBipolar = $derived(minValue < 0 && maxValue > 0);

  const barMetrics = $derived.by(() => {
    if (!hasValue || value === null) return { leftPct: 0, widthPct: 0 };
    if (isBipolar) {
      const span = Math.max(Math.abs(minValue), Math.abs(maxValue)) || 1;
      const normalized = Math.max(-1, Math.min(1, value / span));
      const widthPct = Math.abs(normalized) * 50;
      const leftPct = normalized >= 0 ? 50 : 50 - widthPct;
      return { leftPct, widthPct };
    }
    const range = maxValue - minValue || 1;
    const pct = Math.max(0, Math.min(100, ((value - minValue) / range) * 100));
    return { leftPct: 0, widthPct: pct };
  });

  const formattedValue = $derived(value === null ? '--' : value.toFixed(1));
  const rangeLabel = $derived(`${minValue}–${maxValue}${unit ? ` ${unit}` : ''}`);
</script>

<Card padding="md" class={`space-y-4 ${className}`}>
  <div class="flex items-center justify-between gap-2">
    <h3 class="type-title truncate">{title}</h3>
    <StatusText
      label={hasValue ? 'Bound' : 'Unbound'}
      tone={hasValue ? 'success' : 'warning'}
      fallback={rangeLabel}
      class="shrink-0"
    />
  </div>

  <div class="grid grid-cols-[minmax(68px,1fr)_minmax(96px,1.35fr)_minmax(68px,1fr)] items-center gap-2 sm:grid-cols-[minmax(88px,1fr)_minmax(120px,1.4fr)_minmax(88px,1fr)] sm:gap-3">
    <button
      type="button"
      class="nt-hold-btn w-full"
      disabled={!hasValue}
      data-flashing={flashingDir === 'neg' ? 'true' : 'false'}
      aria-label={`Decrease ${title}`}
      onpointerdown={(e) => {
        if (e.button !== 0 || !hasValue) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        startHold(-incrementAmount, 'neg');
      }}
      onpointerup={stopHold}
      onpointercancel={stopHold}
      onkeydown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          stepBy(-incrementAmount, 'neg');
        }
      }}
    >
      {#if negativeText === '-'}
        <Minus size={18} />
      {:else}
        <span>{negativeText}</span>
      {/if}
    </button>

    <div class="space-y-2 text-center">
      <p
        class="type-metric type-num"
        style={`color: ${hasValue ? 'var(--color-on-surface)' : 'var(--color-on-surface-subtle)'}`}
        data-testid="nt-adjustment-value"
      >
        {formattedValue}{#if unit && value !== null}<span
            class="type-body-sm ml-1"
            style="color: var(--color-on-surface-variant)">{unit}</span
          >{/if}
      </p>

      <div
        class="relative h-2.5 w-full overflow-hidden rounded-full"
        style="background: var(--color-surface-container-highest)"
      >
        {#if isBipolar}
          <div
            class="absolute top-0 bottom-0 left-1/2 w-0.5 -translate-x-1/2"
            style="background: var(--color-on-surface-subtle); opacity: 0.4"
          ></div>
        {/if}
        {#if hasValue && barMetrics.widthPct > 0}
          <div
            class="absolute top-0 bottom-0 rounded-full transition-all"
            style={`left: ${barMetrics.leftPct}%; width: ${barMetrics.widthPct}%; background: var(--color-primary); transition-duration: var(--dur-short-effects);`}
          ></div>
        {/if}
      </div>
    </div>

    <button
      type="button"
      class="nt-hold-btn w-full"
      disabled={!hasValue}
      data-flashing={flashingDir === 'pos' ? 'true' : 'false'}
      aria-label={`Increase ${title}`}
      onpointerdown={(e) => {
        if (e.button !== 0 || !hasValue) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        startHold(incrementAmount, 'pos');
      }}
      onpointerup={stopHold}
      onpointercancel={stopHold}
      onkeydown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          stepBy(incrementAmount, 'pos');
        }
      }}
    >
      {#if positiveText === '+'}
        <Plus size={18} />
      {:else}
        <span>{positiveText}</span>
      {/if}
    </button>
  </div>
</Card>
