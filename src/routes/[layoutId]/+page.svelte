<script lang="ts">
  import { PageHeader, StatusText } from '@frc2064/ui';
  import { page } from '$app/state';
  import { getAppController, getShellActions } from '$lib/app/context';
  import { lookupLayout } from '$lib/layouts/registry';

  const controller = getAppController();
  const shellActions = getShellActions();

  const layout = $derived(lookupLayout(page.params.layoutId ?? controller.settings.layoutId));
  const LayoutComponent = $derived(layout.component);

  const unboundCount = $derived(
    controller.repository.entries.filter((entry) => !entry.hasValue).length
  );

  $effect(() => {
    if (layout.id !== controller.settings.layoutId) {
      controller.selectLayout(layout.id);
    }
  });
</script>

<svelte:head>
  <title>{layout.name} · Liana</title>
</svelte:head>

<PageHeader title={layout.name} description={layout.description} compactMobile>
  {#snippet actions()}
    {#if unboundCount > 0}
      <button
        type="button"
        class="btn btn-text btn-sm"
        onclick={() => shellActions?.openInspector('unbound')}
        title="Inspect unbound NetworkTables topics"
      >
        <StatusText
          label={`${unboundCount} unbound`}
          tone="warning"
        />
      </button>
    {/if}
  {/snippet}
</PageHeader>

<LayoutComponent {controller} />
