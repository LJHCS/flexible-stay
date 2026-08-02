export type SubscriptionStatus = "TRIAL" | "ACTIVE" | "PAST_DUE";
export type InvoiceStatus = "PAID" | "OPEN" | "VOID";

export interface WorkspaceSubscription {
  planName: string;
  status: SubscriptionStatus;
  monthlyPrice: number;
  includedRooms: number;
  activeRooms: number;
  renewsAt: string;
}

export interface WorkspaceInvoice {
  id: string;
  issuedAt: string;
  amount: number;
  status: InvoiceStatus;
}

