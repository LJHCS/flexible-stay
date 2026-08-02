export type ListingReviewStatus =
  | "PENDING"
  | "IN_REVIEW"
  | "APPROVED"
  | "CHANGES_REQUESTED";

export type ListingRiskLevel = "LOW" | "MEDIUM" | "HIGH";

export type ListingReviewCheck = {
  id: string;
  label: string;
  passed: boolean;
};

export type ListingReviewRequest = {
  id: string;
  workspaceId: string;
  workspaceName: string;
  listingName: string;
  address: string;
  submittedBy: string;
  submittedAt: string;
  updatedAt: string;
  status: ListingReviewStatus;
  riskLevel: ListingRiskLevel;
  reviewerNote?: string;
  checks: ListingReviewCheck[];
};

export type ListingReviewDecision = {
  status: "APPROVED" | "CHANGES_REQUESTED";
  note: string;
};
