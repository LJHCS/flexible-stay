import {
  cloneListing,
  defaultListingChecks,
  type OperatorListingAdapter,
  type SubmitListingReviewInput,
} from "./listing-adapter";
import { mockOperatorListings } from "~/features/operator/listings/mocks/listings.mock";
import type { OperatorListing } from "~/features/operator/listings/types";

class MockListingAdapter implements OperatorListingAdapter {
  private listings: OperatorListing[] = mockOperatorListings.map((listing) => ({
    ...listing,
    buildingId: listing.buildingId ?? "building-jinsung",
    roomTypeId: listing.roomTypeId ?? listing.id,
    checks:
      listing.checks ??
      defaultListingChecks.map((check) => ({
        ...check,
        completed: listing.completeness >= 100 ? true : check.id !== "content",
      })),
  }));

  async listListings(): Promise<readonly OperatorListing[]> {
    return this.listings.map(cloneListing);
  }

  async submitReview(
    _workspaceSlug: string,
    input: SubmitListingReviewInput,
  ): Promise<OperatorListing> {
    const index = this.listings.findIndex(
      (listing) => listing.roomTypeId === input.roomTypeId || listing.id === input.roomTypeId,
    );
    const listing = this.listings[index];
    if (!listing) throw new Error("검수 요청 대상을 찾을 수 없습니다.");
    if (listing.checks?.some((check) => !check.completed)) {
      throw new Error("공개 필수 정보를 먼저 완성해 주세요.");
    }
    const updated: OperatorListing = {
      ...listing,
      status: "IN_REVIEW",
      updatedAt: new Date().toISOString().slice(0, 10),
      reviewNote: undefined,
    };
    this.listings.splice(index, 1, updated);
    return cloneListing(updated);
  }
}

export const mockListingAdapter = new MockListingAdapter();
