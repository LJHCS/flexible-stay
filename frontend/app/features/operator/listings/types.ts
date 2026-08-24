export type ListingReviewStatus =
  | "DRAFT"
  | "READY"
  | "IN_REVIEW"
  | "APPROVED"
  | "CHANGES_REQUESTED";

export interface OperatorListing {
  id: string;
  reviewId?: string;
  organizationId?: string;
  buildingId?: string;
  roomTypeId?: string;
  buildingName: string;
  roomTypeName: string;
  completeness: number;
  status: ListingReviewStatus;
  updatedAt: string;
  reviewNote?: string;
  checks?: ListingSubmissionChecklistItem[];
}

export interface ListingSubmissionChecklistItem {
  id: string;
  label: string;
  description: string;
  completed: boolean;
}

