<script lang="ts">
  import '../styles/app.css';
  import {
    ActionMenu,
    BottomNav,
    LandscapeMark,
    SiteHeader,
    StatusText,
    ThemeToggle,
    Toast,
    type ActionMenuItem,
    type NavItem
  } from '@frc2064/ui';
  import { dur, emphasizedDecel } from '@frc2064/ui/motion';
  import { phone } from '@frc2064/ui/viewport';
  import wordmark from '@frc2064/ui/assets/wordmark.png';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import {
    Activity,
    Cpu,
    GraduationCap,
    Hexagon,
    Settings,
    WifiOff
  } from 'lucide-svelte';
  import { onDestroy, onMount, type Snippet } from 'svelte';
  import { fly } from 'svelte/transition';
  import { setAppController, setShellActions, type InspectorFilter } from '$lib/app/context';
  import { AppController } from '$lib/app/controller.svelte';
  import { IS_DEMO_MODE } from '$lib/app/demo';
  import { DEFAULT_LAYOUT_ID, modeLabel } from '$lib/app/settings';
  import ConnectionOverlay from '$lib/components/shell/ConnectionOverlay.svelte';
  import NtInspectorDrawer from '$lib/components/shell/NtInspectorDrawer.svelte';
  import SettingsModal from '$lib/components/shell/SettingsModal.svelte';
  import { LAYOUTS } from '$lib/layouts/registry';
  import { theme } from '$lib/theme';

  interface Props {
    children: Snippet;
  }

  let { children }: Props = $props();

  const controller = new AppController({
    validLayoutIds: LAYOUTS.map((l) => l.id),
    defaultLayoutId: DEFAULT_LAYOUT_ID
  });
  setAppController(controller);

  let settingsOpen = $state(false);
  let inspectorOpen = $state(false);
  let inspectorFilter = $state<InspectorFilter>('all');

  function openInspector(filter: InspectorFilter = 'all'): void {
    inspectorFilter = filter;
    inspectorOpen = true;
  }

  function openSettings(): void {
    settingsOpen = true;
  }

  setShellActions({ openInspector, openSettings });

  onMount(() => {
    controller.refreshSyncStatus();
  });

  onDestroy(() => {
    controller.dispose();
  });

  const navIcons: Record<string, typeof Hexagon> = {
    'reefscape-2025': Hexagon,
    'prototype-2026': Cpu,
    example: GraduationCap
  };

  const navMobileLabels: Record<string, string> = {
    'prototype-2026': '2026'
  };

  const navItems: NavItem[] = LAYOUTS.map((layout) => ({
    href: `/${layout.id}`,
    label: layout.shortName,
    mobileLabel: navMobileLabels[layout.id],
    icon: navIcons[layout.id] ?? Hexagon
  }));

  const unboundTopicCount = $derived(
    controller.repository.entries.filter((entry) => !entry.hasValue).length
  );

  const connectionStatus = $derived.by(() => {
    if (controller.settings.mode === 'uiTest') {
      return {
        shortLabel: IS_DEMO_MODE ? 'Demo' : 'UI Test',
        label: IS_DEMO_MODE ? 'Demo · UI Test' : 'UI Test',
        tone: 'neutral' as const,
        icon: undefined,
        title: IS_DEMO_MODE
          ? 'Interactive static demo · simulated Team 2064 telemetry'
          : 'UI Test mode · local in-memory NetworkTables values'
      };
    }
    if (controller.isConnected) {
      const full = `${modeLabel(controller.settings.mode)} · ${controller.serverAddress}`;
      return {
        shortLabel: controller.settings.mode === 'simulation' ? 'Sim' : 'Robot',
        label: full,
        tone: 'success' as const,
        icon: undefined,
        title: `Connected to ${full}`
      };
    }
    const offlineText = `${modeLabel(controller.settings.mode)} offline`;
    return {
      shortLabel: 'Offline',
      label: offlineText,
      tone: 'warning' as const,
      icon: WifiOff,
      title: offlineText
    };
  });

  const mobileMenuItems = $derived<ActionMenuItem[]>([
    {
      label:
        unboundTopicCount > 0
          ? `NT inspector (${unboundTopicCount} unbound)`
          : 'NT inspector',
      icon: Activity,
      onclick: () => openInspector(unboundTopicCount > 0 ? 'unbound' : 'all')
    },
    {
      label: 'Settings',
      icon: Settings,
      onclick: openSettings
    }
  ]);
</script>

<div
  class="app-shell flex min-h-screen flex-col"
  style="background: var(--color-surface); color: var(--color-on-surface)"
>
  <SiteHeader items={navItems} pathname={page.url.pathname}>
    {#snippet brand()}
      <a
        href={`/${controller.settings.layoutId}`}
        class="group flex shrink-0 items-center gap-2 lg:gap-2.5"
        aria-label="Liana · 2064 Control Board"
      >
        <LandscapeMark variant="liana" size={32} />
        <img
          src={wordmark}
          alt="2064 Panther Project"
          class="h-6 w-auto object-contain transition group-hover:opacity-85 sm:h-7 lg:h-8"
          height="32"
        />
        <span class="type-title-lg hidden sm:inline" style="color: var(--color-on-surface)">
          Liana
        </span>
      </a>
    {/snippet}

    {#snippet actions()}
      <StatusText
        label={phone.current ? connectionStatus.shortLabel : connectionStatus.label}
        tone={connectionStatus.tone}
        icon={connectionStatus.icon}
        title={connectionStatus.title}
        class="max-w-[140px] sm:max-w-[220px]"
      />

      {#if phone.current}
        <ThemeToggle {theme} />
        <ActionMenu label="Board tools" items={mobileMenuItems} />
      {:else}
        <button
          type="button"
          class="icon-btn"
          onclick={() => openInspector('all')}
          aria-label={unboundTopicCount > 0
            ? `Open NetworkTables inspector (${unboundTopicCount} unbound)`
            : 'Open NetworkTables inspector'}
          title={unboundTopicCount > 0
            ? `NetworkTables inspector · ${unboundTopicCount} unbound`
            : 'NetworkTables inspector'}
        >
          <Activity size={18} />
        </button>

        <ThemeToggle {theme} />

        <button
          type="button"
          class="icon-btn icon-btn-tonal"
          onclick={openSettings}
          aria-label="Open settings"
          title="Settings"
          data-testid="settings-button"
        >
          <Settings size={18} />
        </button>
      {/if}
    {/snippet}
  </SiteHeader>

  <main class="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6 sm:py-6">
    {#key page.url.pathname}
      <div in:fly={{ y: 8, duration: dur.defaultSpatial, easing: emphasizedDecel }}>
        {@render children()}
      </div>
    {/key}
  </main>

  <BottomNav items={navItems} pathname={page.url.pathname} />

  {#if !controller.isConnected && !settingsOpen}
    <ConnectionOverlay {controller} onOpenSettings={openSettings} />
  {/if}

  <SettingsModal
    open={settingsOpen}
    {controller}
    onclose={() => (settingsOpen = false)}
    onsaved={(next) => {
      const target = `/${next.layoutId}`;
      if (page.url.pathname !== target) {
        goto(target);
      }
    }}
  />

  <NtInspectorDrawer
    open={inspectorOpen}
    {controller}
    bind:statusFilter={inspectorFilter}
    onclose={() => (inspectorOpen = false)}
  />

  <Toast />
</div>
