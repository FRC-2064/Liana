<script lang="ts">
  import '../styles/app.css';
  import {
    BottomNav,
    LandscapeMark,
    SiteHeader,
    StatusPill,
    ThemeToggle,
    Toast,
    type NavItem
  } from '@frc2064/ui';
  import { dur, emphasizedDecel } from '@frc2064/ui/motion';
  import wordmark from '@frc2064/ui/assets/wordmark.png';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import {
    Activity,
    Cpu,
    GraduationCap,
    Hexagon,
    Settings,
    Wifi,
    WifiOff,
    Wrench
  } from 'lucide-svelte';
  import { onDestroy, onMount, type Snippet } from 'svelte';
  import { fly } from 'svelte/transition';
  import { setAppController } from '$lib/app/context';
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

  const navItems: NavItem[] = LAYOUTS.map((layout) => ({
    href: `/${layout.id}`,
    label: layout.shortName,
    icon: navIcons[layout.id] ?? Hexagon
  }));

  const connectionPill = $derived.by(() => {
    if (controller.settings.mode === 'uiTest') {
      return {
        shortText: 'UI Test',
        text: 'UI Test',
        tone: 'violet' as const,
        icon: Wrench
      };
    }
    if (controller.isConnected) {
      return {
        shortText: controller.settings.mode === 'simulation' ? 'Sim' : 'Robot',
        text: `${modeLabel(controller.settings.mode)} · ${controller.serverAddress}`,
        tone: 'success' as const,
        icon: Wifi
      };
    }
    return {
      shortText: 'Offline',
      text: `${modeLabel(controller.settings.mode)} offline`,
      tone: 'warning' as const,
      icon: WifiOff
    };
  });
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
      {#if IS_DEMO_MODE}
        <StatusPill
          tone="teal"
          size="sm"
          title="Interactive static demo · simulated Team 2064 telemetry"
        >
          Demo
        </StatusPill>
      {/if}

      <StatusPill
        tone={connectionPill.tone}
        size="sm"
        icon={connectionPill.icon}
        title={connectionPill.text}
        class={IS_DEMO_MODE && controller.settings.mode === 'uiTest' ? 'hidden sm:inline-flex' : ''}
      >
        <span class="type-num lg:hidden">{connectionPill.shortText}</span>
        <span class="type-num hidden lg:inline">{connectionPill.text}</span>
      </StatusPill>

      <button
        type="button"
        class="icon-btn"
        onclick={() => (inspectorOpen = true)}
        aria-label="Open NetworkTables inspector"
        title="NetworkTables inspector"
      >
        <Activity size={18} />
      </button>

      <ThemeToggle {theme} />

      <button
        type="button"
        class="icon-btn icon-btn-tonal"
        onclick={() => (settingsOpen = true)}
        aria-label="Open settings"
        title="Settings"
        data-testid="settings-button"
      >
        <Settings size={18} />
      </button>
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
    <ConnectionOverlay {controller} onOpenSettings={() => (settingsOpen = true)} />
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
    onclose={() => (inspectorOpen = false)}
  />

  <Toast />
</div>
