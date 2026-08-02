import type {
  WorkspaceInvoice,
  WorkspaceSubscription,
} from "../types";

export const mockWorkspaceSubscription: WorkspaceSubscription = {
  planName: "Operator Growth",
  status: "TRIAL",
  monthlyPrice: 99000,
  includedRooms: 30,
  activeRooms: 12,
  renewsAt: "2026-08-31",
};

export const mockWorkspaceInvoices: WorkspaceInvoice[] = [
  {
    id: "invoice-2026-07",
    issuedAt: "2026-07-01",
    amount: 99000,
    status: "PAID",
  },
  {
    id: "invoice-2026-06",
    issuedAt: "2026-06-01",
    amount: 99000,
    status: "PAID",
  },
];

