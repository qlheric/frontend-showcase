import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import {
  isRole,
  permissionsFor,
  ROLE_USERS,
  type Permission,
  type Role,
} from '@/permissions';

export const ROLE_STORAGE_KEY = 'showcase.admin.role';

function readStoredRole(): Role {
  try {
    const stored = localStorage.getItem(ROLE_STORAGE_KEY);
    return isRole(stored) ? stored : 'admin';
  } catch {
    return 'admin';
  }
}

export const useSessionStore = defineStore('session', () => {
  const role = ref<Role>(readStoredRole());
  const user = computed(() => ROLE_USERS[role.value]);
  const permissions = computed(() => permissionsFor(role.value));

  function can(permission: Permission): boolean {
    return permissions.value.includes(permission);
  }

  function canAll(required: readonly Permission[]): boolean {
    return required.every((permission) => can(permission));
  }

  function setRole(next: Role): void {
    if (!isRole(next)) return;
    role.value = next;
    try {
      localStorage.setItem(ROLE_STORAGE_KEY, next);
    } catch {
      // Preferences simply do not persist when storage is unavailable.
    }
  }

  return { role, user, permissions, can, canAll, setRole };
});
