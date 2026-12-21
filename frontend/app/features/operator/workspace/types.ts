import type { WorkspaceKind, WorkspaceStatus } from "~/types/workspace";

export interface OperatorWorkspaceProfile {
  name: string;
  slug: string;
  kind: WorkspaceKind;
  status: WorkspaceStatus;
  businessNumber: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
}

export interface WorkspaceNotificationPreference {
  id: "reservation" | "move" | "listing" | "billing";
  label: string;
  description: string;
  email: boolean;
  sms: boolean;
}

export interface WorkspaceSummary {
  id: string;
  slug: string;
  name: string;
  kind: WorkspaceKind;
  buildingCount: number;
  roomCount: number;
}

export interface OperatingPolicy {
  checkInTime: string;
  checkOutTime: string;
  exceptionRefresh: boolean;
  cleaningTaskAutomation: boolean;
  paymentReminder: boolean;
}

export const defaultPolicy: OperatingPolicy = {
  checkInTime: "15:00",
  checkOutTime: "11:00",
  exceptionRefresh: true,
  cleaningTaskAutomation: false,
  paymentReminder: true,
};

