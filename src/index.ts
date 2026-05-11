import type { ExtensionContext } from '@nimbalyst/extension-sdk';
import { TemplatePickerMenuHost } from './components/TemplatePickerMenuHost';
import { TemplatesSettingsPanel } from './components/TemplatesSettingsPanel';
import { setServices } from './services';
import { slashCommandHandlers } from './slashCommand';

export const hostComponents = {
  TemplatePickerMenuHost,
};

export const settingsPanel = {
  TemplatesSettingsPanel,
};

export { slashCommandHandlers };

export function activate(context: ExtensionContext): void {
  setServices(context.services);
  console.log('[Templates] activated');
}

export function deactivate(): void {
  console.log('[Templates] deactivated');
}
