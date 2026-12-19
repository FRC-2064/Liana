import { getContext, setContext } from 'svelte';
import type { AppController } from './controller.svelte';

const CONTROLLER_KEY = Symbol('liana-app-controller');

export function setAppController(controller: AppController): void {
  setContext(CONTROLLER_KEY, controller);
}

export function getAppController(): AppController {
  return getContext<AppController>(CONTROLLER_KEY);
}
