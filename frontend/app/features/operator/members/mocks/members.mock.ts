import type { WorkspaceMember } from "../types";

export const mockWorkspaceMembers: WorkspaceMember[] = [
  {
    id: "member-owner",
    name: "김민준",
    email: "owner@flexiblestay.co.kr",
    role: "OWNER",
    status: "ACTIVE",
    lastActiveAt: "2026-08-02T08:40:00+09:00",
  },
  {
    id: "member-manager",
    name: "이지원",
    email: "manager@flexiblestay.co.kr",
    role: "MANAGER",
    status: "ACTIVE",
    lastActiveAt: "2026-08-02T07:15:00+09:00",
  },
  {
    id: "member-staff",
    name: "박서준",
    email: "staff@flexiblestay.co.kr",
    role: "STAFF",
    status: "INVITED",
    lastActiveAt: null,
  },
];

