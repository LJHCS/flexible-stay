<script setup lang="ts">
import { Wallet, ArrowUpRight, Landmark, RefreshCw } from "@lucide/vue";
import { canManageWorkspace } from "~/types/workspace";
import { operatorRoutes } from "~/routes/operator-routes";
import type {
  OperationsPreview,
  OperationCharge,
} from "../../operations/types";
import { won, dateInSeoul } from "../../operations/types";
import OperationsDialog from "../../operations/components/OperationsDialog.vue";
import {
  monthlyFlow,
  matchingCharges,
  bankBalances,
  type BankStatus,
  type BankPreference,
  type BankLink,
  unpaid,
  type BankEntry,
} from "../cash-flow";

const emit = defineEmits<{ tasks: [tasks: OperationsPreview["tasks"] | null | undefined] }>();
const props = defineProps<{
  slug: string;
  buildingId?: string;
  properties: readonly { id: string; name: string }[];
  asOf: string;
}>();
const { $operationsApi: api } = useNuxtApp();
const { workspaceMemberships } = useIdentity();
const management = computed(() =>
  workspaceMemberships.value.some(
    (m) => m.workspace.slug === props.slug && canManageWorkspace(m.role),
  ),
);
const ledger = ref<OperationsPreview>();
const entries = ref<BankEntry[]>([]);
const loadedBank = ref(false);
const today = dateInSeoul();
const month = ref((props.asOf || today).slice(0, 7));
const flow = computed(() =>
  monthlyFlow(charges.value, settlements.value, month.value),
);
const charges = computed(() => ledger.value?.charges ?? []);
const settlements = computed(() => ledger.value?.settlements ?? []);
const unpaidBills = computed(() =>
  charges.value
    .filter((c) => unpaid(c) > 0)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
);
const overdue = computed(() =>
  unpaidBills.value.filter((c) => c.dueDate < today),
);
const unpaidTotal = computed(() =>
  unpaidBills.value.reduce((sum, c) => sum + unpaid(c), 0),
);
const pending = computed(() =>
  settlements.value
    .filter((x) => x.status !== "paid")
    .reduce((sum, s) => sum + s.amount, 0),
);
const trend = computed(() => {
  const [year, number] = month.value.split("-").map(Number);
  if (!year || !number) return [];
  return Array.from({ length: 6 }, (_, i) => {
    const key = new Date(Date.UTC(year, number - 6 + i, 1))
      .toISOString()
      .slice(0, 7);
    const m = monthlyFlow(charges.value, settlements.value, key);
    return { key, incoming: m.received + m.deposit, outgoing: m.outgoing };
  });
});
const maximum = computed(() =>
  Math.max(1, ...trend.value.flatMap((m) => [m.incoming, m.outgoing])),
);
const forecast = computed(() => {
  const end = new Date(Date.parse(today) + 29 * 86400000)
    .toISOString()
    .slice(0, 10);
  const within = (d: string) => d >= today && d <= end;
  return {
    income: unpaidBills.value
      .filter((c) => within(c.dueDate))
      .reduce((sum, c) => sum + unpaid(c), 0),
    outgoing: settlements.value
      .filter((s) => s.status !== "paid" && within(s.dueDate))
      .reduce((sum, s) => sum + s.amount, 0),
  };
});
const bank = ref<BankStatus>();
const links = computed(() => bank.value?.connections ?? []);
const connected = computed(() => links.value.some(link => link.active));
const accounts = computed(() => bankBalances(entries.value, links.value));
const days = ref(7);
const removing = ref("");
const timestamp = (at: string | null) => at
  ? new Date(at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", hour12: false })
  : "조회 전";
const balance = computed(() =>
  accounts.value.length && accounts.value.every((a) => a.balance !== null)
    ? accounts.value.reduce((sum, a) => sum + a.balance!, 0)
    : null,
);
const unresolved = computed(() =>
  entries.value.filter((e) => e.amount > 0 && !e.chargeId && !e.reviewed),
);
const missingDates = computed(
  () =>
    settlements.value.some((s) => s.status === "paid" && !s.paidAt) ||
    charges.value.some((c) => c.payments.some((p) => !p.at)),
);
const busy = ref(false),
  failure = ref(""),
  dialogError = ref(""),
  message = ref("");
const panel = ref<"import" | "bank" | "due" | "connect" | null>(null);
const account = ref(""),
  branch = ref(""),
  file = ref("");
const preview = ref<{
  count: number;
  duplicates: number;
  incoming: number;
  outgoing: number;
  sample: BankEntry[];
}>();
const chosen = ref<BankEntry>(),
  chargeId = ref("");
const bankFilter = ref("pending");
const displayed = computed(() =>
  bankFilter.value === "pending" ? unresolved.value : entries.value,
);
const target = computed(() =>
  unpaidBills.value.find((c) => c.id === chargeId.value),
);
const eligible = computed(() =>
  unpaidBills.value.filter(
    (c) =>
      c.buildingId === chosen.value?.buildingId &&
      unpaid(c) >= (chosen.value?.amount ?? 0),
  ),
);
let seq = 0;
async function load() {
  const id = ++seq;
  if (!api) return;
  const suffix = props.buildingId
    ? "?buildingId=" + encodeURIComponent(props.buildingId)
    : "";
  ledger.value = undefined;
  emit("tasks", undefined);
  entries.value = [];
  failure.value = "";
  loadedBank.value = false;
  try {
    const data = await api.operations<OperationsPreview>(
      props.slug,
      suffix,
      {},
    );
    if (id !== seq) return;
    ledger.value = data;
    emit("tasks", data.tasks);
    if (management.value) {
      const [rows, status] = await Promise.all([
        api.operations<BankEntry[]>(props.slug, "/bank" + suffix, {}),
        api.operations<BankStatus>(props.slug, "/bank/connections" + suffix, {}),
      ]);
      if (id !== seq) return;
      entries.value = rows;
      bank.value = status;
      loadedBank.value = true;
    }
  } catch {
    if (id === seq && !ledger.value) emit("tasks", null);
    if (id === seq)
      failure.value = ledger.value
        ? "거래내역을 불러오지 못했습니다."
        : "재무 기록을 불러오지 못했습니다.";
  }
}
watch(
  [() => props.slug, () => props.buildingId, management],
  () => {
    panel.value = null;
    bank.value = undefined;
    message.value = "";
    busy.value = false;
    if (import.meta.client) void load();
  },
  { immediate: true },
);
onBeforeUnmount(() => {
  ++seq;
});
function open(mode: typeof panel.value) {
  removing.value = "";
  dialogError.value = "";
  message.value = "";
  chosen.value = undefined;
  chargeId.value = "";
  branch.value =
    props.buildingId ??
    (props.properties.length === 1 ? props.properties[0]!.id : "");
  file.value = "";
  account.value = "";
  preview.value = undefined;
  panel.value = mode;
  if (mode === "connect") restoreSetup();
}
function restoreSetup() {
  const item = bank.value?.preferences.find(p => p.buildingId === branch.value);
  account.value = item?.alias ?? "";
  days.value = item?.days ?? 7;
  message.value = "";
}
watch(branch, () => { if (panel.value === "connect") restoreSetup(); });
function connect() {
  if (!bank.value) return;
  if ((account.value.match(/\d/g) ?? []).length > 4) {
    dialogError.value = "계좌번호를 입력하지 마세요. 별칭에는 숫자를 4자리까지만 사용할 수 있습니다.";
    return;
  }
  const setup = { alias: account.value, buildingId: branch.value, days: days.value };
  if (!bank.value.configured) {
    void post<BankPreference>("/connections/preferences", setup, (saved) => {
      if (!bank.value) return;
      bank.value.preferences = [...bank.value.preferences.filter(p => p.buildingId !== saved.buildingId), saved];
      message.value = "내 설정을 저장했습니다. 서비스가 준비되면 여기서 계좌 인증을 완료하세요.";
    });
    return;
  }
  void post<{ state: string; url: string }>("/connections/authorize", setup, ({ state, url }) => {
    const target = new URL(url);
    if (!["https://openapi.openbanking.or.kr", "https://testapi.openbanking.or.kr"].includes(target.origin)
      || target.pathname !== "/oauth/2.0/authorize" || target.searchParams.get("state") !== state) {
      dialogError.value = "인증 주소를 확인할 수 없습니다.";
      return;
    }
    sessionStorage.setItem("bank-approval", JSON.stringify({ state, slug: props.slug }));
    window.location.assign(target.href);
  });
}
function updateLink(link: BankLink, action: "sync" | "disconnect") {
  message.value = "";
  void post<{ count?: number; connection?: BankLink }>("/connections/" + link.id + "/" + action, {}, (result) => {
    removing.value = "";
    message.value = action === "disconnect" ? "연결을 해제했습니다."
      : result.connection?.problem ? "조회에 실패했습니다. 마지막으로 확인한 내역을 유지합니다."
      : "조회 완료 · 새 거래 " + result.count + "건";
    busy.value = false;
    void load();
  });
}
watch([branch, account, file], () => {
  preview.value = undefined;
});
async function readFile(event: Event) {
  const source = (event.target as HTMLInputElement).files?.[0];
  dialogError.value = "";
  file.value = "";
  if (!source) return;
  if (source.size > 2_000_000) {
    dialogError.value = "2MB 이하의 파일을 선택해 주세요.";
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    file.value = String(reader.result).split(",")[1] ?? "";
  };
  reader.onerror = () => {
    dialogError.value = "파일을 읽을 수 없습니다.";
  };
  reader.readAsDataURL(source);
}
async function post<T>(
  path: string,
  body: Record<string, unknown>,
  done: (result: T) => void,
) {
  if (!api || busy.value) return;
  const id = seq;
  busy.value = true;
  dialogError.value = "";
  try {
    const result = await api.operations<T>(props.slug, "/bank" + path, {
      method: "POST",
      body,
    });
    if (id === seq) done(result);
  } catch (error) {
    if (id !== seq) return;
    const detail = (error as { data?: { detail?: unknown } }).data?.detail;
    dialogError.value =
      typeof detail === "string" && /[가-힣]/.test(detail)
        ? detail
        : "저장할 수 없습니다. 새로고침 후 잔액과 중복 여부를 확인하세요.";
  } finally {
    if (id === seq) busy.value = false;
  }
}
function upload() {
  const confirm = !!preview.value;
  void post<NonNullable<typeof preview.value>>(
    "/import",
    {
      account: account.value,
      buildingId: branch.value,
      file: file.value,
      confirm,
    },
    (result) => {
      if (!confirm) {
        preview.value = result;
        return;
      }
      panel.value = null;
      file.value = "";
      message.value =
        result.count + "건을 가져왔습니다. 입금 내역을 확인해 주세요.";
      busy.value = false;
      void load();
    },
  );
}
function choose(entry: BankEntry) {
  chosen.value = entry;
  const candidates = matchingCharges(entry, charges.value);
  chargeId.value = candidates.length === 1 ? candidates[0]!.id : "";
  dialogError.value = "";
}
function apply() {
  const row = chosen.value,
    bill = target.value;
  if (!row || !bill) return;
  void post<OperationCharge>(
    "/" + row.id + "/apply/" + bill.id,
    {},
    (result) => {
      Object.assign(bill, result);
      row.chargeId = bill.id;
      chosen.value = undefined;
      message.value = bill.customer + " · " + won(row.amount) + "원 수납 반영";
    },
  );
}
function review(row: BankEntry) {
  void post<BankEntry>("/" + row.id + "/review", {}, (result) => {
    Object.assign(row, result);
    chosen.value = undefined;
  });
}
</script>

<template>
  <section class="cash" aria-label="지점 자금 현황">
    <div class="cash-head">
      <h2><Wallet :size="19" />자금 현황</h2>
      <input
        type="month"
        v-model="month"
        aria-label="수납·지급 조회 월"
        :max="today.slice(0, 7)"
        @change="month ||= today.slice(0, 7)"
      />
      <button type="button" @click="load" aria-label="새로고침">
        <RefreshCw :size="16" />
      </button>
      <button v-if="management" @click="open('import')">거래내역 가져오기</button>
      <button v-if="management" class="action" @click="open('connect')">
        <Landmark :size="16" />{{ links.length ? "계좌 연결 관리" : "계좌 연결" }}
      </button>
    </div>
    <p v-if="failure" role="alert">{{ failure }}</p>
    <p v-if="!ledger && !failure" role="status">
      재무 기록을 불러오는 중입니다.
    </p>
    <template v-if="ledger">
      <div class="cash-grid">
        <article class="net">
          <span>선택 월 수납 − 지급</span><strong>{{ won(flow.net) }}원</strong
          ><small>보증금 수납 포함 · 기록일 기준</small>
        </article>
        <article>
          <span>이용료 수납</span><strong>{{ won(flow.received) }}원</strong
          ><small>보증금 수납 {{ won(flow.deposit) }}원</small>
        </article>
        <article>
          <span>정산·지출 지급</span><strong>{{ won(flow.outgoing) }}원</strong
          ><NuxtLink :to="operatorRoutes.settlements(slug)"
            >전체 지급 대기 {{ won(pending) }}원 ↗</NuxtLink
          >
        </article>
        <article>
          <span>현재 미수금 · 전 기간</span
          ><strong>{{ won(unpaidTotal) }}원</strong
          ><button class="link" @click="open('due')">
            기한 초과 {{ overdue.length }}건 · 상세 <ArrowUpRight :size="14" />
          </button>
        </article>
      </div>
      <div class="bank-strip" v-if="management && loadedBank">
        <b>계좌 잔액</b
        ><strong>{{
          balance === null
            ? accounts.length
              ? "잔액 미확인"
              : "거래내역 없음"
            : won(balance) + "원"
        }}</strong>
        <span v-if="connected">연결 계좌만 합산 ·
          {{ links.some(l => l.active && l.problem) ? "조회 오류 · 이전 잔액" : "마지막 조회 기준" }}
        </span>
        <span v-else>{{ links.length ? "자동 조회 중단 · " : "" }}업로드한 거래내역 기준</span>
        <button @click="open('bank')">
          미확인 입금 {{ unresolved.length }}건 · 거래내역 보기
        </button>
      </div>
      <details class="trends">
        <summary>
          최근 6개월 추이 · 오늘부터 30일간 수납 예정
          {{ won(forecast.income) }}원 / 지급 예정
          {{ won(forecast.outgoing) }}원
        </summary>
        <div class="bars" v-for="m in trend" :key="m.key">
          <b>{{ m.key }}</b>
          <div>
            <span>수납 {{ won(m.incoming) }}원</span>
            <div
              class="bar"
              :style="{ width: (100 * m.incoming) / maximum + '%' }"
            ></div>
            <span>지급 {{ won(m.outgoing) }}원</span>
            <div
              class="bar out"
              :style="{ width: (100 * m.outgoing) / maximum + '%' }"
            ></div>
          </div>
        </div>
        <small
          >수납은 보증금을 포함합니다. 예정 금액은 등록된 미수금과 미지급 내역의
          기한 기준입니다.</small
        >
      </details>
      <small v-if="missingDates"
        >처리 날짜가 없는 이전 기록은 월별 합계에서 제외됩니다.</small
      >
      <p v-if="message && !panel" role="status">{{ message }}</p>
    </template>
    <OperationsDialog
      :open="!!panel"
      :busy="busy"
      :error="dialogError"
      :title="
        panel === 'connect' ? '계좌 연결 관리' : panel === 'import'
          ? '통장 거래내역 가져오기'
          : panel === 'bank'
            ? '계좌별 거래내역'
            : '미수금 내역'
      "
      @close="open(null)"
    >
      <div v-if="panel === 'connect'" class="bank-form">
        <p v-if="!bank" role="status">{{ failure || "계좌 연결 상태를 확인하고 있습니다." }}</p>
        <template v-else>
          <p v-if="message" role="status">{{ message }}</p>
          <article v-for="link in links" :key="link.id" class="line">
            <b>{{ link.alias }} · {{ link.label }}</b>
            <small>{{ properties.find(p => p.id === link.buildingId)?.name }} ·
              {{ link.active ? timestamp(link.syncedAt) : "연결 중단" }}</small>
            <strong v-if="link.active && link.balance !== null">{{ won(link.balance) }}원</strong>
            <p v-if="!link.active">다시 연결하려면 같은 지점과 별칭으로 인증하세요.</p>
            <p v-else-if="link.problem" role="alert">조회 실패 · 마지막 조회 기록을 표시합니다.</p>
            <div v-if="removing === link.id" class="line">
              <p>이 서비스에서 조회 권한을 삭제하고 자동 조회를 중단합니다. 기존 거래내역은 유지됩니다.</p>
              <button :disabled="busy" @click="updateLink(link, 'disconnect')">연결 해제 확인</button>
              <button :disabled="busy" @click="removing = ''">취소</button>
            </div>
            <div v-else-if="link.active" class="link-actions">
              <button :disabled="busy || !bank.configured" @click="updateLink(link, 'sync')">지금 조회</button>
              <button :disabled="busy" @click="removing = link.id">연결 해제</button>
            </div>
          </article>
          <div v-if="!bank.configured" class="bank-guide">
            <b>금융결제원 오픈뱅킹 설정이 필요합니다</b>
            <p>서비스 운영자가 조회 API를 등록하면 여기서 본인 인증 후 계좌를 선택할 수 있습니다.</p>
            <p>지금은 은행에서 받은 거래내역 파일로 잔액과 입출금을 확인할 수 있습니다.</p>
            <button @click="open('import')">엑셀·CSV 가져오기</button>
          </div>
          <form class="bank-form" @submit.prevent="connect">
            <b>{{ !bank.configured ? "내 계좌 연결 설정 미리 저장" : bank.sandbox ? "테스트 계좌 연결" : "금융결제원 오픈뱅킹" }}</b>
            <p>계좌번호와 비밀번호는 이곳에 입력하지 마세요. 실제 계좌는 금융결제원에서 인증한 뒤 선택합니다.</p>
            <label>지점<select v-model="branch" required :disabled="!!buildingId">
              <option disabled value="">지점 선택</option>
              <option v-for="p in properties" :key="p.id" :value="p.id">{{ p.name }}</option>
            </select></label>
            <label>계좌 별칭<input v-model.trim="account" required maxlength="48" placeholder="예) 성수점 운영비" /></label>
            <label>처음 가져올 기간<select v-model="days">
              <option :value="1">오늘</option><option :value="7">최근 7일</option><option :value="30">최근 30일</option>
            </select></label>
            <small>계좌 인증 후 서버 가동 중 약 {{ bank.interval }}분마다 잔액과 입출금 내역을 조회합니다. 이체 권한은 요청하지 않습니다. 이미 올린 파일과 기간이 겹치지 않도록 선택하세요.</small>
            <button class="action" :disabled="busy || !branch || !account">{{ bank.configured ? "금융결제원에서 인증하기" : "내 설정 저장" }}</button>
          </form>
        </template>
      </div>
      <form
        v-if="panel === 'import'"
        @submit.prevent="upload"
        class="bank-form"
      >
        <p>
          은행에서 내려받은 XLSX 또는 CSV를 선택하세요. 첫 행에 거래일시,
          입금자명, 입금액, 출금액이 필요합니다. 잔액과 거래번호도 포함할 수
          있습니다.
        </p>
        <a href="/bank-template.csv" download>CSV 양식 내려받기 ↓</a>
        <label
          >지점<select v-model="branch" required :disabled="!!buildingId">
            <option disabled value="">지점 선택</option>
            <option v-for="b in properties" :key="b.id" :value="b.id">
              {{ b.name }}
            </option>
          </select></label
        >
        <label
          >계좌 별칭<input
            v-model.trim="account"
            required
            maxlength="48"
            placeholder="예) 성수점 운영 1234"
        /></label>
        <small
          >계좌번호 전체를 입력하지 마세요. 같은 계좌에는 같은 별칭을
          사용하세요.</small
        >
        <input
          type="file"
          required
          aria-label="거래내역 파일"
          accept=".csv,.xlsx"
          @change="readFile"
        />
        <template v-if="preview">
          <b
            >신규 {{ preview.count }}건 · 중복 제외
            {{ preview.duplicates }}건</b
          >
          <span
            >입금 {{ won(preview.incoming) }}원 · 출금
            {{ won(preview.outgoing) }}원</span
          >
          <small v-for="(row, i) in preview.sample" :key="i"
            >{{ row.at.slice(0, 10) }} · {{ row.name }} ·
            {{ won(row.amount) }}원</small
          >
        </template>
        <button class="action" :disabled="!file || preview?.count === 0">
          {{ preview ? "거래내역 저장" : "저장 전 확인" }}
        </button>
      </form>
      <div v-if="panel === 'due'" class="bank-form">
        <NuxtLink :to="operatorRoutes.receivables(slug)"
          >청구·수납으로 이동 ↗</NuxtLink
        >
        <p v-if="!unpaidBills.length">남은 미수금이 없습니다.</p>
        <div v-for="bill in unpaidBills" :key="bill.id" class="line">
          <strong>{{ bill.customer }} · {{ won(unpaid(bill)) }}원</strong
          ><span
            >{{ bill.buildingName }} {{ bill.room }} · {{ bill.title }}</span
          ><small :class="{ late: bill.dueDate < today }"
            >{{ bill.dueDate }} 납부 기한</small
          >
        </div>
      </div>
      <div v-if="panel === 'bank'" class="bank-form">
        <div v-for="row in accounts" :key="row.id" class="line">
          <b
            >{{ row.account }} ·
            {{
              row.balance === null ? "잔액 미확인" : won(row.balance) + "원"
            }}</b
          ><small>{{ timestamp(row.at) }}</small>
        </div>
        <p>
          입금자명과 남은 금액이 같은 청구가 한 건이면 자동 선택합니다. 이미
          수납한 입금은 확인만 하세요. 출금은 정산·지출에서 별도로 기록하세요.
        </p>
        <select
          v-model="bankFilter"
          aria-label="거래 선택"
          @change="chosen = undefined"
        >
          <option value="pending">미확인 입금</option>
          <option value="all">전체 거래</option>
        </select>
        <span v-if="message" role="status">{{ message }}</span>
        <p v-if="!displayed.length">해당 거래가 없습니다.</p>
        <div v-for="row in displayed" :key="row.id" class="line">
          <b>{{ row.name }} · {{ won(row.amount) }}원</b>
          <small
            >{{ row.at.slice(0, 16).replace("T", " ") }} · {{ row.account }} ·
            {{ row.buildingName }}</small
          >
          <span v-if="row.chargeId">수납 반영 완료</span>
          <template v-else-if="row.amount > 0">
            <button v-if="row.reviewed" @click="review(row)">확인 취소</button>
            <template v-else-if="chosen?.id === row.id">
              <select v-model="chargeId" aria-label="연결할 청구">
                <option value="">이 지점의 미수금에서 선택</option>
                <option
                  v-for="bill in eligible"
                  :key="bill.id"
                  :value="bill.id"
                >
                  {{ bill.customer }} · {{ bill.room }} · {{ bill.title }} ·
                  {{ won(unpaid(bill)) }}원 · {{ bill.dueDate }}
                </option>
              </select>
              <small v-if="target"
                >반영 후 미수금 {{ won(unpaid(target) - row.amount) }}원</small
              >
              <small v-else>입금액보다 미수금이 적은 청구는 제외됩니다.</small>
              <button :disabled="!target" class="action" @click="apply">
                선택한 청구에 수납 반영
              </button>
              <button @click="review(row)">수납 없이 확인만 하기</button>
            </template>
            <button v-else @click="choose(row)">
              {{
                matchingCharges(row, charges).length === 1
                  ? "일치하는 청구 확인"
                  : "입금 확인"
              }}
            </button>
          </template>
        </div>
      </div>
    </OperationsDialog>
  </section>
</template>
<style scoped>
.cash {
  display: grid;
  gap: 14px;
  min-width: 0;
  color: var(--op-ink);
}
.cash-head,
.cash h2,
.bank-strip,
.cash button {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
}
.cash h2 {
  margin: 0 auto 0 0;
  font-size: 18px;
}
.cash button,
.cash input,
.cash select {
  border: 1px solid var(--op-rule);
  background: var(--op-surface);
  color: inherit;
  border-radius: 7px;
  min-height: 38px;
  max-width: 100%;
  min-width: 0;
  padding: 8px 12px;
  font: inherit;
  font-size: 13px;
}
.cash button {
  cursor: pointer;
  justify-content: center;
  font-weight: 650;
}
.cash button:disabled {
  opacity: 0.45;
  cursor: default;
}
.cash .action {
  background: var(--op-primary);
  color: white;
}
.cash-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.cash article {
  display: grid;
  align-content: space-between;
  gap: 14px;
  padding: 21px;
  border: 1px solid var(--op-rule);
  border-radius: 12px;
  background: var(--op-surface);
  font-size: 14px;
}
.cash article strong {
  font-size: clamp(18px, 2vw, 30px);
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.04em;
  overflow-wrap: anywhere;
}
.cash .net {
  background: #113e36;
  color: white;
}
.cash small,
.cash a,
.cash .link {
  font-size: 13px;
  line-height: 1.5;
}
.cash .link,
.cash a {
  color: var(--op-primary);
  font-weight: 650;
  padding: 0;
  background: none;
  border: none;
  min-height: 0;
  justify-content: start;
}
.cash .late,
.cash .link {
  color: #aa412b;
}
.bank-strip {
  background: var(--op-surface);
  border-radius: 10px;
  border: 1px solid var(--op-rule);
  padding: 12px 18px;
  font-size: 14px;
}
.bank-strip span {
  font-size: 12px;
  color: var(--op-muted);
  margin-right: auto;
}
.bank-form,
.line,
.bank-form label {
  display: grid;
  min-width: 0;
  gap: 12px;
  font-size: 14px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.bank-form select,
.bank-form input {
  box-sizing: border-box;
  width: 100%;
}
.line {
  gap: 6px;
  border-top: 1px solid var(--op-rule);
  padding: 14px 0;
}
.link-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.bank-guide { display: grid; gap: 12px; background: var(--op-bg, #f3f7f6); padding: 16px; border-radius: 12px; }
.bank-guide p { margin: 0; }
@media (max-width: 1050px) {
  .cash-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 600px) {
  .cash article {
    padding: 13px;
    gap: 10px;
    font-size: 13px;
  }
  .cash-head .action,
  .bank-strip button {
    width: 100%;
  }
  .cash-grid {
    gap: 7px;
  }
  .cash small,
  .cash a,
  .cash .link {
    font-size: 12px;
  }
}
.trends {
  font-size: 13px;
  line-height: 1.65;
}
.trends summary {
  cursor: pointer;
}
.bars {
  display: grid;
  grid-template-columns: 80px 1fr;
  gap: 14px;
  margin-top: 14px;
  align-items: center;
}
.bar {
  height: 6px;
  background: var(--op-primary);
  border-radius: 3px;
}
.bar.out {
  background: #bd6944;
}
</style>
