import type { App, Plugin } from 'vue';

import Avatar from './components/Avatar.vue';
import Badge from './components/Badge.vue';
import Button from './components/Button.vue';
import Card from './components/Card.vue';
import Checkbox from './components/Checkbox.vue';
import CommandPalette from './components/CommandPalette.vue';
import Drawer from './components/Drawer.vue';
import Field from './components/Field.vue';
import Input from './components/Input.vue';
import Modal from './components/Modal.vue';
import RadioGroup from './components/RadioGroup.vue';
import Select from './components/Select.vue';
import Table from './components/Table.vue';
import TableTd from './components/TableTd.vue';
import TableTh from './components/TableTh.vue';
import TableTr from './components/TableTr.vue';
import Tabs from './components/Tabs.vue';
import ToastViewport from './components/ToastViewport.vue';
import Tooltip from './components/Tooltip.vue';

export * from './types';
export { useFieldContext, provideField, fieldContextKey } from './composables/field';
export type { FieldContext } from './composables/field';
export { useToast, addToast, dismissToast, clearToasts, pauseToast, resumeToast } from './composables/toast';
export { uiLabels, defaultUiLabels, setUiLabels, resetUiLabels } from './labels';
export type { UiLabels } from './labels';

export {
  Avatar as UiAvatar,
  Badge as UiBadge,
  Button as UiButton,
  Card as UiCard,
  Checkbox as UiCheckbox,
  CommandPalette as UiCommandPalette,
  Drawer as UiDrawer,
  Field as UiField,
  Input as UiInput,
  Modal as UiModal,
  RadioGroup as UiRadioGroup,
  Select as UiSelect,
  Table as UiTable,
  TableTd as UiTableTd,
  TableTh as UiTableTh,
  TableTr as UiTableTr,
  Tabs as UiTabs,
  ToastViewport as UiToastViewport,
  Tooltip as UiTooltip,
};

export const components = {
  UiAvatar: Avatar,
  UiBadge: Badge,
  UiButton: Button,
  UiCard: Card,
  UiCheckbox: Checkbox,
  UiCommandPalette: CommandPalette,
  UiDrawer: Drawer,
  UiField: Field,
  UiInput: Input,
  UiModal: Modal,
  UiRadioGroup: RadioGroup,
  UiSelect: Select,
  UiTable: Table,
  UiTableTd: TableTd,
  UiTableTh: TableTh,
  UiTableTr: TableTr,
  UiTabs: Tabs,
  UiToastViewport: ToastViewport,
  UiTooltip: Tooltip,
};

/**
 * Optional global registration.
 * Prefer explicit imports in application code — tree-shaking stays predictable
 * and SSR bundlers do not have to resolve every component.
 */
export function createShowcaseUI(): Plugin {
  return {
    install(app: App) {
      for (const [name, component] of Object.entries(components)) {
        app.component(name, component);
      }
    },
  };
}
