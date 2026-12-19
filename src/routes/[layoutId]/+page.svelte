<script lang="ts">
  import { page } from '$app/state';
  import { getAppController } from '$lib/app/context';
  import { lookupLayout } from '$lib/layouts/registry';

  const controller = getAppController();

  const layout = $derived(lookupLayout(page.params.layoutId ?? controller.settings.layoutId));
  const LayoutComponent = $derived(layout.component);

  $effect(() => {
    if (layout.id !== controller.settings.layoutId) {
      controller.selectLayout(layout.id);
    }
  });
</script>

<svelte:head>
  <title>{layout.name} · Liana</title>
</svelte:head>

<LayoutComponent {controller} />
