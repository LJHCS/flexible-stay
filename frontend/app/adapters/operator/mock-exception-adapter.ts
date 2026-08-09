import type {
  OperatorExceptionAdapter,
  OperatorExceptionTask,
} from "./exception-adapter";

function isoFromNow(hours: number) {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

const initialTasks: OperatorExceptionTask[] = [
  {
    id: "exception-hold-expiring",
    organizationId: "workspace-jinsung",
    buildingId: "building-jinsung",
    reservationId: "reservation-requested",
    targetType: "room_schedule_block",
    targetId: "hold-requested",
    exceptionType: "HOLD_EXPIRING_SOON",
    severity: "P0",
    status: "OPEN",
    title: "HOLD 만료 임박",
    description: "예약 요청으로 잡아둔 객실 HOLD가 30분 이내 만료됩니다.",
    slaDueAt: isoFromNow(0.4),
    automatedActions: [{ action: "hold_created" }],
    actionPayload: { reservation_id: "reservation-requested" },
    resolvedAt: null,
    resolvedBy: null,
    resolutionNote: null,
    createdAt: isoFromNow(-1),
    updatedAt: isoFromNow(-1),
  },
  {
    id: "exception-payment-overdue",
    organizationId: "workspace-jinsung",
    buildingId: "building-jinsung",
    reservationId: "reservation-confirmed",
    targetType: "reservation_charge",
    targetId: "charge-confirmed",
    exceptionType: "PAYMENT_OVERDUE",
    severity: "P1",
    status: "OPEN",
    title: "미납 발생",
    description: "예약 요청 총액 청구가 납기 초과 상태입니다.",
    slaDueAt: isoFromNow(-3),
    automatedActions: [{ action: "payment_status_detected", status: "PENDING" }],
    actionPayload: {
      charge_id: "charge-confirmed",
      reservation_id: "reservation-confirmed",
    },
    resolvedAt: null,
    resolvedBy: null,
    resolutionNote: null,
    createdAt: isoFromNow(-12),
    updatedAt: isoFromNow(-3),
  },
  {
    id: "exception-cleaning-delayed",
    organizationId: "workspace-jinsung",
    buildingId: "building-jinsung",
    reservationId: "reservation-confirmed",
    targetType: "cleaning_task",
    targetId: "cleaning-402",
    exceptionType: "CLEANING_DELAYED",
    severity: "P0",
    status: "OPEN",
    title: "청소 지연",
    description: "체크인 전 청소 완료 시간이 지났습니다.",
    slaDueAt: isoFromNow(-1),
    automatedActions: [{ action: "cleaning_task_created" }],
    actionPayload: { cleaning_task_id: "cleaning-402", room_id: "room-402" },
    resolvedAt: null,
    resolvedBy: null,
    resolutionNote: null,
    createdAt: isoFromNow(-5),
    updatedAt: isoFromNow(-1),
  },
  {
    id: "exception-maintenance-delayed",
    organizationId: "workspace-jinsung",
    buildingId: "building-jinsung",
    reservationId: null,
    targetType: "maintenance_task",
    targetId: "maintenance-304",
    exceptionType: "MAINTENANCE_DELAYED",
    severity: "P1",
    status: "OPEN",
    title: "시설 작업 지연",
    description: "304호 도어락 점검",
    slaDueAt: isoFromNow(5),
    automatedActions: [{ action: "maintenance_task_created" }],
    actionPayload: { maintenance_task_id: "maintenance-304", room_id: "room-304" },
    resolvedAt: null,
    resolvedBy: null,
    resolutionNote: null,
    createdAt: isoFromNow(-2),
    updatedAt: isoFromNow(-2),
  },
];

function cloneTask(task: OperatorExceptionTask): OperatorExceptionTask {
  return {
    ...task,
    automatedActions: task.automatedActions.map((action) => ({ ...action })),
    actionPayload: { ...task.actionPayload },
  };
}

export class MockExceptionAdapter implements OperatorExceptionAdapter {
  private tasks = initialTasks.map(cloneTask);

  async listOpen() {
    return this.tasks
      .filter((task) => task.status === "OPEN")
      .map(cloneTask);
  }

  async refresh() {
    return 0;
  }

  async resolve(
    _workspaceSlug: string,
    exceptionId: string,
    resolutionNote?: string,
  ) {
    const task = this.tasks.find((candidate) => candidate.id === exceptionId);
    if (!task) throw new Error("운영 예외를 찾을 수 없습니다.");
    if (task.status === "OPEN") {
      task.status = "RESOLVED";
      task.resolvedAt = new Date().toISOString();
      task.resolutionNote = resolutionNote?.trim() || null;
      task.updatedAt = task.resolvedAt;
    }
    return cloneTask(task);
  }
}

export const mockExceptionAdapter = new MockExceptionAdapter();
