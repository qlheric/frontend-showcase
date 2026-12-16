import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { addToast } from '@showcase/ui-vue';
import { isRole, type Role } from '@/permissions';
import { readRouteMeta } from '@/router';
import { useSessionStore } from '@/stores/session';

/**
 * Switches the active RBAC role and, when the current page is no longer
 * permitted, redirects to the 403 view with a toast explanation.
 */
export function useRoleSwitch() {
  const { t } = useI18n();
  const route = useRoute();
  const router = useRouter();
  const session = useSessionStore();

  function switchRole(next: Role | string): void {
    if (!isRole(next) || next === session.role) return;
    session.setRole(next);
    const roleLabel = t(`roles.${next}`);
    const meta = readRouteMeta(route.meta);
    if (meta.permission && !session.can(meta.permission)) {
      addToast({
        title: t('roles.switched', { role: roleLabel }),
        description: t('roles.switchedRedirect'),
        tone: 'warning',
      });
      void router.replace({
        name: 'forbidden',
        query: { path: route.fullPath, need: meta.permission },
      });
      return;
    }
    addToast({ title: t('roles.switched', { role: roleLabel }), tone: 'info' });
  }

  return { switchRole };
}
