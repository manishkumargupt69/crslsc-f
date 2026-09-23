export const environment = {
  production: false,
  baseUrls: {
    api: '/api/',
  },
} as const;

export type BaseUrlKey = keyof typeof environment.baseUrls;
