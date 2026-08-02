import type { ConsumerBooking, ConsumerProfile } from "../types";

export const consumerBookingsMock: ConsumerBooking[] = [
  {
    id: "booking-fs-260801",
    publicToken: "FS-2026-0801-DEMO",
    propertyName: "플렉시블 스테이 성수",
    roomTypeName: "스탠다드 스튜디오",
    district: "서울 성동구 성수동",
    checkIn: "2026-08-03",
    checkOut: "2026-10-03",
    guests: 1,
    totalPrice: 2861000,
    status: "confirmed",
    image: "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1200&q=82",
  },
  {
    id: "booking-fs-260412",
    publicToken: "FS-2026-0412-DEMO",
    propertyName: "플렉시블 스테이 연남",
    roomTypeName: "가든 프라이빗 룸",
    district: "서울 마포구 연남동",
    checkIn: "2026-04-12",
    checkOut: "2026-05-12",
    guests: 1,
    totalPrice: 2290000,
    status: "completed",
    image: "https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=1200&q=82",
  },
];

export const consumerProfileMock: ConsumerProfile = {
  name: "김게스트",
  email: "guest@flexiblestay.co.kr",
  phone: "010-1234-5678",
  marketingConsent: false,
};
