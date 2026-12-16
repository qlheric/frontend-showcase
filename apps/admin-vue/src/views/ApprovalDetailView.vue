<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink, useRouter } from 'vue-router';
import {
  addToast,
  UiBadge,
  UiButton,
  UiField,
  UiModal,
  type Tone,
} from '@showcase/ui-vue';
import AppIcon from '@/components/AppIcon.vue';
import PermissionButton from '@/components/PermissionButton.vue';
import StateBlock from '@/components/StateBlock.vue';
import { errorMessage, isApiError } from '@/api/client';
import { useApprovalQuery, useDecisionMutation } from '@/api/queries';
import type {
  ApprovalPriority,
  ApprovalStatus,
  AuditActorRole,
  AuditEvent,
  FormValues,
} from '@/api/types';
import SchemaForm from '@/features/approvals/SchemaForm.vue';
import {
  getCompletionStats,
  getDefaultValues,
  getOptionLabelKey,
  getVisibleFields,
  getVisibleSections,
  toPayload,
  validateForm,
} from '@/features/approvals/engine';
import { APPROVAL_SCHEMA } from '@/features/approvals/schema';
import { useFormatters } from '@/i18n/format';
import type { Permission } from '@/permissions';
import { useRecentStore } from '@/stores/recent';

type DecisionMode = 'approve' | 'reject' | 'override';

interface SummaryRow {
  name: string;
  label: string;
  value: string;
}

const STATUS_TONE: Record<ApprovalStatus, Tone> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
};

const PRIORITY_TONE: Record<ApprovalPriority, Tone> = {
  low: 'neutral',
  normal: 'info',
  high: 'danger',
};

const MODE_PERMISSION: Record<DecisionMode, Permission> = {
  approve: 'approvals.approve',
  reject: 'approvals.reject',
  override: 'approvals.override',
};

const MODE_KEY: Record<DecisionMode, string> = {
  approve: 'approve',
  reject: 'reject',
  override: 'override',
};

const props = defineProps<{ id: string }>();

const { t } = useI18n();
const fmt = useFormatters();
const router = useRouter();
const recent = useRecentStore();

const query = useApprovalQuery(() => props.id);
const decisionMutation = useDecisionMutation();

const item = computed(() => query.data.value?.item ?? null);
const isInitialLoading = computed(() => query.isPending.value && !query.data.value);
const isError = computed(() => query.status.value === 'error');
const error = computed(() => query.error.value);
const isNotFound = computed(() => isError.value && isApiError(error.value) && error.value.status === 404);
const isLoadError = computed(() => isError.value && !isNotFound.value);

const decided = computed(() => item.value !== null && item.value.status !== 'pending');
const decisionBusy = computed(() => decisionMutation.isLoading.value);

/* ---------------------------------------------------------- local form state */

const values = ref<FormValues>({});
const originalValues = ref<FormValues>({});
const formRef = ref<InstanceType<typeof SchemaForm> | null>(null);

function normalizeValues(raw: FormValues | undefined): FormValues {
  return { ...getDefaultValues(APPROVAL_SCHEMA), ...raw };
}

watch(
  item,
  (next) => {
    if (!next || next.id !== props.id) return;
    const base = normalizeValues(next.values);
    values.value = base;
    originalValues.value = { ...base };
    recent.remember('approval', next.id, `/approvals/${next.id}`);
  },
  { immediate: true },
);

function stableStringify(map: FormValues): string {
  return JSON.stringify(
    Object.keys(map)
      .sort()
      .map((key) => [key, map[key]]),
  );
}

const isModified = computed(
  () => stableStringify(values.value) !== stableStringify(originalValues.value),
);

const formKey = computed(() =>
  item.value ? `${item.value.id}:${item.value.updatedAt}` : props.id,
);

const validation = computed(() => validateForm(APPROVAL_SCHEMA, values.value));
const issueCount = computed(() => validation.value.issues.length);
const stats = computed(() => getCompletionStats(APPROVAL_SCHEMA, values.value));
const sectionCount = computed(() => getVisibleSections(APPROVAL_SCHEMA, values.value).length);

const summaryRows = computed<SummaryRow[]>(() => {
  const current = values.value;
  return getVisibleFields(APPROVAL_SCHEMA, current).map((field) => {
    const raw = current[field.name];
    let display: string;
    if (field.type === 'checkbox') {
      display = raw === true ? t('schema.boolean.yes') : t('schema.boolean.no');
    } else if (typeof raw === 'string' && raw.trim() !== '') {
      const optionKey = getOptionLabelKey(field, current);
      if (optionKey) {
        display = t(optionKey);
      } else if (field.type === 'number' && Number.isFinite(Number(raw))) {
        display = fmt.number(Number(raw));
      } else {
        display = raw;
      }
    } else {
      display = t('approvals.detail.summary.empty');
    }
    return { name: field.name, label: t(field.labelKey), value: display };
  });
});

const auditEvents = computed<AuditEvent[]>(() => {
  const events = item.value?.audit ?? [];
  return [...events].reverse();
});

function actorRoleLabel(role: AuditActorRole): string {
  if (role === 'system') return t('approvals.detail.audit.system');
  if (role === 'requester') return t('approvals.detail.audit.requester');
  return t(`roles.${role}`);
}

function validateFormNow(): void {
  formRef.value?.validateAll();
}

function resetChanges(): void {
  values.value = { ...originalValues.value };
  formRef.value?.resetTouched();
  addToast({ title: t('approvals.detail.form.resetDone'), tone: 'info', duration: 2600 });
}

/* --------------------------------------------------------------- decisions */

const decisionMode = ref<DecisionMode | null>(null);
const comment = ref('');
const commentTouched = ref(false);

const modalOpen = computed<boolean>({
  get: () => decisionMode.value !== null,
  set: (open) => {
    if (!open) closeDecision();
  },
});

const requiresComment = computed(
  () => decisionMode.value === 'reject' || decisionMode.value === 'override',
);

const commentValid = computed(() => !requiresComment.value || comment.value.trim().length >= 4);

const commentError = computed(() =>
  requiresComment.value && !commentValid.value
    ? t('approvals.detail.decision.dialog.rejectRequired')
    : undefined,
);

const modalTitle = computed(() => {
  const mode = decisionMode.value;
  return mode ? t(`approvals.detail.decision.dialog.${MODE_KEY[mode]}Title`) : '';
});

const modalDescription = computed(() => {
  const mode = decisionMode.value;
  const current = item.value;
  if (!mode || !current) return '';
  if (mode === 'approve') {
    return t('approvals.detail.decision.dialog.approveDesc', {
      id: current.id,
      amount: fmt.currency(current.amount, current.currency),
    });
  }
  if (mode === 'reject') {
    return t('approvals.detail.decision.dialog.rejectDesc', { id: current.id });
  }
  return t('approvals.detail.decision.dialog.overrideDesc', { count: issueCount.value });
});

const commentPlaceholder = computed(() =>
  decisionMode.value === 'approve'
    ? t('approvals.detail.decision.dialog.approvePlaceholder')
    : t('approvals.detail.decision.dialog.rejectPlaceholder'),
);

const confirmLabel = computed(() => {
  const mode = decisionMode.value;
  if (mode === 'reject') return t('approvals.detail.decision.dialog.confirmReject');
  if (mode === 'override') return t('approvals.detail.decision.dialog.confirmOverride');
  return t('approvals.detail.decision.dialog.confirmApprove');
});

const confirmPermission = computed<Permission>(() =>
  MODE_PERMISSION[decisionMode.value ?? 'approve'],
);

function openDecision(mode: DecisionMode): void {
  if (decided.value || decisionBusy.value) return;
  decisionMode.value = mode;
  comment.value = '';
  commentTouched.value = false;
}

function closeDecision(): void {
  if (decisionBusy.value) return;
  decisionMode.value = null;
}

function onCommentInput(event: Event): void {
  comment.value = (event.target as HTMLTextAreaElement).value;
  if (commentTouched.value || comment.value.length > 0) commentTouched.value = true;
}

function onCommentBlur(): void {
  commentTouched.value = true;
}

async function confirmDecision(): Promise<void> {
  const mode = decisionMode.value;
  const current = item.value;
  if (!mode || !current || decisionBusy.value) return;
  if (!commentValid.value) {
    commentTouched.value = true;
    return;
  }

  try {
    const result = await decisionMutation.mutateAsync({
      id: current.id,
      body: {
        decision: mode === 'reject' ? 'reject' : 'approve',
        comment: comment.value.trim(),
        ...(mode === 'override' ? { override: true } : {}),
        values: toPayload(APPROVAL_SCHEMA, values.value),
      },
    });

    const saved = normalizeValues(result.item.values);
    values.value = saved;
    originalValues.value = { ...saved };
    decisionMode.value = null;

    const isReject = mode === 'reject';
    addToast({
      title: t(
        isReject
          ? 'approvals.detail.decision.toast.rejectedTitle'
          : 'approvals.detail.decision.toast.approvedTitle',
      ),
      description: t(
        isReject
          ? 'approvals.detail.decision.toast.rejectedDesc'
          : 'approvals.detail.decision.toast.approvedDesc',
        { id: result.item.id },
      ),
      tone: isReject ? 'warning' : 'success',
    });
  } catch (cause) {
    addToast({
      title: t('approvals.detail.decision.toast.errorTitle'),
      description: t('approvals.detail.decision.toast.errorDesc', {
        message: errorMessage(cause),
      }),
      tone: 'danger',
    });
  }
}

function retry(): void {
  void query.refetch();
}

function backToList(): void {
  void router.push({ name: 'approvals' });
}
</script>

<template>
  <div class="page approval-detail">
    <RouterLink :to="{ name: 'approvals' }" class="back-link">
      <AppIcon name="arrow-left" :size="15" />
      <span>{{ t('approvals.detail.backToList') }}</span>
    </RouterLink>

    <!-- Loading -->
    <div v-if="isInitialLoading" class="approval-detail__loading" role="status" aria-busy="true">
      <span class="sr-only">{{ t('approvals.detail.loading') }}</span>
      <div class="skeleton approval-detail__skeleton-head" aria-hidden="true" />
      <div class="approval-detail__skeleton-grid" aria-hidden="true">
        <div class="skeleton approval-detail__skeleton-form" />
        <div class="skeleton approval-detail__skeleton-side" />
      </div>
    </div>

    <!-- Not found -->
    <StateBlock
      v-else-if="isNotFound"
      tone="empty"
      icon="search"
      :title="t('approvals.detail.notFoundTitle')"
      :description="t('approvals.detail.notFoundDesc')"
    >
      <UiButton variant="secondary" @click="backToList">
        <template #icon><AppIcon name="arrow-left" :size="15" /></template>
        {{ t('approvals.detail.backToList') }}
      </UiButton>
    </StateBlock>

    <!-- Error -->
    <StateBlock
      v-else-if="isLoadError"
      tone="error"
      :title="t('approvals.detail.errorTitle')"
      :description="t('approvals.detail.errorDesc')"
    >
      <UiButton variant="secondary" @click="retry">
        <template #icon><AppIcon name="refresh" :size="15" /></template>
        {{ t('common.retry') }}
      </UiButton>
    </StateBlock>

    <!-- Content -->
    <template v-else-if="item">
      <header class="detail-head">
        <div class="detail-head__top">
          <div class="detail-head__titles">
            <p class="detail-head__id mono">{{ item.id }}</p>
            <h1 class="detail-head__title">{{ item.title }}</h1>
          </div>
          <div class="detail-head__badges">
            <UiBadge :tone="STATUS_TONE[item.status]" dot>
              {{ t(`approvals.status.${item.status}`) }}
            </UiBadge>
            <UiBadge :tone="PRIORITY_TONE[item.priority]" variant="outline">
              {{ t(`approvals.priority.${item.priority}`) }}
            </UiBadge>
          </div>
        </div>
        <dl class="detail-meta">
          <div class="detail-meta__item">
            <dt>{{ t('approvals.detail.meta.requester') }}</dt>
            <dd>{{ item.requester }}</dd>
          </div>
          <div class="detail-meta__item">
            <dt>{{ t('approvals.detail.meta.department') }}</dt>
            <dd>{{ t(`approvals.department.${item.department}`) }}</dd>
          </div>
          <div class="detail-meta__item">
            <dt>{{ t('approvals.detail.meta.type') }}</dt>
            <dd>{{ t(`approvals.type.${item.requestType}`) }}</dd>
          </div>
          <div class="detail-meta__item">
            <dt>{{ t('approvals.detail.meta.amount') }}</dt>
            <dd class="tabular">{{ fmt.currency(item.amount, item.currency) }}</dd>
          </div>
          <div class="detail-meta__item">
            <dt>{{ t('approvals.detail.meta.submittedAt') }}</dt>
            <dd class="tabular">{{ fmt.dateTime(item.submittedAt, 'medium') }}</dd>
          </div>
        </dl>
      </header>

      <div class="detail-grid">
        <!-- Left: schema-driven form -->
        <section class="form-panel" aria-labelledby="approval-form-title">
          <header class="form-panel__head">
            <div class="form-panel__titles">
              <h2 id="approval-form-title" class="form-panel__title">
                {{ t('approvals.detail.form.title') }}
              </h2>
              <p class="form-panel__subtitle">{{ t('approvals.detail.form.subtitle') }}</p>
            </div>
            <div class="form-panel__actions">
              <UiButton
                variant="secondary"
                size="sm"
                :disabled="decided"
                @click="validateFormNow"
              >
                <template #icon><AppIcon name="shield" :size="15" /></template>
                {{ t('approvals.detail.form.validate') }}
              </UiButton>
              <UiButton
                variant="secondary"
                size="sm"
                :disabled="!isModified || decided"
                @click="resetChanges"
              >
                <template #icon><AppIcon name="refresh" :size="15" /></template>
                {{ t('approvals.detail.form.reset') }}
              </UiButton>
            </div>
          </header>

          <div class="form-status" :class="validation.valid ? 'is-valid' : 'is-invalid'">
            <AppIcon :name="validation.valid ? 'check' : 'alert'" :size="14" />
            <span>
              {{
                validation.valid
                  ? t('approvals.detail.form.valid')
                  : t('approvals.detail.form.invalid', { count: issueCount })
              }}
            </span>
            <span v-if="isModified" class="form-status__modified">
              {{ t('approvals.detail.form.modified') }}
            </span>
          </div>

          <SchemaForm
            ref="formRef"
            :key="formKey"
            v-model="values"
            :schema="APPROVAL_SCHEMA"
            :disabled="decided"
          />
        </section>

        <!-- Right: summary, decision, audit trail -->
        <aside class="detail-side">
          <section class="side-card" aria-labelledby="summary-title">
            <header class="side-card__head">
              <h2 id="summary-title" class="side-card__title">
                {{ t('approvals.detail.summary.title') }}
              </h2>
              <span class="side-card__badge tabular">
                {{ t('approvals.detail.summary.sections', { count: sectionCount }) }}
              </span>
            </header>
            <p class="summary-progress">
              {{ t('approvals.detail.summary.completion', { done: stats.completedRequired, total: stats.totalRequired }) }}
            </p>
            <div
              class="summary-meter"
              role="progressbar"
              :aria-valuenow="stats.completedRequired"
              aria-valuemin="0"
              :aria-valuemax="stats.totalRequired"
              :aria-label="t('approvals.detail.summary.title')"
            >
              <span
                class="summary-meter__fill"
                :style="{
                  width: `${stats.totalRequired > 0 ? (stats.completedRequired / stats.totalRequired) * 100 : 0}%`,
                }"
              />
            </div>
            <dl class="summary-list">
              <div v-for="row in summaryRows" :key="row.name" class="summary-row">
                <dt class="summary-row__label">{{ row.label }}</dt>
                <dd class="summary-row__value">{{ row.value }}</dd>
              </div>
            </dl>
          </section>

          <section class="side-card" aria-labelledby="decision-title">
            <header class="side-card__head">
              <h2 id="decision-title" class="side-card__title">
                {{ t('approvals.detail.decision.title') }}
              </h2>
            </header>
            <p class="side-card__desc">{{ t('approvals.detail.decision.subtitle') }}</p>

            <p v-if="decided" class="decision-note decision-note--muted">
              <AppIcon name="lock" :size="14" />
              <span>{{ t('approvals.detail.decision.alreadyDecided') }}</span>
            </p>

            <template v-else>
              <p v-if="!validation.valid" class="decision-note decision-note--warning">
                <AppIcon name="alert" :size="14" />
                <span>{{ t('approvals.detail.decision.invalidForm', { count: issueCount }) }}</span>
              </p>

              <div class="decision-actions">
                <PermissionButton
                  permission="approvals.approve"
                  block
                  :disabled="!validation.valid || decisionBusy"
                  @click="openDecision('approve')"
                >
                  <template #icon><AppIcon name="check" :size="16" /></template>
                  {{ t('approvals.detail.decision.approve') }}
                </PermissionButton>

                <PermissionButton
                  permission="approvals.reject"
                  variant="danger"
                  block
                  :disabled="decisionBusy"
                  @click="openDecision('reject')"
                >
                  <template #icon><AppIcon name="close" :size="16" /></template>
                  {{ t('approvals.detail.decision.reject') }}
                </PermissionButton>

                <PermissionButton
                  v-if="!validation.valid"
                  permission="approvals.override"
                  variant="secondary"
                  block
                  :disabled="decisionBusy"
                  @click="openDecision('override')"
                >
                  <template #icon><AppIcon name="shield" :size="16" /></template>
                  {{ t('approvals.detail.decision.override') }}
                </PermissionButton>
              </div>
            </template>
          </section>

          <section class="side-card" aria-labelledby="audit-title">
            <header class="side-card__head">
              <h2 id="audit-title" class="side-card__title">
                {{ t('approvals.detail.audit.title') }}
              </h2>
              <span class="side-card__badge tabular">{{ auditEvents.length }}</span>
            </header>
            <ol v-if="auditEvents.length > 0" class="audit-list">
              <li v-for="event in auditEvents" :key="event.id" class="audit-item">
                <span class="audit-item__dot" aria-hidden="true" />
                <div class="audit-item__body">
                  <p class="audit-item__action">
                    {{ t(`approvals.detail.audit.actions.${event.action}`) }}
                  </p>
                  <p class="audit-item__meta">
                    <span class="audit-item__actor">{{ event.actor }}</span>
                    <span class="audit-item__role">{{ actorRoleLabel(event.role) }}</span>
                  </p>
                  <p class="audit-item__time tabular">{{ fmt.dateTime(event.at, 'medium') }}</p>
                  <p v-if="event.comment" class="audit-item__comment">{{ event.comment }}</p>
                </div>
              </li>
            </ol>
            <p v-else class="side-card__desc">{{ t('approvals.detail.audit.empty') }}</p>
          </section>
        </aside>
      </div>

      <!-- Decision confirmation modal -->
      <UiModal
        v-model:open="modalOpen"
        :title="modalTitle"
        :description="modalDescription"
        size="sm"
        :close-on-overlay-click="!decisionBusy"
        :show-close="!decisionBusy"
      >
        <UiField
          id="decision-comment"
          :label="t('approvals.detail.decision.dialog.commentLabel')"
          :error="commentTouched ? commentError : undefined"
          :required="requiresComment"
        >
          <textarea
            id="decision-comment"
            class="decision-comment"
            :class="{ 'is-invalid': commentTouched && Boolean(commentError) }"
            rows="3"
            :value="comment"
            :placeholder="commentPlaceholder"
            :disabled="decisionBusy"
            :aria-invalid="commentTouched && Boolean(commentError) || undefined"
            :aria-describedby="commentTouched && commentError ? 'decision-comment-error' : undefined"
            @input="onCommentInput"
            @blur="onCommentBlur"
          />
        </UiField>

        <template #footer>
          <UiButton variant="secondary" :disabled="decisionBusy" @click="closeDecision">
            {{ t('common.cancel') }}
          </UiButton>
          <PermissionButton
            :permission="confirmPermission"
            :variant="decisionMode === 'reject' ? 'danger' : 'primary'"
            :disabled="!commentValid"
            :loading="decisionBusy"
            @click="confirmDecision"
          >
            {{ confirmLabel }}
          </PermissionButton>
        </template>
      </UiModal>
    </template>
  </div>
</template>

<style scoped>
.approval-detail {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.back-link {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  align-self: flex-start;
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
  text-decoration: none;
  border-radius: var(--radius-sm);
}

.back-link:hover {
  color: var(--color-text-primary);
}

.approval-detail__loading {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.approval-detail__skeleton-head {
  height: 128px;
  border-radius: var(--card-radius);
}

.approval-detail__skeleton-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: var(--space-4);
}

.approval-detail__skeleton-form {
  height: 520px;
  border-radius: var(--card-radius);
}

.approval-detail__skeleton-side {
  height: 380px;
  border-radius: var(--card-radius);
}

/* ---------------------------------------------------------------- header */

.detail-head {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  padding: var(--space-5);
  border: 1px solid var(--card-border);
  border-radius: var(--card-radius);
  background:
    linear-gradient(
      135deg,
      color-mix(in srgb, var(--color-brand-500) 10%, var(--color-bg-surface)),
      var(--color-bg-surface) 55%
    );
  box-shadow: var(--card-shadow);
}

.detail-head__top {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
}

.detail-head__titles {
  min-width: 0;
}

.detail-head__id {
  margin: 0;
  font-size: var(--font-size-xs);
  color: var(--color-text-brand);
  letter-spacing: 0.02em;
}

.detail-head__title {
  margin: var(--space-1) 0 0;
  font-size: var(--font-size-2xl);
  font-weight: var(--font-weight-semibold);
  line-height: var(--font-line-height-tight);
  letter-spacing: -0.015em;
  color: var(--color-text-primary);
}

.detail-head__badges {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.detail-meta {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: var(--space-3) var(--space-4);
  margin: 0;
  padding-top: var(--space-4);
  border-top: 1px solid var(--color-border-subtle);
}

.detail-meta__item {
  min-width: 0;
}

.detail-meta__item dt {
  margin: 0 0 2px;
  font-size: 11px;
  color: var(--color-text-tertiary);
  letter-spacing: 0.02em;
}

.detail-meta__item dd {
  margin: 0;
  font-size: var(--font-size-sm);
  color: var(--color-text-primary);
  overflow-wrap: anywhere;
}

/* ------------------------------------------------------------------ grid */

.detail-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: var(--space-4);
  align-items: start;
}

.form-panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
}

.form-panel__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--space-3);
}

.form-panel__titles {
  min-width: 0;
  max-width: 60ch;
}

.form-panel__title {
  margin: 0;
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-primary);
}

.form-panel__subtitle {
  margin: 2px 0 0;
  font-size: var(--font-size-xs);
  color: var(--color-text-tertiary);
}

.form-panel__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.form-status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-md);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-medium);
}

.form-status.is-valid {
  background-color: var(--color-feedback-success-bg);
  border-color: var(--color-feedback-success-border);
  color: var(--color-feedback-success-text);
}

.form-status.is-invalid {
  background-color: var(--color-feedback-warning-bg);
  border-color: var(--color-feedback-warning-border);
  color: var(--color-feedback-warning-text);
}

.form-status__modified {
  margin-inline-start: auto;
  padding: 1px 7px;
  border-radius: var(--radius-full);
  background-color: var(--color-bg-brand-subtle);
  color: var(--color-text-brand);
  font-size: 11px;
}

/* ------------------------------------------------------------------ side */

.detail-side {
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
}

.side-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-4);
  border: 1px solid var(--card-border);
  border-radius: var(--card-radius);
  background-color: var(--card-bg);
  box-shadow: var(--card-shadow);
}

.side-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.side-card__title {
  margin: 0;
  font-size: var(--font-size-md);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-primary);
}

.side-card__badge {
  padding: 1px 7px;
  border-radius: var(--radius-full);
  background-color: var(--color-bg-sunken);
  color: var(--color-text-tertiary);
  font-size: 11px;
}

.side-card__desc {
  margin: 0;
  font-size: var(--font-size-xs);
  color: var(--color-text-tertiary);
  line-height: var(--font-line-height-normal);
}

.summary-progress {
  margin: 0;
  font-size: var(--font-size-xs);
  color: var(--color-text-secondary);
}

.summary-meter {
  height: 6px;
  border-radius: var(--radius-full);
  background-color: var(--color-bg-sunken);
  overflow: hidden;
}

.summary-meter__fill {
  display: block;
  height: 100%;
  border-radius: var(--radius-full);
  background-color: var(--color-brand-500);
  transition: width var(--motion-duration-normal) var(--motion-easing-emphasized);
}

.summary-list {
  display: flex;
  flex-direction: column;
  gap: 0;
  margin: 0;
  max-height: 300px;
  overflow-y: auto;
  border-top: 1px solid var(--color-border-subtle);
}

.summary-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-3);
  padding: 6px 0;
  border-bottom: 1px solid var(--color-border-subtle);
}

.summary-row:last-child {
  border-bottom: 0;
}

.summary-row__label {
  flex: 0 0 auto;
  margin: 0;
  font-size: 11px;
  color: var(--color-text-tertiary);
}

.summary-row__value {
  margin: 0;
  min-width: 0;
  font-size: var(--font-size-xs);
  color: var(--color-text-primary);
  text-align: end;
  overflow-wrap: anywhere;
}

/* ------------------------------------------------------------- decisions */

.decision-note {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  margin: 0;
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-md);
  font-size: var(--font-size-xs);
  line-height: var(--font-line-height-normal);
}

.decision-note--muted {
  background-color: var(--color-bg-sunken);
  color: var(--color-text-secondary);
}

.decision-note--warning {
  background-color: var(--color-feedback-warning-bg);
  color: var(--color-feedback-warning-text);
}

.decision-actions {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

/* ----------------------------------------------------------- audit trail */

.audit-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  margin: 0;
  padding: 0;
  list-style: none;
}

.audit-item {
  display: flex;
  gap: var(--space-3);
}

.audit-item__dot {
  flex: 0 0 auto;
  width: 8px;
  height: 8px;
  margin-top: 5px;
  border-radius: var(--radius-full);
  background-color: var(--color-brand-500);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-brand-500) 22%, transparent);
}

.audit-item__body {
  min-width: 0;
  flex: 1 1 auto;
}

.audit-item__action {
  margin: 0;
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-primary);
}

.audit-item__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1);
  margin: 2px 0 0;
  font-size: 11px;
  color: var(--color-text-secondary);
}

.audit-item__role {
  padding: 0 5px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-full);
  font-size: 10px;
  color: var(--color-text-tertiary);
}

.audit-item__time {
  margin: 2px 0 0;
  font-size: 11px;
  color: var(--color-text-tertiary);
}

.audit-item__comment {
  margin: var(--space-2) 0 0;
  padding: var(--space-2) var(--space-3);
  border-left: 2px solid var(--color-border-default);
  border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
  background-color: var(--color-bg-sunken);
  font-size: var(--font-size-xs);
  color: var(--color-text-secondary);
  line-height: var(--font-line-height-normal);
  overflow-wrap: anywhere;
}

/* --------------------------------------------------------------- modal */

.decision-comment {
  display: block;
  width: 100%;
  min-height: 84px;
  padding: var(--space-2) var(--input-padding-x);
  border: 1px solid var(--input-border);
  border-radius: var(--input-radius);
  background-color: var(--input-bg);
  color: var(--input-text);
  font: inherit;
  font-size: var(--input-font-size);
  line-height: var(--font-line-height-normal);
  resize: vertical;
}

.decision-comment::placeholder {
  color: var(--input-placeholder);
}

.decision-comment:focus {
  outline: none;
  border-color: var(--input-border-focus);
  box-shadow: 0 0 0 var(--focus-width) color-mix(in srgb, var(--focus-ring) 35%, transparent);
}

.decision-comment.is-invalid {
  border-color: var(--input-border-error);
}

@media (max-width: 1120px) {
  .detail-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .detail-side {
    position: static;
  }

  .detail-meta {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .approval-detail__skeleton-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 720px) {
  .detail-meta {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
