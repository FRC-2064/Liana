<script module lang="ts">
  export interface NtButtonOption<V> {
    value: V;
    label: string;
  }

  export interface NtButtonItemState {
    isSelected: boolean;
    isMissing: boolean;
    select: () => void;
  }
</script>

<script lang="ts" generics="K extends 'string' | 'int'">
  import { SegmentedToggle, type SegmentedOption } from '@frc2064/ui';
  import type { Snippet } from 'svelte';
  import type { NtRepository } from '$lib/nt/repository.svelte';
  import type { NtTopic, NtValueTypeMap } from '$lib/nt/types';

  interface Props {
    repository: NtRepository;
    topic: NtTopic<K>;
    options: NtButtonOption<NtValueTypeMap[K]>[];
    variant?: 'tiles' | 'segmented';
    direction?: 'row' | 'column' | 'grid';
    columnsClass?: string;
    ariaLabel?: string;
    class?: string;
    customLayout?: Snippet<
      [Array<{ option: NtButtonOption<NtValueTypeMap[K]>; state: NtButtonItemState }>]
    >;
  }

  let {
    repository,
    topic,
    options,
    variant = 'tiles',
    direction = 'row',
    columnsClass = 'grid-cols-2 sm:grid-cols-3',
    ariaLabel = 'Option selector',
    class: className = '',
    customLayout
  }: Props = $props();

  const entry = $derived(repository.entry(topic));
  const current = $derived(entry.current);

  const items = $derived(
    options.map((option) => ({
      option,
      state: {
        isSelected: current.hasValue && current.value === option.value,
        isMissing: !current.hasValue,
        select: () => entry.set(option.value)
      }
    }))
  );

  const segmentedOptions = $derived<SegmentedOption[]>(
    options.map((opt) => ({
      value: String(opt.value),
      label: opt.label
    }))
  );

  const segmentedValue = $derived(current.hasValue && current.value !== null ? String(current.value) : '');

  function handleSegmentedChange(nextStr: string): void {
    const match = options.find((opt) => String(opt.value) === nextStr);
    if (match) entry.set(match.value);
  }
</script>

{#if customLayout}
  {@render customLayout(items)}
{:else if variant === 'segmented'}
  <div class={`w-full ${className}`}>
    <SegmentedToggle
      options={segmentedOptions}
      value={segmentedValue}
      onchange={handleSegmentedChange}
      responsive
      {ariaLabel}
      class="segmented-full w-full"
    />
  </div>
{:else}
  <div
    role="group"
    aria-label={ariaLabel}
    class={direction === 'column'
      ? `flex flex-col gap-2.5 ${className}`
      : direction === 'grid'
        ? `grid gap-2.5 ${columnsClass} ${className}`
        : `flex flex-wrap justify-center gap-2.5 ${className}`}
  >
    {#each items as { option, state } (option.value)}
      <button
        type="button"
        class="nt-option-tile"
        class:w-full={direction === 'column' || direction === 'grid'}
        data-selected={state.isSelected ? 'true' : 'false'}
        data-missing={state.isMissing ? 'true' : 'false'}
        aria-pressed={state.isSelected}
        onclick={state.select}
      >
        {option.label}
      </button>
    {/each}
  </div>
{/if}
