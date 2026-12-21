export type SupportUserStatus = "ACTIVE" | "INVITED" | "BLOCKED";

export type SupportUser = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  status: SupportUserStatus;
  portalAccess: Array<"CONSUMER" | "OPERATOR">;
  workspaceCount: number;
  openTicketCount?: number;
  createdAt: string;
  lastSeenAt: string | null;
};
