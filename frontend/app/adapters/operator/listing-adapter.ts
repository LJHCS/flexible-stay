import type {
  ListingSubmissionChecklistItem,
  OperatorListing,
} from "~/features/operator/listings/types";

export type SubmitListingReviewInput = {
  roomTypeId: string;
};

export interface OperatorListingAdapter {
  listListings(workspaceSlug: string): Promise<readonly OperatorListing[]>;
  submitReview(
    workspaceSlug: string,
    input: SubmitListingReviewInput,
  ): Promise<OperatorListing>;
}

export const cloneListing = (listing: OperatorListing): OperatorListing => ({
  ...listing,
  checks: listing.checks?.map((check) => ({ ...check })),
});

export const defaultListingChecks: ListingSubmissionChecklistItem[] = [
  {
    id: "basics",
    label: "기본 정보",
    description: "숙소명, 주소, 객실 유형을 확인했습니다.",
    completed: false,
  },
  {
    id: "pricing",
    label: "가격과 정책",
    description: "월 이용료, 보증금, 취소 정책을 입력했습니다.",
    completed: false,
  },
  {
    id: "rooms",
    label: "판매 가능 객실",
    description: "공개 가능한 실제 객실이 연결되어 있습니다.",
    completed: false,
  },
  {
    id: "content",
    label: "공개 콘텐츠",
    description: "사진, 시설, 소개 등 고객에게 보일 정보를 입력했습니다.",
    completed: false,
  },
];
