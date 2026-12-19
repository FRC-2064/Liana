<script lang="ts">
  import { LandscapeBand, StatusPill } from '@frc2064/ui';
  import { Loader2, Settings, Wrench } from 'lucide-svelte';
  import type { AppController } from '$lib/app/controller.svelte';
  import { modeLabel } from '$lib/app/settings';

  interface Props {
    controller: AppController;
    onOpenSettings: () => void;
  }

  let { controller, onOpenSettings }: Props = $props();

  const connectionDescription = $derived(
    controller.settings.mode === 'robot'
      ? `Team ${controller.settings.teamNumber} · Waiting for roboRIO telemetry`
      : controller.settings.mode === 'simulation'
        ? 'Waiting for local NetworkTables 4 simulator'
        : 'Waiting for NetworkTables 4 telemetry'
  );

  function switchToUiTest(): void {
    controller.applySettings({
      ...controller.settings,
      mode: 'uiTest'
    });
  }
</script>

<div
  class="fixed inset-0 z-30 flex items-center justify-center overflow-y-auto p-4"
  style="background: color-mix(in srgb, var(--color-surface) 84%, transparent); backdrop-filter: blur(8px);"
  role="status"
  aria-live="polite"
  data-testid="connection-overlay"
>
  <div
    class="my-auto w-full max-w-xl overflow-hidden rounded-[28px]"
    style="background: var(--color-surface-container); box-shadow: var(--elev-3);"
  >
    <LandscapeBand
      variant="liana"
      title={`Connecting to ${modeLabel(controller.settings.mode)}`}
      description={connectionDescription}
      class="rounded-b-none"
    >
      <StatusPill tone="warning" size="sm">
        <Loader2 size={12} class="shrink-0 animate-spin" aria-hidden="true" />
        <span>Connecting</span>
      </StatusPill>
    </LandscapeBand>

    <div class="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7 sm:py-5">
      <div class="min-w-0">
        <p class="type-label-sm type-num" style="color: var(--color-on-surface-variant)">
          NetworkTables 4
        </p>
        <p
          class="type-body-sm type-mono truncate"
          style="color: var(--color-on-surface-variant)"
        >
          ws://{controller.serverAddress ?? 'none'}:5810
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button type="button" class="btn btn-tonal" onclick={onOpenSettings}>
          <Settings size={16} />
          <span>Settings</span>
        </button>
        <button type="button" class="btn btn-secondary" onclick={switchToUiTest}>
          <Wrench size={16} />
          <span>Switch to UI Test</span>
        </button>
      </div>
    </div>
  </div>
</div>
