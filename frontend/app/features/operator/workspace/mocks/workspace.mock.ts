import type {
  OperatorWorkspaceProfile,
  WorkspaceNotificationPreference,
  WorkspaceSummary,
} from "../types";

export const mockWorkspaceProfile: OperatorWorkspaceProfile = {
  name: "진성 스테이",
  slug: "jinsung-stay",
  kind: "BUSINESS",
  status: "ACTIVE",
  businessNumber: "123-45-67890",
  contactName: "김민준",
  contactPhone: "010-1234-5678",
  contactEmail: "operator@flexiblestay.co.kr",
};

export const mockNotificationPreferences: WorkspaceNotificationPreference[] = [
  {
    id: "reservation",
    label: "새 예약과 예약 변경",
    description: "예약 생성, 취소, 일정 변경을 알려드립니다.",
    email: true,
    sms: true,
  },
  {
    id: "move",
    label: "입주·퇴실 일정",
    description: "오늘과 내일 처리할 입주·퇴실 업무를 알려드립니다.",
    email: true,
    sms: false,
  },
  {
    id: "listing",
    label: "숙소 등록 검수",
    description: "검수 시작, 보완 요청, 승인 결과를 알려드립니다.",
    email: true,
    sms: false,
  },
  {
    id: "billing",
    label: "결제와 청구",
    description: "요금제 결제와 청구서 발행 내역을 알려드립니다.",
    email: true,
    sms: false,
  },
];

export const mockWorkspaceSummaries: WorkspaceSummary[] = [
  {
    id: "workspace-jinsung",
    slug: "jinsung-stay",
    name: "진성 스테이",
    kind: "BUSINESS",
    buildingCount: 3,
    roomCount: 12,
  },
];

