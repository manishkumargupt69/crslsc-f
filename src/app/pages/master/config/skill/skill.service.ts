import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { MASTER_ADMIN_SKILL } from '@/apiEndPoint';

@Injectable({
  providedIn: 'root'
})
export class SkillService {
  private readonly apiClient = inject(ApiClientService);

  getSkillDetails(id: string): Observable<any> {
    const payload = {
      include: {
        workGroup: {
          include: {
            itemWorkGroup: true
          }
        },
        details: {
          include: {
            workSubGroup: {
              include: {
                itemWorkSubGroup: true
              }
            },
            skillSets: {
              include: {
                skillSet: true
              }
            }
          }
        }
      }
    };
    return this.apiClient.post<any>(`${MASTER_ADMIN_SKILL.GET_DETAIL}/${id}`, payload);
  }

  addSkill(payload: any): Observable<any> {
    return this.apiClient.post<any>(MASTER_ADMIN_SKILL.ADD, payload);
  }

  updateSkill(id: string, payload: any): Observable<any> {
    return this.apiClient.put<any>(`${MASTER_ADMIN_SKILL.UPDATE}/${id}`, payload);
  }
}
