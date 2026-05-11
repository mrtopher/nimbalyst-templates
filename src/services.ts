import type { ExtensionServices } from '@nimbalyst/extension-sdk';

let services: ExtensionServices | null = null;

export function setServices(value: ExtensionServices): void {
  services = value;
}

// Throws when called before activate() has run. That should never happen in
// practice — every caller (storage, picker, settings panel) is reachable only
// after the host has activated the extension.
export function getServices(): ExtensionServices {
  if (!services) {
    throw new Error('[Templates] Extension services accessed before activate()');
  }
  return services;
}
