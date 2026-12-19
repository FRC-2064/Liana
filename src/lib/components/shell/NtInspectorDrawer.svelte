<script lang="ts">
  import {
    EmptyState,
    M3Drawer,
    M3Input,
    SegmentedList,
    SegmentedRow,
    StatusPill
  } from '@frc2064/ui';
  import { Radio } from 'lucide-svelte';
  import type { AppController } from '$lib/app/controller.svelte';
  import { formatNtValue } from '$lib/nt/types';

  interface Props {
    open: boolean;
    controller: AppController;
    onclose: () => void;
  }

  let { open, controller, onclose }: Props = $props();

  let query = $state('');

  const filteredEntries = $derived.by(() => {
    const q = query.trim().toLowerCase();
    const list = [...controller.repository.entries].sort((a, b) => a.path.localeCompare(b.path));
    if (!q) return list;
    return list.filter(
      (entry) => entry.path.toLowerCase().includes(q) || entry.type.toLowerCase().includes(q)
    );
  });
</script>

<M3Drawer
  {open}
  title="NetworkTables inspector"
  description="Live values for every topic bound by the active layout."
  {onclose}
>
  <div class="space-y-4">
    <M3Input
      type="search"
      compact
      placeholder="Filter topic paths…"
      bind:value={query}
    />

    {#if filteredEntries.length === 0}
      <EmptyState
        icon={Radio}
        title="No matching topics"
        description="Switch layouts or clear the filter to inspect bound NetworkTables topics."
      />
    {:else}
      <SegmentedList ariaLabel="Active NetworkTables topics">
        {#each filteredEntries as item (item.path)}
          <SegmentedRow title={item.path} meta={item.type}>
            {#snippet trailing()}
              <div class="flex flex-col items-end gap-1">
                <span class="type-title type-num max-w-[140px] truncate">
                  {item.hasValue ? formatNtValue(item.value) : '—'}
                </span>
                <StatusPill tone={item.hasValue ? 'success' : 'neutral'} size="sm">
                  {item.hasValue ? 'Live' : 'Missing'}
                </StatusPill>
              </div>
            {/snippet}
          </SegmentedRow>
        {/each}
      </SegmentedList>
    {/if}
  </div>
</M3Drawer>
