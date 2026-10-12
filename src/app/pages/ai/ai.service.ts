import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpResponse } from '@angular/common/http';
import { environment } from 'src/environment/environment';
import { Observable } from 'rxjs';
import { API_MODULE_ENDPOINTS, CLIENT_API_ASSIGNMENT_ENDPOINTS, CALL_LOG_AGENT_ENDPOINTS, UTILITIES_ENDPOINTS, CLIENT_API_CONFIG_ENDPOINTS, CLIENT_ENDPOINTS, API_LOG_EXECUTION_ENDPOINTS, CLIENT_API_SCHEDULE_ENDPOINTS, CHATBOT_ADMIN_ENDPOINTS, AI_DOCUMENT_TYPE, AI_SUB_DOCUMENT_TYPE } from '@/apiEndPoint';
import { INTERCEPTOR_HEADERS } from 'src/auth-interceptor';
import { ApiClientService } from '@/core/api/api-client.service';

export interface ChatStreamEvent {
  type?: 'thinking' | 'chunk' | 'final_result' | 'done';
  message?: string;
  chunk?: string;
  finalResult?: string;
  chatId?: string | null;
  answer?: string;
  data?: any;
}

@Injectable({
  providedIn: 'root'
})
export class AiService {
  constructor(private http: HttpClient, private apiClient: ApiClientService) { }

  // AI Document Type methods
  getAiDocumentTypes(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${AI_DOCUMENT_TYPE['GET_ALL']}`, payload);
  }

  getAiDocumentTypeDetails(id: string): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${AI_DOCUMENT_TYPE['GET_DETAIL']}/${id}`, {});
  }

  addAiDocumentType(data: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${AI_DOCUMENT_TYPE['ADD']}`, data);
  }

  updateAiDocumentType(id: string, data: any): Observable<any> {
    return this.http.put(`${environment.baseUrls.api}${AI_DOCUMENT_TYPE['UPDATE']}/${id}`, data);
  }

  deleteAiDocumentType(ids: string[]): Observable<any> {
    return this.http.request('delete', `${environment.baseUrls.api}${AI_DOCUMENT_TYPE['DELETE']}`, {
      body: { ids }
    });
  }

  // AI Sub Document Type methods
  getAiSubDocumentTypes(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${AI_SUB_DOCUMENT_TYPE['GET_ALL']}`, payload);
  }

  getAiSubDocumentTypeDetails(id: string): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${AI_SUB_DOCUMENT_TYPE['GET_DETAIL']}/${id}`, {});
  }

  addAiSubDocumentType(data: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${AI_SUB_DOCUMENT_TYPE['ADD']}`, data);
  }

  updateAiSubDocumentType(id: string, data: any): Observable<any> {
    return this.http.put(`${environment.baseUrls.api}${AI_SUB_DOCUMENT_TYPE['UPDATE']}/${id}`, data);
  }

  deleteAiSubDocumentType(id: string): Observable<any> {
    return this.http.delete(`${environment.baseUrls.api}${AI_SUB_DOCUMENT_TYPE['DELETE']}/${id}`);
  }

  getVoiceLogs(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${UTILITIES_ENDPOINTS['SEARCH_VOICE_CALL_LOGS']}`, payload);
  }

  updateVoiceCallLogFeedback(id: string, payload: { feedback: string }): Observable<any> {
    return this.apiClient.put(`${UTILITIES_ENDPOINTS['UPDATE_VOICE_CALL_LOGS']}/${id}`, payload);
  }

  getApi(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${API_MODULE_ENDPOINTS['GET_ALL']}`, payload);
  }

  deleteApi(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>('delete', `${environment.baseUrls.api}${API_MODULE_ENDPOINTS['DELETE']}`, {
      body: { ids }
    });
  }

  getClients(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${CLIENT_ENDPOINTS['GET_ALL']}`, payload);
  }

  addClientApiAssignment(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${CLIENT_API_ASSIGNMENT_ENDPOINTS['ADD']}`, data
    );
  }

  getClientApiAssignment(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${CLIENT_API_ASSIGNMENT_ENDPOINTS['GET_ALL']}`, data
    );
  }

  updateClientApiAssignment(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.put<{ status: string; data: any }>(
      `${environment.baseUrls.api}${CLIENT_API_ASSIGNMENT_ENDPOINTS['UPDATE']}/${id}`, data
    );
  }

  deleteClientApiAssignment(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>('delete',
      `${environment.baseUrls.api}${CLIENT_API_ASSIGNMENT_ENDPOINTS['DELETE']}`, {
      body: { ids }
    }
    );
  }

  addClientApiConfig(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${CLIENT_API_CONFIG_ENDPOINTS['ADD']}`, data
    );
  }

  updateClientApiConfig(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.put<{ status: string; data: any }>(
      `${environment.baseUrls.api}${CLIENT_API_CONFIG_ENDPOINTS['UPDATE']}/${id}`, data
    );
  }

  addClientApiSchedule(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${CLIENT_API_SCHEDULE_ENDPOINTS['ADD']}`, data
    );
  }

  updateClientApiSchedule(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.put<{ status: string; data: any }>(
      `${environment.baseUrls.api}${CLIENT_API_SCHEDULE_ENDPOINTS['UPDATE']}/${id}`, data
    );
  }

  getClientApiAssignmentDetail(id: string): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${CLIENT_API_ASSIGNMENT_ENDPOINTS['GET_DETAIL']}/${id}`, {}
    );
  }

  getApiLog(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${API_LOG_EXECUTION_ENDPOINTS['LOG_DATA']}`, payload);
  }

  /** Fetch paginated chat session history from the server. */
  searchChatSession(payload: { page: number; limit: number; sortBy: string; sortOrder: string } = {
    page: 1, limit: 50, sortBy: 'updatedAt', sortOrder: 'desc'
  }): Observable<any> {
    return this.http.post<any>(
      `${environment.baseUrls.api}${CHATBOT_ADMIN_ENDPOINTS.SEARCH_CHAT_SESSION}`,
      payload,
      { headers: { [INTERCEPTOR_HEADERS.NO_LOADER]: '1' } }
    );
  }

  /** Fetch full message detail for a given chat session. */
  getChatSessionDetails(sessionId: string): Observable<any> {
    return this.http.post<any>(
      `${environment.baseUrls.api}${CHATBOT_ADMIN_ENDPOINTS.DETAILS_CHAT_SESSION}/${sessionId}`,
      { include: { messages: true } },
      { headers: { [INTERCEPTOR_HEADERS.NO_LOADER]: '1' } }
    );
  }

  /**
   * Chat with AI using the real backend endpoint.
   * POST /api/chatBot/ai-chat  body: { query: string }
   */
  chatWithAI(messages: Array<{ role: string; content: string }>): Observable<any> {
    const query = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
    return this.http.post<any>(
      `${environment.baseUrls.api}${CHATBOT_ADMIN_ENDPOINTS.AI_CHAT}`,
      { query },
      { headers: { [INTERCEPTOR_HEADERS.NO_LOADER]: '1' } }
    );
  }

  /**
   * Chat with AI using the real SSE backend endpoint.
   * POST /api/chatBot/ai-chat-stream  body: { query: string, chatId: string | null }
   * Response: text/event-stream — emits each SSE data chunk alongside any chatId returned by the server.
   */
  chatWithAIStream(
    messages: Array<{ role: string; content: string }>,
    chatId: string | null
  ): Observable<ChatStreamEvent> {
    const query = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';

    return new Observable<ChatStreamEvent>((observer) => {
      let cancelled = false;
      const controller = new AbortController();

      // Read auth headers the same way the interceptor does
      const loginInfo = JSON.parse(localStorage?.getItem('loginInfo') ?? 'null');
      const token: string = loginInfo?.token ?? '';
      const company: string = localStorage?.getItem('selectCompanyId') ?? '';
      const year: string = localStorage?.getItem('selectedYear') ?? '';
      const language: string = localStorage?.getItem('selectedLanguageCode') ?? '';
      const branch: string = localStorage?.getItem('selectBranchId') ?? '';
      const role = JSON.parse(localStorage?.getItem('selectedRole') ?? 'null');
      const roleId: string = role?.roleId ?? loginInfo?.userData?.defaultRoleId ?? '';

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Accept': 'text/event-stream',
        ...(token && { 'Authorization': token }),
        ...(company && { 'Company': company }),
        ...(year && { 'Year': year }),
        ...(language && { 'Language': language }),
        ...(branch && { 'Branch': branch }),
        ...(roleId && { 'Role': roleId }),
      };

      const url = `${environment.baseUrls.api}${CHATBOT_ADMIN_ENDPOINTS.AI_CHAT_STREAM}`;

      fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({ query, chatId }),
        signal: controller.signal
      }).then(async (response) => {
        if (!response.ok) {
          observer.error(new Error(`HTTP ${response.status}`));
          return;
        }

        const reader = response.body?.getReader();
        if (!reader) {
          observer.error(new Error('No response body'));
          return;
        }

        const decoder = new TextDecoder();
        let buffer = '';

        try {
          while (!cancelled) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });

            // Process buffer line by line or event block by event block immediately
            const lines = buffer.split('\n');
            // Keep incomplete line in buffer
            buffer = lines.pop() ?? '';

            let currentEvent = '';
            let currentData = '';

            for (const line of lines) {
              const trimmed = line.trim();
              if (trimmed.startsWith('event:')) {
                currentEvent = trimmed.slice(6).trim();
              } else if (trimmed.startsWith('data:')) {
                currentData = trimmed.slice(5).trim();
              } else if (trimmed === '') {
                // Empty line signifies end of an SSE event block
                if (currentData) {
                  this.processSseEvent(currentEvent, currentData, observer);
                  currentEvent = '';
                  currentData = '';
                }
              }
            }
          }

          // Process any remaining complete event in buffer after loop finishes
          if (buffer.trim()) {
            let currentEvent = '';
            let currentData = '';
            for (const line of buffer.split('\n')) {
              const trimmed = line.trim();
              if (trimmed.startsWith('event:')) currentEvent = trimmed.slice(6).trim();
              else if (trimmed.startsWith('data:')) currentData = trimmed.slice(5).trim();
            }
            if (currentData) {
              this.processSseEvent(currentEvent, currentData, observer);
            }
          }
          observer.complete();
        } catch (err) {
          if (!cancelled) observer.error(err);
        }
      }).catch((err: unknown) => {
        if (!cancelled) observer.error(err);
      });

      return () => {
        cancelled = true;
        controller.abort();
      };
    });
  }

  private processSseEvent(eventType: string, dataStr: string, observer: any): void {
    try {
      const parsed = JSON.parse(dataStr) as Record<string, unknown>;
      if (eventType === 'thinking') {
        const message = (parsed['message'] as string | undefined);
        if (message != null) observer.next({ type: 'thinking', message });
      } else if (eventType === 'chunk') {
        const chunk = (parsed['chunk'] as string | undefined);
        if (chunk != null) observer.next({ type: 'chunk', chunk });
      } else if (eventType === 'final_result') {
        const finalResult = (parsed['final_result'] as string | undefined) ?? (parsed['answer'] as string | undefined);
        observer.next({ type: 'final_result', finalResult, data: parsed });
      } else if (eventType === 'done') {
        const chatId =
          (parsed['chatId'] as string | undefined) ??
          (parsed['sessionId'] as string | undefined) ??
          undefined;
        const answer = (parsed['answer'] as string | undefined) ?? (parsed['final_result'] as string | undefined);
        observer.next({ type: 'done', chatId, answer, data: parsed });
      }
    } catch { /* skip malformed SSE data */ }
  }

  getChatSession(payload: any): Observable<any> {
    return this.apiClient.post(CHATBOT_ADMIN_ENDPOINTS.SEARCH_CHAT_SESSION, payload);
  }

  // CHAT LOG AGENT
  getCallLogAgent(payload: any): Observable<any> {
    return this.apiClient.post(CALL_LOG_AGENT_ENDPOINTS.GET_ALL, payload);
  }
}
