import type {
  ListingReviewDecision,
  ListingReviewRequest,
} from "~/features/ops/listing-review/types";

export interface ReviewAdapter {
  listListingReviews(): Promise<readonly ListingReviewRequest[]>;
  getListingReview(requestId: string): Promise<ListingReviewRequest | null>;
  decideListingReview(
    requestId: string,
    decision: ListingReviewDecision,
  ): Promise<ListingReviewRequest>;
}
