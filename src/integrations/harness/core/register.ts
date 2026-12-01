import { ensurePiRegistered } from "../providers/pi/piAdapter";

/**
 * Register the live harness adapters. One, now: quireth ships pi and nothing
 * else, so there is no registry to keep in sync with a provider menu.
 */
export function registerBuiltinHarnesses(): void {
  ensurePiRegistered();
}
