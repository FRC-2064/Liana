<script lang="ts">
  import {
    EmptyState,
    FilterBar,
    M3Drawer,
    SegmentedList,
    SegmentedRow,
    StatusPill,
    StatusText,
    type FilterOption
  } from '@frc2064/ui';
  import { Radio } from 'lucide-svelte';
  import type { InspectorFilter } from '$lib/app/context';
  import type { AppController } from '$lib/app/controller.svelte';
  import type { NtEntrySnapshot } from '$lib/nt/repository.svelte';
  import { formatNtValue } from '$lib/nt/types';

  interface Props {
    open: boolean;
    controller: AppController;
    statusFilter?: InspectorFilter;
    onclose: () => void;
  }

  let {
    open,
    controller,
    statusFilter = $bindable<InspectorFilter>('all'),
    onclose
  }: Props = $props();

  let query = $state('');

  const sortedEntries = $derived(
    [...controller.repository.entries].sort((a, b) => {
      // Surface unbound topics first so issues never hide below live telemetry
      if (a.hasValue !== b.hasValue) return a.hasValue ? 1 : -1;
      return a.path.localeCompare(b.path);
    })
  );

  const unboundCount = $derived(sortedEntries.filter((e) => !e.hasValue).length);
  const liveCount = $derived(sortedEntries.length - unboundCount);

  const filterOptions = $derived<FilterOption[]>([
    { value: 'all', label: 'All', count: sortedEntries.length },
    {
      value: 'unbound',
      label: 'Unbound',
      count: unboundCount,
      tone: unboundCount > 0 ? 'warning' : 'default'
    },
    { value: 'live', label: 'Live', count: liveCount }
  ]);

  const filteredEntries = $derived.by(() => {
    const q = query.trim().toLowerCase();
    return sortedEntries.filter((entry) => {
      if (statusFilter === 'unbound' && entry.hasValue) return false;
      if (statusFilter === 'live' && !entry.hasValue) return false;
      if (!q) return true;
      return (
        entry.path.toLowerCase().includes(q) ||
        entry.type.toLowerCase().includes(q) ||
        formatNtValue(entry.value).toLowerCase().includes(q)
      );
    });
  });

  function formatCadence(intervalSec: number): string {
    const hz = Math.round(1 / intervalSec);
    return `${hz} Hz`;
  }

  function formatUpdatedTime(updatedAt: number | null): string {
    if (updatedAt === null) return 'Never received';
    return new Date(updatedAt).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  }

  function topicContext(entry: NtEntrySnapshot): string {
    return formatCadence(entry.interval);
  }
</script>

<M3Drawer
  {open}
  title="NetworkTables inspector"
  description="Live values and bindings for every topic subscribed by Liana."
  hideDescriptionOnMobile
  mobileBottom
  {onclose}
>
  <div class="space-y-4">
    <FilterBar
      options={filterOptions}
      bind:value={statusFilter}
      optionsLabel="Filter topics by binding state"
      mobileOptions="scroll"
      bind:search={query}
      searchPlaceholder="Filter topic paths…"
      showSearch
    />

    {#if filteredEntries.length === 0}
      <EmptyState
        icon={Radio}
        title="No matching topics"
        description={statusFilter === 'unbound'
          ? 'Every subscribed NetworkTables topic currently has a live value.'
          : 'Switch layouts or clear the filter to inspect bound NetworkTables topics.'}
      />
    {:else}
      <SegmentedList ariaLabel="Active NetworkTables topics">
        {#each filteredEntries as item (item.path)}
          <SegmentedRow title={item.path} meta={item.type} expandable>
            {#snippet trailing()}
              <div class="flex flex-col items-end gap-0.5 text-right">
                <span class="type-title type-num max-w-[132px] truncate">
                  {item.hasValue ? formatNtValue(item.value) : '—'}
                </span>
                <StatusText
                  label={item.hasValue ? 'Live' : 'Unbound'}
                  tone={item.hasValue ? 'success' : 'warning'}
                  fallback={topicContext(item)}
                />
              </div>
            {/snippet}

            {#snippet detail()}
              <div class="space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <StatusPill tone={item.hasValue ? 'success' : 'warning'} size="sm">
                    {item.hasValue ? 'Live' : 'Unbound'}
                  </StatusPill>
                  <span class="type-body-sm type-num" style="color: var(--color-on-surface-variant)">
                    {Math.round(item.interval * 1000)} ms · {formatCadence(item.interval)}
                  </span>
                </div>

                <div class="space-y-1.5">
                  <div>
                    <p class="type-label-sm" style="color: var(--color-on-surface-subtle)">
                      NT4 topic path
                    </p>
                    <p class="type-body-sm type-mono break-all" style="color: var(--color-on-surface)">
                      {item.path}
                    </p>
                  </div>

                  <div class="grid grid-cols-2 gap-2 pt-1">
                    <div>
                      <p class="type-label-sm" style="color: var(--color-on-surface-subtle)">
                        Type
                      </p>
                      <p class="type-body-sm type-mono">{item.type}</p>
                    </div>
                    <div>
                      <p class="type-label-sm" style="color: var(--color-on-surface-subtle)">
                        Last update
                      </p>
                      <p class="type-body-sm type-num">{formatUpdatedTime(item.updatedAt)}</p>
                    </div>
                  </div>

                  <div class="pt-1">
                    <p class="type-label-sm" style="color: var(--color-on-surface-subtle)">
                      Current value
                    </p>
                    <p class="type-body-sm type-mono break-words">
                      {item.hasValue ? formatNtValue(item.value) : 'Waiting for robot publisher'}
                    </p>
                  </div>
                </div>
              </div>
            {/snippet}
          </SegmentedRow>
        {/each}
      </SegmentedList>
    {/if}
  </div>
</M3Drawer>
