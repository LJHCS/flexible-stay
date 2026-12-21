import type { OperationCharge, OperationSettlement } from "../operations/types";

export interface BankEntry {
  id: string;
  connectionId?: string;
  buildingId: string;
  buildingName: string;
  account: string;
  name: string;
  at: string;
  amount: number;
  balance: number | null;
  chargeId?: string;
  reviewed?: boolean;
}

export interface BankLink {
  id: string;
  buildingId: string;
  alias: string;
  label: string;
  syncedAt: string | null;
  active: boolean;
  balance: number | null;
  problem: string | null;
}

export interface BankPreference {
  buildingId: string;
  alias: string;
  days: number;
}

export interface BankAccount {
  id: string;
  label: string;
  enabled: boolean;
  linked: boolean;
  previous: { buildingId: string; alias: string } | null;
}

export interface BankStatus {
  provider: "popbill" | "h6s";
  banks: Record<string, string>;
  partnerReady: boolean;
  preferences: BankPreference[];
  configured: boolean;
  sandbox: boolean;
  interval: number;
  connections: BankLink[];
}

export function bankBalances(rows: BankEntry[], links: BankLink[]) {
  // A balance inquiry includes accounts with no transactions. Never add
  // potentially overlapping spreadsheet balances to the connected balance.
  const connected = links.filter(link => link.active);
  if (connected.length) return connected.map(link => ({
    id: link.id, account: link.alias, balance: link.balance, at: link.syncedAt,
  }));
  return latestBalances(rows.filter(row => !row.connectionId));
}

export function paidTotal(charge: OperationCharge) {
  return charge.payments.reduce((sum, p) => sum + p.amount, 0);
}

export function rentDue(charge: OperationCharge) {
  return charge.kind === "deposit"
    ? 0
    : Math.max(0, charge.amount - (charge.deposit ?? 0));
}

export function unpaid(charge: OperationCharge) {
  return Math.max(0, charge.amount - paidTotal(charge));
}

const formatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export function dateKey(at: string) {
  return at ? formatter.format(new Date(at)) : "";
}

export function monthlyFlow(
  charges: OperationCharge[],
  settlements: OperationSettlement[],
  month: string,
) {
  let received = 0,
    deposit = 0,
    outgoing = 0;
  for (const charge of charges) {
    let remaining = rentDue(charge);
    for (const payment of [...charge.payments].sort((a, b) =>
      dateKey(a.at).localeCompare(dateKey(b.at)),
    )) {
      const rent = Math.max(0, Math.min(payment.amount, remaining));
      remaining -= rent;
      if (payment.at && dateKey(payment.at).startsWith(month)) {
        received += rent;
        deposit += payment.amount - rent;
      }
    }
  }
  for (const item of settlements) {
    if (
      item.status === "paid" &&
      item.paidAt &&
      dateKey(item.paidAt).startsWith(month)
    )
      outgoing += item.amount;
  }
  return { received, deposit, outgoing, net: received + deposit - outgoing };
}

export function monthlyReport(
  charges: OperationCharge[],
  settlements: OperationSettlement[],
  asOf: string,
) {
  const end = new Date(asOf + "T00:00:00Z");
  const bills = charges.map((charge) => ({
    ...charge,
    payments: charge.payments.filter((payment) => dateKey(payment.at) <= asOf),
  }));
  const paid = settlements.filter((item) => item.paidAt && dateKey(item.paidAt) <= asOf);
  return Array.from({ length: 6 }, (_, i) => {
    const month = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - i, 1))
      .toISOString().slice(0, 7);
    const flow = monthlyFlow(bills, paid, month);
    return { month, ...flow, profit: flow.received - flow.outgoing };
  });
}

export function matchingCharges(row: BankEntry, charges: OperationCharge[]) {
  const normalize = (s: string) => s.replace(/\s/g, "").toLowerCase();
  if (row.amount <= 0 || row.chargeId || row.reviewed) return [];
  return charges.filter(
    (c) =>
      c.buildingId === row.buildingId &&
      unpaid(c) === row.amount &&
      normalize(c.customer) === normalize(row.name),
  );
}

export function latestBalances(rows: BankEntry[]) {
  const accounts = new Map<string, BankEntry>();
  for (const entry of rows) {
    const key = entry.account.toLowerCase();
    const existing = accounts.get(key);
    if (!existing || entry.at > existing.at) accounts.set(key, entry);
    else if (entry.at === existing.at && existing.balance !== entry.balance)
      accounts.set(key, { ...existing, balance: null });
  }
  return [...accounts.values()];
}
