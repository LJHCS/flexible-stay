export type Stay = {
  id: string;
  buildingSlug: string;
  buildingName: string;
  district: string;
  roomTypeSlug: string;
  roomTypeName: string;
  tagline: string;
  capacity: number;
  area: number;
  bath: "전용 욕실" | "공용 욕실";
  station: string;
  price: number;
  totalPrice: number;
  availableFrom: string;
  availability: "available" | "low" | "closed";
  image: string;
  gallery: string[];
  features: string[];
};

export type Building = {
  slug: string;
  name: string;
  district: string;
  tagline: string;
  story: string;
  hero: string;
  images: string[];
  nearby: string[];
  amenities: string[];
};

export const stays: Stay[] = [
  {
    id: "room-standard-seongsu",
    buildingSlug: "seongsu",
    buildingName: "플렉시블 스테이 성수",
    district: "서울 성동구 성수동",
    roomTypeSlug: "standard-studio",
    roomTypeName: "스탠다드 스튜디오",
    tagline: "혼자 지내기 알맞은 전용 욕실형 객실",
    capacity: 1,
    area: 18.4,
    bath: "전용 욕실",
    station: "성수역 도보 8분",
    price: 1190000,
    totalPrice: 2861000,
    availableFrom: "8월 3일 입주 가능",
    availability: "available",
    image:
      "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1400&q=86",
    gallery: [
      "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1600&q=86",
      "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=84",
      "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1200&q=84",
      "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1200&q=84",
      "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=84",
    ],
    features: ["슈퍼싱글 침대", "책상과 의자", "전용 욕실", "소형 냉장고"],
  },
  {
    id: "room-private-yeonnam",
    buildingSlug: "yeonnam",
    buildingName: "플렉시블 스테이 연남",
    district: "서울 마포구 연남동",
    roomTypeSlug: "private-room",
    roomTypeName: "가든 프라이빗 룸",
    tagline: "작은 정원을 마주한 조용한 개인실",
    capacity: 1,
    area: 13.2,
    bath: "공용 욕실",
    station: "홍대입구역 도보 10분",
    price: 890000,
    totalPrice: 2290000,
    availableFrom: "남은 객실 1개",
    availability: "low",
    image:
      "https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=1400&q=86",
    gallery: [
      "https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=1600&q=86",
      "https://images.unsplash.com/photo-1600607688969-a5bfcd646154?auto=format&fit=crop&w=1200&q=84",
      "https://images.unsplash.com/photo-1600573472550-8090b5e0745e?auto=format&fit=crop&w=1200&q=84",
    ],
    features: ["개인 침실", "공용 키친", "가든 뷰", "넉넉한 수납"],
  },
  {
    id: "room-compact-sillim",
    buildingSlug: "sillim",
    buildingName: "플렉시블 스테이 신림",
    district: "서울 관악구 신림동",
    roomTypeSlug: "compact-studio",
    roomTypeName: "컴팩트 스튜디오",
    tagline: "필요한 기능을 알차게 담은 실속형 스튜디오",
    capacity: 1,
    area: 16.8,
    bath: "전용 욕실",
    station: "신림역 도보 7분",
    price: 760000,
    totalPrice: 1990000,
    availableFrom: "즉시 입주 가능",
    availability: "available",
    image:
      "https://images.unsplash.com/photo-1554995207-c18c203602cb?auto=format&fit=crop&w=1400&q=86",
    gallery: [
      "https://images.unsplash.com/photo-1554995207-c18c203602cb?auto=format&fit=crop&w=1600&q=86",
      "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=84",
      "https://images.unsplash.com/photo-1560448075-bb485b067938?auto=format&fit=crop&w=1200&q=84",
    ],
    features: ["전용 욕실", "빌트인 수납", "책상과 의자", "공용 라운지"],
  },
  {
    id: "room-corner-seongsu",
    buildingSlug: "seongsu",
    buildingName: "플렉시블 스테이 성수",
    district: "서울 성동구 성수동",
    roomTypeSlug: "corner-studio",
    roomTypeName: "코너 스튜디오",
    tagline: "두 면의 창으로 햇빛이 오래 머무는 객실",
    capacity: 2,
    area: 23.6,
    bath: "전용 욕실",
    station: "성수역 도보 8분",
    price: 1490000,
    totalPrice: 3520000,
    availableFrom: "선택한 날짜 예약 마감",
    availability: "closed",
    image:
      "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1400&q=86",
    gallery: [
      "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1600&q=86",
      "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1200&q=84",
      "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=84",
    ],
    features: ["2면 채광", "퀸 침대", "전용 욕실", "2인 식탁"],
  },
  {
    id: "room-loft-yeonnam",
    buildingSlug: "yeonnam",
    buildingName: "플렉시블 스테이 연남",
    district: "서울 마포구 연남동",
    roomTypeSlug: "loft-studio",
    roomTypeName: "로프트 스튜디오",
    tagline: "잠자리와 생활 공간을 나눈 높은 층고의 객실",
    capacity: 2,
    area: 25.1,
    bath: "전용 욕실",
    station: "홍대입구역 도보 10분",
    price: 1390000,
    totalPrice: 3310000,
    availableFrom: "8월 18일 입주 가능",
    availability: "available",
    image:
      "https://images.unsplash.com/photo-1615874694520-474822394e73?auto=format&fit=crop&w=1400&q=86",
    gallery: [
      "https://images.unsplash.com/photo-1615874694520-474822394e73?auto=format&fit=crop&w=1600&q=86",
      "https://images.unsplash.com/photo-1615874694482-36b0d0f6e6c6?auto=format&fit=crop&w=1200&q=84",
      "https://images.unsplash.com/photo-1615873968403-89e068629265?auto=format&fit=crop&w=1200&q=84",
    ],
    features: ["복층 구조", "퀸 침대", "전용 키친", "2인 입주"],
  },
  {
    id: "room-share-sillim",
    buildingSlug: "sillim",
    buildingName: "플렉시블 스테이 신림",
    district: "서울 관악구 신림동",
    roomTypeSlug: "share-suite",
    roomTypeName: "투룸 셰어 스위트",
    tagline: "두 개의 개인실과 거실을 함께 사용하는 구조",
    capacity: 2,
    area: 33.8,
    bath: "공용 욕실",
    station: "신림역 도보 7분",
    price: 690000,
    totalPrice: 1820000,
    availableFrom: "9월 1일 입주 가능",
    availability: "available",
    image:
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1400&q=86",
    gallery: [
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=86",
      "https://images.unsplash.com/photo-1600607688960-e095ff83135c?auto=format&fit=crop&w=1200&q=84",
      "https://images.unsplash.com/photo-1600566753051-f0b89df2dd90?auto=format&fit=crop&w=1200&q=84",
    ],
    features: ["개인 침실", "공용 거실", "공용 키친", "2인 구조"],
  },
];

export const buildings: Building[] = [
  {
    slug: "seongsu",
    name: "플렉시블 스테이 성수",
    district: "서울 성동구 성수동",
    tagline: "일과 휴식이 자연스럽게 이어지는 성수의 집",
    story:
      "성수역에서 걸어서 8분. 집중이 필요한 날에는 코워킹 라운지를, 이웃과 저녁을 나누고 싶은 날에는 공용 키친을 이용하세요. 각자의 생활은 지키고, 필요한 순간에는 연결될 수 있도록 구성했습니다.",
    hero:
      "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1800&q=88",
    images: [
      "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=84",
      "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1200&q=84",
      "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=84",
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=84",
    ],
    nearby: ["성수역 2호선 도보 8분", "서울숲 도보 15분", "연무장길 도보 4분"],
    amenities: [
      "24시간 출입",
      "코워킹 라운지",
      "공용 키친",
      "세탁실",
      "택배 보관",
      "주 1회 공용부 청소",
    ],
  },
  {
    slug: "yeonnam",
    name: "플렉시블 스테이 연남",
    district: "서울 마포구 연남동",
    tagline: "동네의 온도와 작은 정원을 함께 누리는 집",
    story:
      "골목의 카페와 경의선숲길이 가까운 연남 지점입니다. 작은 정원과 공용 다이닝에서 천천히 일상을 나눌 수 있습니다.",
    hero:
      "https://images.unsplash.com/photo-1600607688969-a5bfcd646154?auto=format&fit=crop&w=1800&q=88",
    images: [
      "https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=1200&q=84",
      "https://images.unsplash.com/photo-1600573472550-8090b5e0745e?auto=format&fit=crop&w=1200&q=84",
    ],
    nearby: ["홍대입구역 도보 10분", "경의선숲길 도보 3분", "연남시장 도보 6분"],
    amenities: ["공용 정원", "다이닝 키친", "세탁실", "택배 보관"],
  },
  {
    slug: "sillim",
    name: "플렉시블 스테이 신림",
    district: "서울 관악구 신림동",
    tagline: "가볍게 시작하는 서울 생활",
    story:
      "교통과 생활 인프라가 가까운 실속형 지점입니다. 꼭 필요한 서비스에 집중해 합리적인 가격으로 운영합니다.",
    hero:
      "https://images.unsplash.com/photo-1554995207-c18c203602cb?auto=format&fit=crop&w=1800&q=88",
    images: [
      "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=84",
      "https://images.unsplash.com/photo-1560448075-bb485b067938?auto=format&fit=crop&w=1200&q=84",
    ],
    nearby: ["신림역 도보 7분", "도림천 산책로 도보 5분", "편의점 도보 1분"],
    amenities: ["공용 라운지", "세탁실", "택배 보관", "월 2회 공용부 청소"],
  },
];

export const heroImage =
  "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1800&q=88";

export const formatWon = (value: number) =>
  new Intl.NumberFormat("ko-KR").format(value);

