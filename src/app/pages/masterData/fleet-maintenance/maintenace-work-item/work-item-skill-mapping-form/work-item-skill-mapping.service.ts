import { Injectable, inject } from '@angular/core';
import { ApiClientService } from '@/core/api/api-client.service';
import { MASTER_MAINTENANCE, WORK_ITEM_DETAIL_SKILL_MAPPING } from '@/apiEndPoint';

@Injectable({
  providedIn: 'root'
})
export class WorkItemSkillMappingService {
  private apiClient = inject(ApiClientService);

  getDetails(id: string) {
    return this.apiClient.post<any>(`${MASTER_MAINTENANCE.GET_DETAIL}/${id}`, {
      include: {
        workGroup: {
          select: {
            id: true,
            description: true,
            itemWorkGroup: {
              select: { id: true, codeValue: true }
            }
          }
        },
        maintenanceWorkItems: {
          select: {
            id: true,
            workItemDescription: true,
            workItem: {
              select: { id: true, nameCode: true, itemId: true }
            },
            workSubGroup: {
              select: {
                id: true,
                itemWorkSubGroup: { select: { id: true, codeValue: true } }
              }
            },
            skillId: true,
            skill: {
              select: { id: true, codeValue: true }
            },
            labelId: true,
            label: {
              select: { id: true, codeValue: true }
            },
            timeTaken: true
          }
        }
      }
    });
  }

  create(data: any) {
    return this.apiClient.post<any>(`${MASTER_MAINTENANCE.ADD}`, data);
  }

  update(id: string, data: any) {
    return this.apiClient.put<any>(`${MASTER_MAINTENANCE.UPDATE}/${id}`, data);
  }

  addWorkItem(data: any) {
    return this.apiClient.post<any>(WORK_ITEM_DETAIL_SKILL_MAPPING.ADD, data);
  }

  updateWorkItem(id: string, data: any) {
    return this.apiClient.put<any>(`${WORK_ITEM_DETAIL_SKILL_MAPPING.UPDATE}/${id}`, data);
  }

  deleteWorkItem(id: string) {
    return this.apiClient.delete<any>(`${WORK_ITEM_DETAIL_SKILL_MAPPING.DELETE}/${id}`);
  }
}

