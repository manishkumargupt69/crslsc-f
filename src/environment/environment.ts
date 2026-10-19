const secretKey = 'b5c721820ba59d6aca1f67b708b61452';

export const environment = {
  production: false,
  useDummyTrackingData: false,
  baseUrls: {
    // api: "http://34.100.253.156/csrlsc-api/",
    api: 'http://192.168.1.52:5014/',
    ai: 'http://34.100.253.156:8000/',
  },
  secretKey,
} as const;

export type BaseUrlKey = keyof typeof environment.baseUrls;
