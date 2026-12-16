import type { Preview } from '@storybook/vue3-vite';
import '@showcase/tokens/tokens.css';
import '../src/styles/base.css';

const preview: Preview = {
  initialGlobals: {
    theme: 'dark',
  },
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    layout: 'centered',
  },
  globalTypes: {
    theme: {
      name: 'Theme',
      description: 'Design token theme',
      toolbar: {
        icon: 'mirror',
        items: [
          { value: 'dark', title: 'Dark' },
          { value: 'light', title: 'Light' },
        ],
        dynamicTitle: true,
      },
    },
  },
  decorators: [
    (story, context) => ({
      components: { story },
      setup: () => ({ theme: (context.globals.theme as string) ?? 'dark' }),
      template: '<div :data-theme="theme" class="sb-theme-root"><story /></div>',
    }),
  ],
};

export default preview;
