<script lang="ts">
  import type { NtButtonItemState, NtButtonOption } from '$lib/components/nt/NtButtonGroup.svelte';

  interface Props {
    items: Array<{ option: NtButtonOption<string>; state: NtButtonItemState }>;
  }

  let { items }: Props = $props();

  const CENTER = 220;
  const VIEW_SIZE = 440;
  const CENTER_RADIUS = 114;
  const HEX_RADIUS = 37;
  const RING_DISTANCE = 158;

  function hexPoints(cx: number, cy: number, radius: number): string {
    const pts: string[] = [];
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 3) * i;
      pts.push(`${(cx + radius * Math.cos(angle)).toFixed(1)},${(cy + radius * Math.sin(angle)).toFixed(1)}`);
    }
    return pts.join(' ');
  }

  const centerHexPoints = hexPoints(CENTER, CENTER, CENTER_RADIUS);

  const positioned = $derived(
    items.map((item, index) => {
      const angle = (135 * Math.PI) / 180 + index * ((2 * Math.PI) / 12);
      const cx = CENTER + RING_DISTANCE * Math.cos(angle);
      const cy = CENTER + RING_DISTANCE * Math.sin(angle);
      return {
        ...item,
        cx,
        cy,
        points: hexPoints(cx, cy, HEX_RADIUS)
      };
    })
  );

  const activeLabel = $derived(items.find((i) => i.state.isSelected)?.option.label ?? '—');
</script>

<div class="mx-auto w-full max-w-[380px]">
  <svg
    viewBox={`0 0 ${VIEW_SIZE} ${VIEW_SIZE}`}
    class="h-auto w-full select-none"
    role="group"
    aria-label="Reef location selector"
  >
    <!-- Tonal center Reef hexagon (zero border) -->
    <polygon points={centerHexPoints} fill="var(--color-surface-container-low)" />
    <text
      x={CENTER}
      y={CENTER - 10}
      text-anchor="middle"
      dominant-baseline="central"
      fill="var(--color-on-surface-subtle)"
      font-size="13"
      font-weight="500"
      font-family="var(--font-sans)"
    >
      Reef branch
    </text>
    <text
      x={CENTER}
      y={CENTER + 18}
      text-anchor="middle"
      dominant-baseline="central"
      fill="var(--color-on-surface)"
      font-size="34"
      font-weight="600"
      font-family="var(--font-sans)"
    >
      {activeLabel}
    </text>

    {#each positioned as item (item.option.value)}
      {@const fill = item.state.isMissing
        ? 'var(--color-surface-container-low)'
        : item.state.isSelected
          ? 'var(--color-primary)'
          : 'var(--color-surface-container-high)'}
      {@const textColor = item.state.isMissing
        ? 'var(--color-on-surface-subtle)'
        : item.state.isSelected
          ? 'var(--color-on-primary)'
          : 'var(--color-on-surface)'}
      <g
        role="button"
        tabindex="0"
        aria-label={`Reef ${item.option.label}`}
        aria-pressed={item.state.isSelected}
        class="reef-hex-btn cursor-pointer outline-none"
        onclick={item.state.select}
        onkeydown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            item.state.select();
          }
        }}
      >
        <polygon points={item.points} {fill} class="reef-hex-poly" />
        <text
          x={item.cx}
          y={item.cy}
          text-anchor="middle"
          dominant-baseline="central"
          fill={textColor}
          font-size="20"
          font-weight="600"
          font-family="var(--font-sans)"
          pointer-events="none"
        >
          {item.option.label}
        </text>
      </g>
    {/each}
  </svg>
</div>

<style>
  .reef-hex-poly {
    transition:
      fill var(--dur-short-effects) var(--ease-short-effects),
      filter var(--dur-short-effects) var(--ease-short-effects);
  }

  .reef-hex-btn:hover .reef-hex-poly {
    filter: brightness(1.12);
  }

  .reef-hex-btn:focus-visible .reef-hex-poly {
    stroke: var(--color-primary);
    stroke-width: 3;
  }
</style>
