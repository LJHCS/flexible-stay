import type { ReviewAdapter } from "./review-adapter";
import { listingReviewRequests } from "~/features/ops/listing-review/mocks/listing-reviews.mock";
import type {
  ListingReviewDecision,
  ListingReviewRequest,
} from "~/features/ops/listing-review/types";
import { managedWorkspaces } from "~/features/ops/workspace-management/mocks/workspaces.mock";
import type { ManagedWorkspace } from "~/features/ops/workspace-management/types";
import { supportUsers } from "~/features/ops/user-support/mocks/users.mock";
import type { SupportUser } from "~/features/ops/user-support/types";

export interface OpsAdapter extends ReviewAdapter {
  summary(): Promise<{workspaces: number; users: number; active: number; onboarding: number}>;
  listWorkspaces(): Promise<readonly ManagedWorkspace[]>;
  getWorkspace(workspaceId: string): Promise<ManagedWorkspace | null>;
  listUsers(): Promise<readonly SupportUser[]>;
  getUser(userId: string): Promise<SupportUser | null>;
}

export class MockOpsAdapter implements OpsAdapter {
  private reviews: ListingReviewRequest[] = listingReviewRequests.map((review) => ({
    ...review,
    checks: review.checks.map((check) => ({ ...check })),
  }));

  async listListingReviews(): Promise<readonly ListingReviewRequest[]> {
    return this.reviews;
  }

  async getListingReview(requestId: string): Promise<ListingReviewRequest | null> {
    return this.reviews.find((review) => review.id === requestId) ?? null;
  }

  async decideListingReview(
    requestId: string,
    decision: ListingReviewDecision,
  ): Promise<ListingReviewRequest> {
    const reviewIndex = this.reviews.findIndex((review) => review.id === requestId);
    const review = this.reviews[reviewIndex];
    if (!review) throw new Error("심사 요청을 찾을 수 없습니다.");

    const updated: ListingReviewRequest = {
      ...review,
      status: decision.status,
      reviewerNote: decision.note,
      updatedAt: new Date().toISOString(),
    };
    this.reviews.splice(reviewIndex, 1, updated);
    return updated;
  }

  async summary() {
    return {
      workspaces: managedWorkspaces.length,
      users: supportUsers.length,
      active: managedWorkspaces.filter((w) => w.status === "ACTIVE").length,
      onboarding: managedWorkspaces.filter((w) => w.status === "ONBOARDING").length,
    };
  }

  async listWorkspaces(): Promise<readonly ManagedWorkspace[]> {
    return managedWorkspaces;
  }

  async getWorkspace(workspaceId: string): Promise<ManagedWorkspace | null> {
    return managedWorkspaces.find((workspace) => workspace.id === workspaceId) ?? null;
  }

  async listUsers(): Promise<readonly SupportUser[]> {
    return supportUsers;
  }

  async getUser(userId: string): Promise<SupportUser | null> {
    return supportUsers.find((user) => user.id === userId) ?? null;
  }
}

export const mockOpsAdapter = new MockOpsAdapter();
