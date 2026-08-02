import type {
  ListingSubmissionChecklistItem,
  OperatorListing,
} from "../types";

export const mockOperatorListings: OperatorListing[] = [
  {
    id: "listing-standard-401",
    buildingName: "진성빌딩",
    roomTypeName: "스탠다드 401",
    completeness: 100,
    status: "APPROVED",
    updatedAt: "2026-07-28",
  },
  {
    id: "listing-corner-404",
    buildingName: "진성빌딩",
    roomTypeName: "코너 404",
    completeness: 92,
    status: "IN_REVIEW",
    updatedAt: "2026-08-01",
  },
  {
    id: "listing-garden-301",
    buildingName: "진성빌딩",
    roomTypeName: "가든 301",
    completeness: 68,
    status: "CHANGES_REQUESTED",
    updatedAt: "2026-07-31",
    reviewNote: "욕실 사진과 이용 안내를 보완해 주세요.",
  },
];

export const mockListingChecklist: ListingSubmissionChecklistItem[] = [
  {
    id: "basics",
    label: "기본 정보",
    description: "숙소명, 주소, 객실 유형을 확인했습니다.",
    completed: true,
  },
  {
    id: "pricing",
    label: "가격과 정책",
    description: "월 이용료, 보증금, 취소 정책을 입력했습니다.",
    completed: true,
  },
  {
    id: "photos",
    label: "사진",
    description: "대표 사진을 포함해 최소 5장을 등록해야 합니다.",
    completed: false,
  },
  {
    id: "contact",
    label: "운영 연락처",
    description: "검수 과정에서 연락할 담당자 정보를 확인했습니다.",
    completed: true,
  },
];

