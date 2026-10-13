export interface BrandConfig {
  appName: string;
  appFullName: string;
  tagline: string;
  logoUrl: string;
  faviconUrl: string;
  poweredBy: string;
  year: number;
}

export const BRAND_CONFIG: BrandConfig = {
  appName: '', // Dynamic - leave blank for logo-only template, or populate from backend
  appFullName: '', // Removed per request
  tagline: 'DEFINE • MEASURE • ELEVATE',
  logoUrl: '/images/logo.png', // Dynamic upload target - renders blank frosted glass template when empty
  faviconUrl: '/favicon.png',
  poweredBy: 'CSRLSC',
  year: 2026
};
