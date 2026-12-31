import { getContext, setContext } from 'svelte';
import type { AppController } from './controller.svelte';

export type InspectorFilter = 'all' | 'unbound' | 'live';

export interface ShellActions {
  openInspector(filter?: InspectorFilter): void;
  openSettings(): void;
}

const CONTROLLER_KEY = Symbol('liana-app-controller');
const SHELL_ACTIONS_KEY = Symbol('liana-shell-actions');

export function setAppController(controller: AppController): void {
  setContext(CONTROLLER_KEY, controller);
}

export function getAppController(): AppController {
  return getContext<AppController>(CONTROLLER_KEY);
}

export function setShellActions(actions: ShellActions): void {
  setContext(SHELL_ACTIONS_KEY, actions);
}

export function getShellActions(): ShellActions | undefined {
  return getContext<ShellActions | undefined>(SHELL_ACTIONS_KEY);
}
