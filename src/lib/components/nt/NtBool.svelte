<script lang="ts">
  import { Card, StatusText, StatusTile, Switch, type StatusTileTone, type StatusTone } from '@frc2064/ui';
  import { AlertTriangle, CheckCircle2, CircleMinus } from 'lucide-svelte';
  import type { NtRepository } from '$lib/nt/repository.svelte';
  import type { NtTopic } from '$lib/nt/types';

  interface Props {
    repository: NtRepository;
    name: string;
    topic: NtTopic<'boolean'>;
    isSwitch?: boolean;
    trueLabel?: string;
    falseLabel?: string;
    falseTone?: StatusTileTone;
    class?: string;
  }

  let {
    repository,
    name,
    topic,
    isSwitch = false,
    trueLabel = 'Active',
    falseLabel = 'Inactive',
    falseTone = 'muted',
    class: className = ''
  }: Props = $props();

  const entry = $derived(repository.entry(topic));
  const hasValue = $derived(entry.current.hasValue);
  const value = $derived(entry.current.value ?? false);

  const statusLabel = $derived(!hasValue ? 'Unbound' : value ? trueLabel : falseLabel);
  const tileTone = $derived<StatusTileTone>(!hasValue ? 'warning' : value ? 'success' : falseTone);
  const switchStatusTone = $derived<StatusTone>(
    !hasValue ? 'warning' : value ? 'success' : 'neutral'
  );
  const icon = $derived(
    !hasValue || (!value && (falseTone === 'warning' || falseTone === 'error'))
      ? AlertTriangle
      : value
        ? CheckCircle2
        : CircleMinus
  );

  function toggle(): void {
    if (!hasValue) return;
    entry.set(!value);
  }
</script>

{#if isSwitch}
  <Card
    interactive={hasValue}
    onclick={toggle}
    padding="md"
    class={`flex items-center justify-between gap-3 ${className}`}
  >
    <div class="min-w-0 space-y-0.5">
      <p class="type-title truncate">{name}</p>
      <StatusText label={statusLabel} tone={switchStatusTone} />
    </div>
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div onclick={(e) => e.stopPropagation()}>
      <Switch
        checked={value}
        disabled={!hasValue}
        ariaLabel={name}
        onchange={(next) => {
          if (hasValue) entry.set(next);
        }}
      />
    </div>
  </Card>
{:else}
  <StatusTile title={name} status={statusLabel} statusTone={tileTone} {icon} class={className} />
{/if}
