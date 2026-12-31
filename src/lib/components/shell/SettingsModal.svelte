<script lang="ts">
  import {
    Card,
    M3Input,
    M3Modal,
    M3Select,
    SegmentedToggle,
    StatusText,
    toasts,
    type SegmentedOption
  } from '@frc2064/ui';
  import { RefreshCw } from 'lucide-svelte';
  import type { AppController } from '$lib/app/controller.svelte';
  import {
    isValidTeamNumber,
    robotAddressForTeam,
    type AppSettings,
    type LianaConnectionMode
  } from '$lib/app/settings';
  import { LAYOUTS } from '$lib/layouts/registry';

  interface Props {
    open: boolean;
    controller: AppController;
    onclose: () => void;
    onsaved?: (settings: AppSettings) => void;
  }

  let { open, controller, onclose, onsaved }: Props = $props();

  let teamInput = $state('2064');
  let mode = $state<LianaConnectionMode>('robot');
  let layoutId = $state('reefscape-2025');
  let gifBasePath = $state('static/gifs');
  let remoteDeployDir = $state('/home/lvuser/deploy');

  // Re-seed draft fields whenever modal opens
  $effect(() => {
    if (open) {
      teamInput = String(controller.settings.teamNumber);
      mode = controller.settings.mode;
      layoutId = controller.settings.layoutId;
      gifBasePath = controller.settings.gifBasePath;
      remoteDeployDir = controller.settings.remoteDeployDir;
      controller.refreshSyncStatus();
    }
  });

  const parsedTeam = $derived(/^\d+$/.test(teamInput.trim()) ? Number.parseInt(teamInput.trim(), 10) : null);
  const teamValid = $derived(isValidTeamNumber(parsedTeam));
  const gifValid = $derived(gifBasePath.trim().length > 0);
  const deployValid = $derived(remoteDeployDir.trim().length > 0);
  const formValid = $derived(teamValid && gifValid && deployValid);

  const teamHelper = $derived(
    teamValid && parsedTeam !== null
      ? `Robot NT4 address: ${robotAddressForTeam(parsedTeam)}:5810`
      : undefined
  );
  const teamError = $derived(teamValid ? undefined : 'Enter a valid FRC team number (1–25599)');

  const modeOptions: SegmentedOption[] = [
    { value: 'robot', label: 'Robot' },
    { value: 'simulation', label: 'Simulation' },
    { value: 'uiTest', label: 'UI Test' }
  ];

  const layoutOptions = LAYOUTS.map((layout) => ({
    value: layout.id,
    label: `${layout.name} — ${layout.description}`
  }));

  const syncSummary = $derived.by(() => {
    if (!controller.syncStatus.syncedAt) return '';
    const parts = [
      `${controller.syncStatus.autos.length} autos`,
      `${controller.syncStatus.paths.length} paths`
    ];
    if (controller.syncStatus.gifs.length > 0) {
      parts.push(`${controller.syncStatus.gifs.length} GIFs`);
    }
    return `Cached ${parts.join(' · ')}`;
  });

  function handleSave(e: SubmitEvent): void {
    e.preventDefault();
    if (!formValid || parsedTeam === null) return;

    const next: AppSettings = {
      teamNumber: parsedTeam,
      mode,
      layoutId,
      gifBasePath: gifBasePath.trim(),
      remoteDeployDir: remoteDeployDir.trim()
    };

    controller.applySettings(next);
    toasts.show('Settings saved.', 'success');
    onsaved?.(next);
    onclose();
  }

  async function handleRobotSync(): Promise<void> {
    if (!teamValid || parsedTeam === null) return;
    // Persist deploy path & team first so sync uses current inputs
    controller.applySettings({
      ...controller.settings,
      teamNumber: parsedTeam,
      remoteDeployDir: remoteDeployDir.trim() || '/home/lvuser/deploy'
    });
    const result = await controller.syncPathPlannerFromRobot();
    if (result.ok && result.status) {
      toasts.show(
        `Synced ${result.status.autos.length} autos and ${result.status.paths.length} paths from ${result.status.host}.`,
        'success'
      );
    } else {
      toasts.show(result.error ?? 'Could not sync PathPlanner files from robot.', 'error');
    }
  }
</script>

<M3Modal
  {open}
  title="Control board settings"
  description="Configure NetworkTables 4 connection, active layout, and PathPlanner auto previews."
  hideDescriptionOnMobile
  maxWidth="lg"
  {onclose}
>
  <form onsubmit={handleSave} class="space-y-4">
    <div class="space-y-1.5">
      <div class="flex items-center justify-between gap-2">
        <p class="type-label" style="color: var(--color-on-surface-variant)">Connection mode</p>
        <span class="type-body-sm hidden sm:inline" style="color: var(--color-on-surface-subtle)">
          Switches live without restarting
        </span>
      </div>
      <SegmentedToggle
        options={modeOptions}
        value={mode}
        onchange={(v) => (mode = v as LianaConnectionMode)}
        responsive
        ariaLabel="Connection mode"
        class="w-full"
      />
    </div>

    <div class="grid gap-3 sm:grid-cols-2">
      <M3Input
        label="Team number"
        type="text"
        compact
        bind:value={teamInput}
        helper={teamHelper}
        error={teamError}
        placeholder="2064"
        required
      />

      <M3Select
        label="Active layout"
        compact
        bind:value={layoutId}
        options={layoutOptions}
      />
    </div>

    <Card variant="recessed" padding="md" class="space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p class="type-title">PathPlanner & auto previews</p>
          <p class="type-body-sm" style="color: var(--color-on-surface-variant)">
            Use a local GIF/PathPlanner folder or sync directly from the roboRIO.
          </p>
        </div>
        <button
          type="button"
          class="btn btn-tonal btn-sm"
          disabled={controller.syncingPathPlanner || !teamValid}
          onclick={handleRobotSync}
        >
          <RefreshCw size={14} class={controller.syncingPathPlanner ? 'animate-spin' : ''} />
          <span>{controller.syncingPathPlanner ? 'Syncing…' : 'Sync from robot'}</span>
        </button>
      </div>

      <div class="grid gap-3 sm:grid-cols-2">
        <M3Input
          label="Local GIF or PathPlanner folder"
          compact
          bind:value={gifBasePath}
          placeholder="static/gifs"
          error={gifValid ? undefined : 'Folder path is required'}
          helper="GIFs or PathPlanner deploy dir"
        />

        <M3Input
          label="Robot deploy directory (SFTP)"
          compact
          bind:value={remoteDeployDir}
          placeholder="/home/lvuser/deploy"
          error={deployValid ? undefined : 'Deploy directory is required'}
          helper="Path on lvuser@robot"
        />
      </div>

      <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
        {#if controller.syncStatus.syncedAt}
          <StatusText
            tone="teal"
            label="Synced"
            fallback={syncSummary}
          />
          {#if controller.syncStatus.host}
            <span class="type-body-sm type-mono" style="color: var(--color-on-surface-subtle)">
              {controller.syncStatus.host}
            </span>
          {/if}
        {:else}
          <StatusText tone="neutral" label="No robot PathPlanner cache yet" />
        {/if}
      </div>
    </Card>

    <div class="form-actions pt-2">
      <div class="form-actions-end">
        <button type="button" class="btn btn-text form-actions-cancel" onclick={onclose}>Cancel</button>
        <button type="submit" class="btn btn-filled" disabled={!formValid}>Save settings</button>
      </div>
    </div>
  </form>
</M3Modal>
