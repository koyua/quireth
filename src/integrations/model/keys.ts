import { invoke } from "@tauri-apps/api/core";

/**
 * The learner's keys, kept where the OS keeps secrets.
 *
 * In the desktop shell the key lives in the OS keychain (or, where there is
 * no Secret Service, a 0600 file the Rust side owns). In a browser development
 * build there is no keychain and no Rust, so the key lives in this module for
 * the tab's lifetime — deliberately not localStorage, which every script on
 * the origin can read.
 *
 * `null` means "no key stored", never "the provider rejected it". Rejection is
 * a `ModelError` from the request itself, with the provider's own words.
 */

const memory = new Map<string, string>();

function inShell(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function setModelKey(providerId: string, key: string): Promise<void> {
  const trimmed = key.trim();
  if (trimmed.length === 0) {
    throw new Error("The API key is empty.");
  }
  if (!inShell()) {
    memory.set(providerId, trimmed);
    return;
  }
  await invoke("model_key_set", { provider: providerId, key: trimmed });
}

export async function hasModelKey(providerId: string): Promise<boolean> {
  if (!inShell()) return memory.has(providerId);
  try {
    return await invoke<boolean>("model_key_has", { provider: providerId });
  } catch {
    return false;
  }
}

export async function getModelKey(providerId: string): Promise<string | null> {
  if (!inShell()) return memory.get(providerId) ?? null;
  try {
    return await invoke<string | null>("model_key_get", { provider: providerId });
  } catch {
    return null;
  }
}

export async function deleteModelKey(providerId: string): Promise<void> {
  if (!inShell()) {
    memory.delete(providerId);
    return;
  }
  await invoke("model_key_delete", { provider: providerId });
}
