import { Injectable, inject } from '@angular/core';
import { IndexedDbStoreService, CHAT_CONVERSATIONS_STORE } from '@/core/i18n/indexeddb-store.service';

/** Raw serialised shape stored in IndexedDB (dates as ISO strings). */
export interface ConversationRecord {
  id: string;
  chatId?: string | null;
  title: string;
  messages: MessageRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface MessageRecord {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  isStarred?: boolean;
  hasError?: boolean;
}

@Injectable({ providedIn: 'root' })
export class ChatIdbService {
  private readonly db = inject(IndexedDbStoreService);

  /** Returns all conversations sorted by most-recently-updated first. */
  async getAll(): Promise<ConversationRecord[]> {
    try {
      const records = await this.db.getAllRecords<ConversationRecord>(CHAT_CONVERSATIONS_STORE);
      return records.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    } catch {
      return [];
    }
  }

  async save(record: ConversationRecord): Promise<void> {
    try {
      await this.db.saveRecord<ConversationRecord & Record<string, unknown>>(CHAT_CONVERSATIONS_STORE, record as ConversationRecord & Record<string, unknown>);
    } catch {
      // Silently ignore write failures
    }
  }

  async delete(id: string): Promise<void> {
    try {
      await this.db.deleteRecord(CHAT_CONVERSATIONS_STORE, id);
    } catch {
      // Silently ignore delete failures
    }
  }

  /** Clears all conversation records (called on logout). */
  async clearAll(): Promise<void> {
    try {
      await this.db.clearStore(CHAT_CONVERSATIONS_STORE);
    } catch {
      // Silently ignore clear failures
    }
  }
}
