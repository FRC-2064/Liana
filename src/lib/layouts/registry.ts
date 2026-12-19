import type { Component } from 'svelte';
import type { AppController } from '$lib/app/controller.svelte';
import ReefscapeLayout from './2025/ReefscapeLayout.svelte';
import PrototypeLayout from './2026/PrototypeLayout.svelte';
import ExampleLayout from './example/ExampleLayout.svelte';

export interface LayoutDefinition {
  readonly id: string;
  readonly name: string;
  readonly shortName: string;
  readonly description: string;
  readonly component: Component<{ controller: AppController }>;
}

export const LAYOUTS: readonly LayoutDefinition[] = [
  {
    id: 'reefscape-2025',
    name: 'Reefscape 2025',
    shortName: 'Reefscape',
    description: '2025 competition control board',
    component: ReefscapeLayout
  },
  {
    id: 'prototype-2026',
    name: 'Prototype 2026',
    shortName: '2026 Proto',
    description: '2026 mechanism prototype',
    component: PrototypeLayout
  },
  {
    id: 'example',
    name: 'Student Example',
    shortName: 'Example',
    description: 'Copy-and-edit starter layout for students',
    component: ExampleLayout
  }
];

export function lookupLayout(id: string): LayoutDefinition {
  return LAYOUTS.find((l) => l.id === id) ?? LAYOUTS[0];
}
