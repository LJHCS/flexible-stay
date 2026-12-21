export type TaskOrigin = "customer" | "turnover" | "internal";
export type WorkStatus = "open" | "progress" | "waiting" | "done";
export type ConversationKind = "customer" | "vendor" | "inquiry";

export interface OperationTask {
  id: string;
  buildingId: string;
  buildingName: string;
  title: string;
  description: string;
  origin: TaskOrigin;
  category: string;
  room: string;
  assignee: string;
  dueDate: string;
  priority: "normal" | "urgent";
  status: WorkStatus;
  conversationId?: string;
  notes: { text: string; at: string }[];
}

export interface OperationConversation {
  id: string;
  buildingId: string;
  buildingName: string;
  kind: ConversationKind;
  name: string;
  initials: string;
  subject: string;
  context: string;
  room: string;
  unread: boolean;
  needsReply: boolean;
  assignee: string;
  taskId?: string;
  reservationId?: string;
  messages: {
    id: string;
    text: string;
    direction: "in" | "out" | "note";
    at: string;
  }[];
}

export interface OperationCharge {
  deposit?: number;
  reservationId?: string;
  id: string;
  buildingId: string;
  buildingName: string;
  customer: string;
  room: string;
  title: string;
  kind: "rent" | "deposit";
  amount: number;
  dueDate: string;
  payments: { amount: number; at: string; note: string }[];
}

export interface OperationSettlement {
  paidAt?: string;
  id: string;
  buildingId: string;
  buildingName: string;
  title: string;
  counterparty: string;
  kind: "settlement" | "expense";
  category: string;
  amount: number;
  dueDate: string;
  status: "review" | "approved" | "paid";
  note: string;
}

export interface OperationsPreview {
  sampleLoaded: boolean;
  tasks: OperationTask[];
  conversations: OperationConversation[];
  charges: OperationCharge[];
  settlements: OperationSettlement[];
}

export const workStatusLabels: Record<WorkStatus, string> = {
  open: "접수",
  progress: "진행 중",
  waiting: "대기",
  done: "완료",
};
export const taskOriginLabels: Record<TaskOrigin, string> = {
  customer: "고객 요청",
  turnover: "입퇴실 연계",
  internal: "내부 작업",
};

export function chargePaid(charge: OperationCharge) {
  return charge.payments.reduce((sum, payment) => sum + payment.amount, 0);
}
export function chargeBalance(charge: OperationCharge) {
  return Math.max(0, charge.amount - chargePaid(charge));
}
export function chargeStatus(charge: OperationCharge, today: string) {
  if (chargeBalance(charge) === 0) return "paid";
  if (charge.dueDate < today) return "overdue";
  return chargePaid(charge) > 0 ? "partial" : "pending";
}
export function recordPreviewPayment(
  charge: OperationCharge,
  amount: number,
  note: string,
  at: string,
) {
  if (!Number.isSafeInteger(amount) || amount <= 0)
    throw new Error("수납액은 1원 이상의 정수로 입력해 주세요.");
  if (amount > chargeBalance(charge))
    throw new Error("수납액이 남은 청구 금액보다 큽니다.");
  charge.payments.push({ amount, note: note.trim(), at });
}

export function taskOriginForException(type: string): TaskOrigin {
  if (
    [
      "CLEANING_DELAYED",
      "HOLD_EXPIRING_SOON",
      "RESERVATION_APPROVAL_PENDING",
      "SCHEDULE_CONFLICT",
    ].includes(type)
  )
    return "turnover";
  return "internal";
}

export function dateInSeoul(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}
export function won(value: number) {
  return new Intl.NumberFormat("ko-KR").format(value);
}
