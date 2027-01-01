<script lang="ts">
  import { onDestroy } from 'svelte';
  import type { NtRepository } from '$lib/nt/repository.svelte';
  import type { NtTopic } from '$lib/nt/types';
  import { createHold } from './hold';

  interface Props {
    repository: NtRepository;
    topic: NtTopic<'boolean'>;
    name: string;
    class?: string;
  }

  let { repository, topic, name, class: className = '' }: Props = $props();
  const entry = $derived(repository.entry(topic));
  const hold = createHold();
  let active = $state(false);
  const handlers = hold.handlers(() => repository, () => {
    const target = entry;
    target.set(true);
    active = true;
    return () => {
      active = false;
      target.set(false);
    };
  });
  onDestroy(hold.stop);
</script>

<button
  type="button"
  class={`nt-hold-btn w-full ${className}`}
  disabled={!repository.isConnected || !entry.current.hasValue}
  data-held={active}
  aria-pressed={active}
  {...handlers}
>
  {name}
  {#if active}<span aria-hidden="true">· Active</span>
  {:else if !repository.isConnected}<span>· Offline</span>
  {:else if !entry.current.hasValue}<span>· Unbound</span>{/if}
</button>
