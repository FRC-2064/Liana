<script lang="ts">
  import { PageHeader } from '@frc2064/ui';
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';
  import { getAppController } from '$lib/app/context';
  import { lookupLayout } from '$lib/layouts/registry';

  const controller = getAppController();
  const activeLayout = $derived(lookupLayout(controller.settings.layoutId));
  const ActiveComponent = $derived(activeLayout.component);

  onMount(() => {
    goto(`/${controller.settings.layoutId}`, { replaceState: true });
  });
</script>

<PageHeader title={activeLayout.name} description={activeLayout.description} compactMobile />
<ActiveComponent {controller} />
