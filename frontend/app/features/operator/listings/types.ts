export type ListingReviewStatus =
  | "DRAFT"
  | "READY"
  | "IN_REVIEW"
  | "APPROVED"
  | "CHANGES_REQUESTED";

export interface OperatorListing {
  id: string;
  buildingName: string;
  roomTypeName: string;
  completeness: number;
  status: ListingReviewStatus;
  updatedAt: string;
  reviewNote?: string;
}

export interface ListingSubmissionChecklistItem {
  id: string;
  label: string;
  description: string;
  completed: boolean;
}

