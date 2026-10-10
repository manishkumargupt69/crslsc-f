export type FcmToastSeverity = 'success' | 'info' | 'warn' | 'error';

export interface FcmFirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
}

export interface FcmConfig {
  enabled: boolean;
  firebaseConfig: FcmFirebaseConfig;
  vapidKey: string;
  requestPermissionOnLogin?: boolean;
}

export interface FcmNotificationDataPayload {
  severity?: FcmToastSeverity;
  image?: string;
  url?: string;
}

export interface FcmForegroundDataPayload extends FcmNotificationDataPayload {
  title?: string;
  body?: string;
  [key: string]: string | undefined;
}

export interface FcmForegroundPayload {
  notification?: {
    title?: string;
    body?: string;
    image?: string;
  };
  data?: FcmForegroundDataPayload;
}
