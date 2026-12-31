<script lang="ts">
  import { Card, M3Select, StatusText, toasts } from '@frc2064/ui';
  import { RefreshCw, Route } from 'lucide-svelte';
  import type { AppController } from '$lib/app/controller.svelte';
  import { getDemoAutoPreview, IS_DEMO_MODE } from '$lib/app/demo';
  import type { NtTopic } from '$lib/nt/types';
  import type { AutoPreviewResponse } from '$lib/server/pathplanner';
  import PathPlannerCanvas from './PathPlannerCanvas.svelte';

  interface Props {
    controller: AppController;
    availableAutosTopic: NtTopic<'string[]'>;
    selectedAutoTopic: NtTopic<'string'>;
    class?: string;
  }

  let {
    controller,
    availableAutosTopic,
    selectedAutoTopic,
    class: className = ''
  }: Props = $props();

  const availableEntry = $derived(controller.repository.entry(availableAutosTopic));
  const selectedEntry = $derived(controller.repository.entry(selectedAutoTopic));

  const autos = $derived(availableEntry.current.value ?? []);
  const selectedVal = $derived(selectedEntry.current);

  const currentAuto = $derived.by(() => {
    if (selectedVal.hasValue && selectedVal.value !== null && autos.includes(selectedVal.value)) {
      return selectedVal.value;
    }
    return autos[0] ?? '';
  });

  // Auto-repair invalid or missing selection to first available auto
  $effect(() => {
    if (autos.length === 0) return;
    if (!selectedVal.hasValue || selectedVal.value === null || !autos.includes(selectedVal.value)) {
      const replacement = autos[0];
      queueMicrotask(() => {
        const latest = selectedEntry.current;
        if (!latest.hasValue || latest.value === null || !autos.includes(latest.value)) {
          selectedEntry.set(replacement);
        }
      });
    }
  });

  const selectOptions = $derived(
    autos.length > 0
      ? autos.map((a) => ({ value: a, label: a }))
      : [{ value: '', label: 'No autos available' }]
  );

  let preview = $state<AutoPreviewResponse>({
    kind: 'media',
    source: 'fallback',
    url: '/gifs/default.gif',
    label: 'default.gif'
  });

  $effect(() => {
    const name = currentAuto || 'default';
    const dir = controller.settings.gifBasePath;
    void controller.previewRevision;

    if (IS_DEMO_MODE) {
      preview = getDemoAutoPreview(name);
      return;
    }

    if (typeof fetch === 'undefined') return;
    let cancelled = false;

    const params = new URLSearchParams({ name });
    if (dir) params.set('dir', dir);

    fetch(`/api/auto-preview?${params.toString()}`)
      .then((res) => (res.ok ? (res.json() as Promise<AutoPreviewResponse>) : null))
      .then((data) => {
        if (!cancelled && data) {
          preview = data;
        }
      })
      .catch(() => {
        if (!cancelled) {
          preview = {
            kind: 'media',
            source: 'fallback',
            url: '/gifs/default.gif',
            label: 'default.gif'
          };
        }
      });

    return () => {
      cancelled = true;
    };
  });

  const sourceStatus = $derived.by(() => {
    if (autos.length === 0) {
      return { label: 'No autos', tone: 'warning' as const, fallback: undefined };
    }
    if (preview.kind === 'pathplanner') {
      const sourceText =
        preview.source === 'robot-cache' ? 'Robot PathPlanner' : 'Local PathPlanner';
      if (preview.trajectory.missingPaths.length > 0) {
        const count = preview.trajectory.missingPaths.length;
        return {
          label: `${count} missing path${count === 1 ? '' : 's'}`,
          tone: 'warning' as const,
          fallback: undefined
        };
      }
      return { label: sourceText, tone: 'teal' as const, fallback: sourceText };
    }
    switch (preview.source) {
      case 'local-dir':
        return { label: 'Local GIF', tone: 'info' as const, fallback: 'Local GIF' };
      case 'robot-cache':
        return { label: 'Robot GIF', tone: 'info' as const, fallback: 'Robot GIF' };
      case 'bundled':
        return { label: 'Bundled GIF', tone: 'neutral' as const, fallback: 'Bundled GIF' };
      default:
        return { label: 'Default preview', tone: 'neutral' as const, fallback: 'Default preview' };
    }
  });

  async function handleSync(): Promise<void> {
    const result = await controller.syncPathPlannerFromRobot();
    if (result.ok && result.status) {
      const count = result.status.autos.length + result.status.gifs.length;
      toasts.show(
        `Synced ${result.status.autos.length} autos, ${result.status.paths.length} paths${result.status.gifs.length ? `, ${result.status.gifs.length} GIFs` : ''} (${count} total).`,
        'success'
      );
    } else {
      toasts.show(result.error ?? 'Could not sync PathPlanner files from robot.', 'error');
    }
  }
</script>

<Card padding="md" class={`space-y-4 ${className}`}>
  <div class="flex flex-wrap items-center justify-between gap-2">
    <span class="type-title flex items-center gap-2">
      <Route size={18} style="color: var(--color-primary)" />
      <span>Autonomous routine</span>
    </span>
    <div class="flex items-center gap-2">
      <StatusText
        label={sourceStatus.label}
        tone={sourceStatus.tone}
        fallback={sourceStatus.fallback}
      />
      {#if controller.settings.mode !== 'uiTest'}
        <button
          type="button"
          class="btn btn-tonal btn-sm"
          disabled={controller.syncingPathPlanner}
          onclick={handleSync}
          title="Pull deployed PathPlanner autos and GIFs from robot over SFTP"
        >
          <RefreshCw size={14} class={controller.syncingPathPlanner ? 'animate-spin' : ''} />
          <span>{controller.syncingPathPlanner ? 'Syncing…' : 'Sync robot'}</span>
        </button>
      {/if}
    </div>
  </div>

  <M3Select
    label="Selected auto"
    value={currentAuto}
    options={selectOptions}
    disabled={autos.length === 0}
    onchange={(e) => {
      const val = (e.currentTarget as HTMLSelectElement).value;
      if (val) selectedEntry.set(val);
    }}
  />

  {#if preview.kind === 'pathplanner'}
    <PathPlannerCanvas trajectory={preview.trajectory} />
  {:else}
    <div
      class="relative aspect-video w-full overflow-hidden rounded-[16px]"
      style="background: var(--color-surface-container-lowest)"
    >
      <img
        src={preview.url}
        alt={`Preview for ${currentAuto || 'default autonomous routine'}`}
        class="h-full w-full object-cover"
        onerror={(e) => {
          const img = e.currentTarget as HTMLImageElement;
          if (!img.src.endsWith('/gifs/default.gif')) {
            img.src = '/gifs/default.gif';
          }
        }}
      />
    </div>
  {/if}
</Card>
