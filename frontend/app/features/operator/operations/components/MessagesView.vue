<script setup lang="ts">
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ClipboardPlus,
  MessageCircle,
  Plus,
  Search,
  Send,
} from "@lucide/vue";
import type { OperatorReservationAdapter } from "~/adapters/operator/reservation-adapter";
import type { OperatorReservationSummary } from "~/features/operator/reservations/types";
import { operatorRoutes } from "~/routes/operator-routes";
import { useOperationsPreview } from "../composables/useOperationsPreview";
import type { ConversationKind, OperationConversation } from "../types";
import OperationBranch from "./OperationBranch.vue";
import OperationsDialog from "./OperationsDialog.vue";
import OperationsPreviewNotice from "./OperationsPreviewNotice.vue";

const route = useRoute();
const router = useRouter();
const identity = useIdentity();
const preview = useOperationsPreview();
const { data, isPreview, workspaceSlug } = preview;
const { selectedPropertyId } = useOperatorPropertyScope();
const { $operatorAdapter } = useNuxtApp() as unknown as {
  $operatorAdapter?: OperatorReservationAdapter;
};
const tabs = [
  { id: "customer", label: "고객 메시지" },
  { id: "vendor", label: "업체 메시지" },
  { id: "inquiry", label: "문의" },
] as const;
const tab = ref<ConversationKind>("customer");
const search = ref("");
const filter = ref("all");
const selectedId = ref<string | null>(null);
const draft = ref("");
const composeMode = ref<"out" | "note">("out");
const notice = ref("");
const creating = ref(false);
const newInquiry = reactive({ name: "", subject: "", text: "" });
const linking = ref(false);
const bookings = ref<OperatorReservationSummary[]>([]);
const loadingBookings = ref(false);
const linkError = ref("");
const bookingId = ref("");
let bookingSequence = 0;

const scoped = computed(() =>
  data.value.conversations.filter(preview.matchesScope),
);
const conversations = computed(() =>
  scoped.value
    .filter(
      (item) =>
        item.kind === tab.value &&
        (filter.value !== "pending" || item.needsReply) &&
        (filter.value !== "unread" || item.unread) &&
        (filter.value !== "mine" ||
          item.assignee === identity.user.value?.name) &&
        `${item.name} ${item.subject} ${item.context}`
          .toLowerCase()
          .includes(search.value.trim().toLowerCase()),
    )
    .sort((a, b) => Number(b.needsReply) - Number(a.needsReply)),
);
const selected = computed(() =>
  scoped.value.find((item) => item.id === selectedId.value),
);
const linkedTask = computed(() =>
  data.value.tasks.find((task) => task.id === selected.value?.taskId),
);

async function toggleReply(item: OperationConversation) {
  const needsReply = !item.needsReply;
  if (isPreview) item.needsReply = needsReply;
  else await preview.update(item, `/conversations/${item.id}`, { needsReply });
}
function markRead(item: OperationConversation) {
  if (!item.unread) return;
  if (isPreview) item.unread = false;
  else
    void preview.update(item, `/conversations/${item.id}`, { unread: false });
}
function chooseConversation(conversation: OperationConversation) {
  selectedId.value = conversation.id;
  tab.value = conversation.kind;
  markRead(conversation);
  draft.value = "";
  composeMode.value = "out";
  void router.replace({
    query: { ...route.query, conversation: conversation.id },
  });
}
function switchTab(kind: ConversationKind) {
  tab.value = kind;
  selectedId.value = null;
  draft.value = "";
  const query = { ...route.query };
  delete query.conversation;
  void router.replace({ query });
}
async function send() {
  if (!selected.value || !draft.value.trim()) return;
  if (!isPreview) {
    if (
      !(await preview.update(
        selected.value,
        `/conversations/${selected.value.id}/messages`,
        { direction: composeMode.value, text: draft.value.trim() },
        "POST",
      ))
    )
      return;
  } else {
    selected.value.messages.push({
      id: crypto.randomUUID(),
      direction: composeMode.value,
      text: draft.value.trim(),
      at: new Date().toISOString(),
    });
    if (composeMode.value === "out") selected.value.needsReply = false;
  }
  draft.value = "";
  notice.value =
    composeMode.value === "note"
      ? "내부 메모를 저장했습니다."
      : "답변을 추가했습니다. 실제 메시지는 발송되지 않습니다.";
  void nextTick(() =>
    messageList.value?.scrollTo({ top: messageList.value.scrollHeight }),
  );
}
const messageList = ref<HTMLElement | null>(null);
async function createWork() {
  if (!selected.value) return;
  const task = await preview.taskFromConversation(selected.value);
  if (!task) return;
  notice.value = `요청·작업에 연결했습니다: ${task.title}`;
}
async function createInquiry() {
  if (
    !preview.canCreate.value ||
    !newInquiry.name.trim() ||
    !newInquiry.subject.trim() ||
    !newInquiry.text.trim()
  )
    return;
  const branch = preview.creationScope();
  if (!branch) return;
  let item: OperationConversation = {
    ...branch,
    id: `conversation-${crypto.randomUUID()}`,
    kind: "inquiry",
    name: newInquiry.name.trim(),
    initials: newInquiry.name.trim().slice(0, 1),
    subject: newInquiry.subject.trim(),
    context: "예약 전 상담",
    room: "",
    unread: false,
    needsReply: true,
    assignee: identity.user.value?.name ?? "",
    messages: [
      {
        id: crypto.randomUUID(),
        text: newInquiry.text.trim(),
        direction: "in",
        at: new Date().toISOString(),
      },
    ],
  };
  if (!isPreview) {
    const { buildingId, kind, name, initials, subject, context, assignee } =
      item;
    const saved = await preview.request<OperationConversation>(
      "/conversations",
      "POST",
      {
        buildingId,
        kind,
        name,
        initials,
        subject,
        context,
        assignee,
        text: newInquiry.text.trim(),
      },
    );
    if (!saved) return;
    item = saved;
  }
  data.value.conversations.unshift(item);
  creating.value = false;
  search.value = "";
  filter.value = "all";
  chooseConversation(item);
  Object.assign(newInquiry, { name: "", subject: "", text: "" });
}
async function openLink() {
  linking.value = true;
  loadingBookings.value = true;
  linkError.value = "";
  bookingId.value = "";
  const sequence = ++bookingSequence;
  try {
    if (!$operatorAdapter) throw new Error("예약 목록을 불러올 수 없습니다.");
    const result = await $operatorAdapter.listReservations(
      workspaceSlug.value,
      "ALL",
    );
    if (sequence === bookingSequence) bookings.value = [...result];
  } catch (cause) {
    if (sequence === bookingSequence)
      linkError.value =
        cause instanceof Error
          ? cause.message
          : "예약 목록을 불러오지 못했습니다.";
  } finally {
    if (sequence === bookingSequence) loadingBookings.value = false;
  }
}
async function linkReservation() {
  const booking = bookings.value.find((item) => item.id === bookingId.value);
  if (!selected.value || !booking) return;
  if (!isPreview) {
    if (
      !(await preview.update(
        selected.value,
        `/conversations/${selected.value.id}`,
        { reservationId: booking.id },
      ))
    )
      return;
  } else {
    selected.value.reservationId = booking.id;
    selected.value.kind = "customer";
    selected.value.context = `${booking.roomName} · 예약 연결`;
    selected.value.room = booking.roomNumber;
    selected.value.messages.push({
      id: crypto.randomUUID(),
      direction: "note",
      text: `예약 ${booking.id}에 연결했습니다. 기존 문의 이력을 유지합니다.`,
      at: new Date().toISOString(),
    });
  }
  tab.value = "customer";
  linking.value = false;
  notice.value = "기존 대화를 유지하고 고객 메시지로 연결했습니다.";
}
function time(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(value));
}
watch(
  [() => route.query.conversation, scoped],
  () => {
    const id = route.query.conversation;
    if (typeof id !== "string" || selectedId.value === id) return;
    const item = scoped.value.find((conversation) => conversation.id === id);
    if (item) {
      selectedId.value = item.id;
      tab.value = item.kind;
      markRead(item);
      draft.value = "";
      composeMode.value = "out";
    }
  },
  { immediate: true },
);
watch([workspaceSlug, selectedPropertyId], () => {
  selectedId.value = null;
  draft.value = "";
  notice.value = "";
  linking.value = false;
  creating.value = false;
  bookingSequence += 1;
});
onBeforeUnmount(() => {
  bookingSequence += 1;
});
watch(creating, (open) => {
  if (open) preview.prepareCreation();
});
watch([creating, linking], () => {
  preview.error.value = "";
});
</script>

<template>
  <div class="ops-page">
    <header class="ops-page-header">
      <div>
        <span class="ops-kicker">운영 업무</span>
        <h1>메시지·문의</h1>
        <p class="ops-description">
          고객과 업체의 대화를 나누어 보고, 필요한 작업으로 연결하세요.
        </p>
      </div>
      <button
        class="ops-button primary"
        :disabled="!preview.canCreate.value"
        @click="creating = true"
      >
        <Plus :size="16" />문의 등록
      </button>
    </header>
    <OperationsPreviewNotice
      :is-preview="isPreview"
      :error="preview.error.value"
      :busy="preview.busy.value"
      :can-create="preview.canCreate.value"
      :sample-loaded="data.sampleLoaded"
      @sample="preview.loadSample"
    />
    <p v-if="notice" class="ops-notice" role="status">{{ notice }}</p>
    <section class="ops-panel" aria-label="메시지함">
      <nav class="ops-tabs" aria-label="대화 구분">
        <button
          v-for="item in tabs"
          :key="item.id"
          :class="{ active: tab === item.id }"
          :aria-pressed="tab === item.id"
          @click="switchTab(item.id)"
        >
          {{ item.label
          }}<span>{{
            scoped.filter(
              (conversation) =>
                conversation.kind === item.id && conversation.needsReply,
            ).length
          }}</span>
        </button>
      </nav>
      <div class="messages-layout" :class="{ 'has-selection': selected }">
        <aside class="conversation-sidebar" aria-label="대화 목록">
          <div class="conversation-filters">
            <label class="ops-search"
              ><Search :size="16" /><input
                v-model="search"
                type="search"
                aria-label="대화 검색"
                placeholder="이름, 객실, 문의 내용 검색" /></label
            ><select v-model="filter" aria-label="대화 상태">
              <option value="all">전체 대화</option>
              <option value="pending">답변 대기</option>
              <option value="unread">읽지 않음</option>
              <option value="mine">내 담당</option>
            </select>
          </div>
          <div class="conversation-items">
            <button
              v-for="item in conversations"
              :key="item.id"
              class="conversation-item"
              :class="{ selected: selectedId === item.id }"
              :aria-pressed="selectedId === item.id"
              @click="chooseConversation(item)"
            >
              <span class="conversation-avatar">{{ item.initials }}</span><span
                class="conversation-copy"
                ><span class="conversation-name"
                  ><strong>{{ item.name }}</strong
                  ><span
                    v-if="item.unread"
                    class="unread-dot"
                    aria-label="읽지 않음" /></span
                ><small>{{ item.context }}</small
                ><span class="conversation-subject">{{ item.subject }}</span
                ><span v-if="item.needsReply" class="ops-badge amber"
                  >답변 대기</span
                ></span
              >
            </button>
            <div v-if="!conversations.length" class="ops-empty">
              <MessageCircle :size="28" /><strong>대화가 없습니다.</strong>
              <p>
                {{
                  scoped.length
                    ? "검색·상태 조건을 확인하세요."
                    : "수신한 메시지와 등록한 문의가 여기에 표시됩니다."
                }}
              </p>
              <button
                v-if="preview.canCreate.value"
                class="ops-button"
                @click="creating = true"
              >
                문의 등록
              </button>
            </div>
          </div>
        </aside>
        <div v-if="selected" class="conversation-detail">
          <header class="conversation-header">
            <button
              class="ops-button small mobile-back"
              aria-label="대화 목록으로"
              @click="selectedId = null"
            >
              <ArrowLeft :size="16" />
            </button>
            <div>
              <h2>{{ selected.name }}</h2>
              <p>{{ selected.buildingName }} · {{ selected.context }}</p>
            </div>
            <button
              class="ops-button small"
              :disabled="preview.busy.value"
              @click="toggleReply(selected)"
            >
              <Check :size="14" />{{
                selected.needsReply ? "응답 완료 표시" : "답변 대기로 변경"
              }}
            </button>
          </header>
          <div class="conversation-context">
            <span>담당 · {{ selected.assignee || "미배정" }}</span>
            <div class="ops-actions">
              <NuxtLink
                v-if="selected.taskId"
                class="ops-link"
                :to="`${operatorRoutes.exceptions(workspaceSlug)}?task_id=${selected.taskId}`"
                >작업 {{ linkedTask?.status === "done" ? "완료" : "진행 확인"
                }}<ArrowUpRight :size="13" /></NuxtLink
              ><button v-else class="ops-button text small" @click="createWork">
                <ClipboardPlus :size="14" />작업으로 연결</button
              ><NuxtLink
                v-if="selected.reservationId"
                class="ops-link"
                :to="
                  operatorRoutes.reservation(
                    workspaceSlug,
                    selected.reservationId,
                  )
                "
                >예약 보기</NuxtLink
              ><button
                v-else-if="selected.kind === 'inquiry'"
                class="ops-button small"
                @click="openLink"
              >
                예약 연결
              </button>
            </div>
          </div>
          <div
            ref="messageList"
            class="message-list"
            role="log"
            aria-label="대화 내역"
            aria-live="polite"
          >
            <p class="conversation-date">{{ selected.subject }}</p>
            <div
              v-for="message in selected.messages"
              :key="message.id"
              class="message"
              :class="message.direction"
            >
              <span v-if="message.direction === 'note'" class="message-author"
                >내부 메모 · 상대에게 보이지 않음</span
              >
              <div>{{ message.text }}</div>
              <time>{{ time(message.at) }}</time>
            </div>
          </div>
          <form class="message-composer" @submit.prevent="send">
            <label
              ><span class="sr-only">메시지 작성 방식</span
              ><select v-model="composeMode">
                <option value="out">답변</option>
                <option value="note">내부 메모</option>
              </select></label
            ><textarea
              v-model="draft"
              :aria-label="
                composeMode === 'note' ? '내부 메모 작성' : '답변 작성'
              "
              :placeholder="
                composeMode === 'note'
                  ? '팀에만 공유할 내용을 적어 주세요.'
                  : '답변을 입력하세요.'
              "
              rows="3"
              maxlength="3000"
            />
            <div class="composer-footer">
              <small>실제 메시지를 발송하지 않습니다.</small
              ><button
                type="submit"
                class="ops-button primary"
                :disabled="!draft.trim() || preview.busy.value"
              >
                <Send :size="14" />{{
                  composeMode === "note" ? "메모 저장" : "답변 기록"
                }}
              </button>
            </div>
          </form>
        </div>
        <div v-else class="ops-empty conversation-placeholder">
          <MessageCircle :size="36" /><strong>대화를 선택해 주세요.</strong>
          <p>
            메시지, 관련 요청과 처리 내역을<br />한 흐름으로 확인할 수 있습니다.
          </p>
          <span class="ops-help">문의는 예약 전 상담입니다.</span>
        </div>
      </div>
    </section>
    <OperationsDialog
      :busy="preview.busy.value"
      :error="preview.error.value"
      :open="creating"
      title="문의 등록"
      @close="creating = false"
      ><form class="ops-form" @submit.prevent="createInquiry">
        <OperationBranch
          v-if="!isPreview"
          v-model="preview.branchId.value"
          :branches="preview.branches.value"
        />
        <p class="ops-help">전화·방문으로 접수한 예약 전 문의를 기록합니다.</p>
        <label
          >문의 고객<input
            v-model="newInquiry.name"
            required
            maxlength="60"
            placeholder="고객명" /></label
        ><label
          >문의 제목<input
            v-model="newInquiry.subject"
            required
            maxlength="120"
            placeholder="예: 다음 달 한 달 이용 문의" /></label
        ><label
          >문의 내용<textarea
            v-model="newInquiry.text"
            required
            rows="4"
            maxlength="2000"
          />
        </label>
        <div class="ops-actions">
          <button type="button" class="ops-button" @click="creating = false">
            취소</button
          ><button type="submit" class="ops-button primary">문의 등록</button>
        </div>
      </form></OperationsDialog
    >
    <OperationsDialog
      :busy="preview.busy.value"
      :error="preview.error.value"
      :open="linking"
      title="기존 예약에 문의 연결"
      @close="linking = false"
      ><form class="ops-form" @submit.prevent="linkReservation">
        <p class="ops-help">
          선택한 예약을 이 대화에 연결합니다. 기존 문의와 메시지 이력은 그대로
          유지됩니다.
        </p>
        <p v-if="loadingBookings" role="status">
          예약 목록을 불러오는 중입니다.
        </p>
        <p v-else-if="linkError" class="ops-notice error" role="alert">
          {{ linkError }}
        </p>
        <label v-else-if="bookings.length"
          >연결할 예약<select v-model="bookingId" required>
            <option value="">예약 선택</option>
            <option
              v-for="booking in bookings"
              :key="booking.id"
              :value="booking.id"
            >
              {{ booking.guestName }} · {{ booking.roomName }} ·
              {{ booking.checkIn }}
            </option>
          </select></label
        >
        <p v-else class="ops-help">
          연결할 예약이 없습니다. 예약을 먼저 등록해 주세요.
        </p>
        <div class="ops-actions">
          <NuxtLink
            class="ops-button"
            :to="operatorRoutes.reservationNew(workspaceSlug)"
            >예약 등록으로 이동</NuxtLink
          ><button
            type="submit"
            class="ops-button primary"
            :disabled="!bookingId || loadingBookings"
          >
            예약 연결
          </button>
        </div>
      </form></OperationsDialog
    >
  </div>
</template>

<style src="~/assets/css/operator-workspace/operations.css"></style>
<style scoped>
.messages-layout {
  display: grid;
  grid-template-columns: 300px minmax(0, 1fr);
  min-height: 620px;
}
.conversation-sidebar {
  border-right: 1px solid var(--op-rule);
}
.conversation-filters {
  display: grid;
  gap: 6px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--op-rule);
}
.conversation-filters select,
.message-composer select {
  width: fit-content;
  min-height: 32px;
  padding: 4px 8px;
  border: 1px solid var(--op-rule);
  border-radius: var(--op-radius);
  background: var(--op-surface);
  color: var(--op-body);
  font: inherit;
  font-size: 12px;
}
.conversation-items {
  max-height: 580px;
  overflow-y: auto;
}
.conversation-item {
  display: flex;
  gap: 12px;
  width: 100%;
  padding: 20px 16px;
  border: 0;
  border-bottom: 1px solid var(--op-rule);
  background: transparent;
  text-align: left;
  cursor: pointer;
  font: inherit;
}
.conversation-item:hover,
.conversation-item.selected {
  background: var(--op-soft);
}
.conversation-avatar {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--op-paper);
  color: var(--op-primary);
  font-size: 14px;
  font-weight: 600;
}
.conversation-copy {
  display: grid;
  justify-items: start;
  gap: 5px;
  min-width: 0;
}
.conversation-name {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
}
.unread-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--op-primary);
}
.conversation-copy small {
  color: var(--op-muted);
  font-size: 11px;
}
.conversation-subject {
  overflow: hidden;
  width: 100%;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--op-body);
  font-size: 12px;
}
.conversation-detail {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.conversation-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  padding: 20px 24px;
}
.conversation-header h2 {
  margin: 0;
  font-size: 18px;
}
.conversation-header p {
  margin: 4px 0 0;
  color: var(--op-muted);
  font-size: 12px;
}
.conversation-context {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 10px 24px;
  border-block: 1px solid var(--op-rule);
  color: var(--op-muted);
  font-size: 12px;
}
.conversation-context a {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.message-list {
  display: flex;
  flex-direction: column;
  flex: 1;
  gap: 20px;
  min-height: 260px;
  max-height: 420px;
  overflow-y: auto;
  padding: 24px;
  background: var(--op-paper);
}
.conversation-date {
  margin: 0 0 4px;
  text-align: center;
  color: var(--op-muted);
  font-size: 12px;
}
.message {
  display: grid;
  justify-items: start;
  align-self: flex-start;
  max-width: 85%;
  gap: 5px;
}
.message > div {
  padding: 12px 16px;
  border: 1px solid var(--op-rule);
  border-radius: var(--op-radius);
  background: var(--op-surface);
  font-size: 14px;
  line-height: 1.7;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.message.out {
  align-self: flex-end;
  justify-items: end;
}
.message.out > div {
  border-color: var(--op-soft);
  background: var(--op-soft);
}
.message.note {
  max-width: 100%;
  align-self: stretch;
}
.message.note > div {
  width: 100%;
  box-sizing: border-box;
  background: #fff5e3;
  border-color: #f0e4cd;
}
.message time,
.message-author {
  color: var(--op-muted);
  font-size: 11px;
}
.message-composer {
  display: grid;
  gap: 10px;
  padding: 16px 24px;
  border-top: 1px solid var(--op-rule);
}
.message-composer textarea {
  width: 100%;
  resize: vertical;
  min-height: 68px;
  padding: 4px 0;
  border: 0;
  color: var(--op-ink);
  background: transparent;
  font: inherit;
  font-size: 14px;
}
.composer-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.composer-footer small {
  color: var(--op-muted);
  font-size: 11px;
}
.mobile-back {
  display: none;
}
@media (max-width: 1100px) {
  .messages-layout {
    grid-template-columns: 250px minmax(0, 1fr);
  }
}
@media (max-width: 700px) {
  .messages-layout {
    display: block;
    min-height: 440px;
  }
  .conversation-sidebar {
    border-right: 0;
  }
  .has-selection .conversation-sidebar,
  .conversation-placeholder {
    display: none;
  }
  .mobile-back {
    display: inline-flex;
  }
  .conversation-header,
  .conversation-context,
  .message-composer {
    padding-inline: 16px;
  }
  .composer-footer {
    align-items: flex-end;
  }
}
</style>
