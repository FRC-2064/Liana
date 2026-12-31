<script lang="ts">
  import { Card, LandscapeScene, StatusText } from '@frc2064/ui';
  import { Timer } from 'lucide-svelte';
  import type { NtRepository } from '$lib/nt/repository.svelte';
  import type { NtTopic } from '$lib/nt/types';

  interface Props {
    repository: NtRepository;
    topic: NtTopic<'double'>;
    label?: string;
    flashStartTime?: number;
    flashEndTime?: number;
    class?: string;
  }

  let {
    repository,
    topic,
    label = 'Match time',
    flashStartTime = 30,
    flashEndTime = 25,
    class: className = ''
  }: Props = $props();

  const entry = $derived(repository.entry(topic));
  const seconds = $derived(entry.current.hasValue ? entry.current.value : null);

  let flash = $state(false);
  let lastSecond: number | null = null;

  $effect(() => {
    const s = seconds;
    if (s === null) {
      flash = false;
      lastSecond = null;
      return;
    }
    const whole = Math.floor(s);
    if (s <= flashStartTime && s > flashEndTime && whole !== lastSecond) {
      flash = !flash;
    } else if (s <= flashEndTime || s > flashStartTime) {
      flash = false;
    }
    lastSecond = whole;
  });

  const formatted = $derived.by(() => {
    if (seconds === null || seconds < 0) return '--:--';
    const total = Math.floor(seconds);
    const mins = Math.floor(total / 60);
    const secs = String(total % 60).padStart(2, '0');
    return `${mins}:${secs}`;
  });

  const phase = $derived.by(() => {
    if (seconds === null) {
      return { text: 'Unbound', tone: 'warning' as const };
    }
    if (seconds < 0) {
      return { text: 'Waiting', tone: 'neutral' as const };
    }
    if (seconds === 0) {
      return { text: 'Match over', tone: 'neutral' as const };
    }
    if (seconds <= flashStartTime) {
      return { text: 'Endgame', tone: 'warning' as const };
    }
    return { text: 'Live', tone: 'success' as const };
  });
</script>

<Card class={`@container relative flex flex-col items-center justify-center gap-2 overflow-hidden text-center ${className}`} padding="lg">
  <LandscapeScene variant="liana" class="opacity-75" />
  <div class="relative flex w-full flex-wrap items-center gap-x-2.5 gap-y-1">
    <span class="type-label flex items-center gap-1.5" style="color: var(--color-on-surface-variant)">
      <Timer size={16} />
      <span>{label}</span>
    </span>
    <span aria-hidden="true" style="color: var(--color-on-surface-subtle)">·</span>
    <StatusText label={phase.text} tone={phase.tone} />
  </div>

  <p
    class="relative type-metric-hero type-num py-1 transition-colors"
    class:nt-timer-flash={flash}
    style={!flash
      ? `font-size: clamp(2.75rem, 5vw, 4.5rem); line-height: 1.05; color: ${seconds === null ? 'var(--color-on-surface-subtle)' : 'var(--color-on-surface)'}`
      : 'font-size: clamp(2.75rem, 5vw, 4.5rem); line-height: 1.05;'}
    data-testid="nt-timer-value"
  >
    {formatted}
  </p>
</Card>
