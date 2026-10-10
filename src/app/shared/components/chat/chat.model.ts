export type ChatMessageType = 'text' | 'image' | 'video' | 'audio' | 'file' | 'system';

export type ChatMessageStatus = 'sending' | 'sent' | 'delivered' | 'read' | 'error';

export interface ChatUser {
  id: string | number;
  name: string;
  avatar?: string;
  role?: string;
  status?: 'online' | 'offline' | 'away';
  initials?: string;
}

export interface ChatMessage {
  id: string;
  senderId: string | number;
  senderName?: string;
  senderAvatar?: string;
  senderRole?: string;
  isOutgoing?: boolean;
  type: ChatMessageType;
  content?: string;
  file?: File;
  blob?: Blob;
  mediaUrl?: string;
  fileName?: string;
  fileSize?: number;
  fileType?: string;
  duration?: number; // duration in seconds for voice notes or video
  timestamp: Date | string | number;
  status?: ChatMessageStatus;
  replyTo?: {
    id: string;
    senderName?: string;
    content?: string;
    type: ChatMessageType;
  };
  metadata?: Record<string, any>;
}

export interface ChatSendEvent {
  type: ChatMessageType;
  content?: string;
  file?: File;
  blob?: Blob;
  mediaUrl?: string;
  duration?: number;
  fileName?: string;
  fileSize?: number;
}

export interface ChatConfig {
  title?: string;
  subtitle?: string;
  placeholder?: string;
  allowPhotos?: boolean;
  allowVideos?: boolean;
  allowVoiceNotes?: boolean;
  allowFiles?: boolean;
  allowDelete?: boolean;
  floating?: boolean;
  position?: 'bottom-right' | 'bottom-left';
  width?: string;
  height?: string;
}
