<script lang="ts">
  import { Card, StatusPill, StatusTile, Switch } from '@frc2064/ui';
  import { CheckCircle2, CircleSlash, XCircle } from 'lucide-svelte';
  import type { NtRepository } from '$lib/nt/repository.svelte';
  import type { NtTopic } from '$lib/nt/types';

  interface Props {
    repository: NtRepository;
    name: string;
    topic: NtTopic<'boolean'>;
    isSwitch?: boolean;
    trueLabel?: string;
    falseLabel?: string;
    class?: string;
  }

  let {
    repository,
    name,
    topic,
    isSwitch = false,
    trueLabel = 'Active',
    falseLabel = 'Inactive',
    class: className = ''
  }: Props = $props();

  const entry = $derived(repository.entry(topic));
  const hasValue = $derived(entry.current.hasValue);
  const value = $derived(entry.current.value ?? false);

  const statusText = $derived(!hasValue ? 'Missing' : value ? trueLabel : falseLabel);
  const tileTone = $derived(!hasValue ? 'muted' : value ? 'success' : 'error');
  const pillTone = $derived(!hasValue ? 'neutral' : value ? 'success' : 'error');
  const icon = $derived(!hasValue ? CircleSlash : value ? CheckCircle2 : XCircle);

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
    <div class="min-w-0 space-y-1">
      <p class="type-title truncate">{name}</p>
      <StatusPill tone={pillTone} size="sm">{statusText}</StatusPill>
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
  <StatusTile title={name} status={statusText} statusTone={tileTone} {icon} class={className} />
{/if}
