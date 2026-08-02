const segment = (value: string) => encodeURIComponent(value);

export const opsRoutes = {
  base: "/ops",
  login: "/ops/login",
  dashboard: "/ops/dashboard",
  workspaces: "/ops/workspaces",
  workspace: (workspaceId: string): string =>
    `/ops/workspaces/${segment(workspaceId)}`,
  users: "/ops/users",
  user: (userId: string): string => `/ops/users/${segment(userId)}`,
  listingReviews: "/ops/listing-reviews",
  listingReview: (requestId: string): string =>
    `/ops/listing-reviews/${segment(requestId)}`,
} as const;
