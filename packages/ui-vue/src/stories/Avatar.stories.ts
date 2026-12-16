import type { Meta, StoryObj } from '@storybook/vue3-vite';
import Avatar from '../components/Avatar.vue';

const meta = {
  title: 'Display/Avatar',
  component: Avatar,
  tags: ['autodocs'],
  args: {
    alt: 'Ada Lovelace',
    size: 'md',
    shape: 'circle',
    fallbackDelay: 200,
  },
  argTypes: {
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
    shape: { control: 'inline-radio', options: ['circle', 'square'] },
  },
  parameters: {
    docs: {
      description: {
        component:
          'Avatar with initials fallback. The fallback delay only applies while an image is loading — without `src` (or with `fallbackDelay: 0`) it renders immediately.',
      },
    },
  },
} satisfies Meta<typeof Avatar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => ({
    components: { Avatar },
    setup: () => ({ args }),
    template: '<Avatar v-bind="args" />',
  }),
};

export const Initials: Story = {
  render: (args) => ({
    components: { Avatar },
    setup: () => ({ args }),
    template: `
      <div style="display:flex;gap:var(--space-3);align-items:center">
        <Avatar v-bind="args" alt="Ada Lovelace" />
        <Avatar v-bind="args" alt="运营" />
        <Avatar v-bind="args" fallback="QA" />
        <Avatar v-bind="args" :alt="undefined" :fallback="undefined" />
      </div>
    `,
  }),
};

export const SizesAndShapes: Story = {
  render: (args) => ({
    components: { Avatar },
    setup: () => ({ args }),
    template: `
      <div style="display:flex;gap:var(--space-3);align-items:center">
        <Avatar v-bind="args" size="sm" />
        <Avatar v-bind="args" size="md" />
        <Avatar v-bind="args" size="lg" />
        <Avatar v-bind="args" size="lg" shape="square" />
      </div>
    `,
  }),
};

export const WithImage: Story = {
  args: {
    src: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=128&h=128&fit=crop',
    alt: '林晓雨',
  },
  render: (args) => ({
    components: { Avatar },
    setup: () => ({ args }),
    template: '<Avatar v-bind="args" />',
  }),
};
