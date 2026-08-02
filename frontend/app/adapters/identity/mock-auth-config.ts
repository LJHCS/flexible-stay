export const MOCK_IDENTITY_DEMO_ACCOUNTS = {
  consumer: {
    email: "guest@flexiblestay.co.kr",
    password: "demo1234",
  },
  operator: {
    email: "manager@flexiblestay.co.kr",
    password: "demo1234",
  },
  ops: {
    email: "ops@flexiblestay.co.kr",
    password: "demo1234",
  },
} as const;

/** 기존 운영자 로그인 화면을 위한 임시 호환 export입니다. */
export const MOCK_AUTH_DEMO_ACCOUNT = MOCK_IDENTITY_DEMO_ACCOUNTS.operator;
