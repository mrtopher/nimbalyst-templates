// The `() => void` slash-command handler has no parameters and no return
// value, so it cannot directly render UI. It flips a module-scoped flag
// that the mounted picker host component subscribes to. Pattern mirrors
// datamodellm's `showDataModelPickerMenu` / `Dz` callback.

type Opener = () => void;

let opener: Opener | null = null;

export function setPickerOpener(fn: Opener | null): void {
  opener = fn;
}

export const slashCommandHandlers = {
  insertTemplate: (): void => {
    if (opener) {
      opener();
    } else {
      console.warn('[Templates] Picker host component not mounted; slash command had no effect.');
    }
  },
};
