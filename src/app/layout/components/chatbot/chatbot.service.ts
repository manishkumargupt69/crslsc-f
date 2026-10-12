import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from 'src/environment/environment';
import { CHATBOT_ADMIN_ENDPOINTS } from '@/apiEndPoint';

export interface FaqCategory {
  id: string;
  name: string;
  nameHindi: string;
  description: string;
  icon: string;
  sortOrder: number;
  active: boolean;
  faqs?: Faq[];
}

export interface Faq {
  id: string;
  question: string;
  questionHindi: string;
  answer: string;
  answerHindi: string;
  categoryId: string;
  sortOrder: number;
  active: boolean;
}

export interface ApiResponse {
  status: string;
  message: string;
  data: {
    data: FaqCategory[];
    totalRecords: number;
    totalPages: number;
    currentPage: number;
  };
}

@Injectable({
  providedIn: 'root'
})
export class ChatbotService {
  constructor(private http: HttpClient) {}

  getFaqCategories(payload: any): Observable<FaqCategory[]> {
    return this.http.post<ApiResponse>(
      `${environment.baseUrls.api}${CHATBOT_ADMIN_ENDPOINTS['FAQS']}`, 
      payload
    ).pipe(
      map(response => response.data.data)
    );
  }

  // Get FAQs for a specific category
  getFaqsByCategory(categoryId: string): Observable<Faq[]> {
    const payload = { 
      include: {
        faqs: true
      },
      where: {
        id: categoryId
      }
    };
    
    return this.http.post<ApiResponse>(
      `${environment.baseUrls.api}${CHATBOT_ADMIN_ENDPOINTS['FAQS']}`, 
      payload
    ).pipe(
      map(response => {
        // Find the category and return its FAQs
        const category = response.data.data.find(cat => cat.id === categoryId);
        const faqs = category?.faqs || [];
        return faqs.sort((a, b) => a.sortOrder - b.sortOrder);
      })
    );
  }
}