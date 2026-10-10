import { Injectable } from '@angular/core';
import {
  COUNTRY_ENDPOINTS,
  DRIVER_COUNSELLING_ENDPOINTS,
} from '@/apiEndPoint';

export interface MasterDetailConfig {
  endpoint: string;
  payload?: Record<string, any>;
  responseTransform?: (data: any) => any;
}

@Injectable({
  providedIn: 'root'
})
export class MasterDetailConfigService {
  private readonly configMap: Record<string, MasterDetailConfig> = {
    'country': {
      endpoint: COUNTRY_ENDPOINTS.GET_DETAIL
    },
    'ai-document-type': {
      endpoint: 'aiDocumentType/details-documentType'
    },
    'item': {
      endpoint: 'item/details-item',
      payload: {
        include: {
          oem: {
            select: {
              nameCode: true
            }
          },
          goodsService: {
            select: {
              codeValue: true
            }
          },
          itemType: {
            select: {
              codeValue: true
            }
          },
          purpose: {
            select: {
              codeValue: true
            }
          },
          workGroup: {
            select: {
              id: true,
              itemWorkGroup: {
                select: {
                  id: true,
                  codeValue: true
                }
              }
            }
          },
          workSubGroup: { select: { itemWorkSubGroup: { select: { codeValue: true } } } },
          itemGroup: {
            select: {
              nameCode: true
            }
          },
          itemSubGroup: {
            select: {
              nameCode: true
            }
          },
          invTrackingMethod: {
            select: {
              codeValue: true
            }
          },
          assetType: {
            select: {
              codeValue: true
            }
          },
          fsnCategory: {
            select: {
              codeValue: true
            }
          },
          depreciationMethod: {
            select: {
              codeValue: true
            }
          },
          hsnSacCode: {
            "select": {
              "hsnSacCode": true
            }
          },
          "usedInItemCode": {
            "select": {
              "nameCode": true
            }
          }
        }
      }
    },
    'tripExpense': {
      endpoint: 'tripExpenseRequest/details-tripExpenseRequest',
      payload: {
        include: {
          trip: true
        }
      }
    },
    'vendor': {
      endpoint: 'vendor/details-vendor',
      payload: {
        include: {
          company: { select: { nameCode: true } },
          postalCode: { select: { code: true } },
          state: { select: { nameCode: true } },
          city: { select: { name: true } },
          country: { select: { nameCode: true } },
          vendorTypes: {
            include: {
              type: { select: { codeValue: true } }
            }
          },
          associatedBranches: {
            include: { branch: { select: { nameCode: true } } }
          },
          status: { select: { codeValue: true } },
          vendorRating: { select: { codeValue: true } },
          vendorBranches: {
            include: {
              state: { select: { nameCode: true } },
            }
          },
          bankDetails: {
            include: {
              bankName: { select: { codeValue: true } }
            }
          }
        }
      }
    },
    'mechanic': {
      endpoint: 'mechanicMaster/details-mechanicMaster',
      payload: {
        include: {
          workGroup: {
            select: {
              id: true,
              description: true,
              itemWorkGroup: { select: { id: true, codeValue: true } }
            }
          },
          skillMatrix: {
            select: {
              id: true,
              skillLevel: { select: { id: true, codeValue: true } },
              workSubGroup: {
                select: {
                  id: true,
                  itemWorkSubGroup: { select: { id: true, codeValue: true } }
                }
              },
              fromDate: true,
              toDate: true
            }
          },
          employee: { select: { id: true, nameCode: true } }
        }
      },
      responseTransform: (data: any) => {
        if (data) {
          if (data.workGroup) {
            data.workGroupId = data.workGroup.id;
            data.workGroupIdOptions = [{
              id: data.workGroup.id,
              displayLabel: data.workGroup.description || data.workGroup.itemWorkGroup?.codeValue || ''
            }];
          }
          if (Array.isArray(data.skillMatrix)) {
            data.skillMatrix.forEach((item: any) => {
              if (item.workSubGroup) {
                item.workSubGroupId = item.workSubGroup.id;
                item.workSubGroupIdOptions = [{
                  id: item.workSubGroup.id,
                  codeValue: item.workSubGroup.itemWorkSubGroup?.codeValue
                }];
              }
            });
          }
        }
        return data;
      }
    },
    'work-item-skill-mapping': {
      endpoint: 'workItemSkillMapping/details-workItemSkillMapping',
      payload: {
        "include": {
          "workGroup": {
            "select": {
              "itemWorkGroup": {
                "select": {
                  "moduleName": true,
                  "codeType": true,
                  "codeValue": true,
                  "description": true
                }
              }
            }
          },
          "maintenanceWorkItems": {
            "select": {
              "workItemDescription": true,
              "workSubGroup": {
                "select": {
                  "id": true,
                  "itemWorkSubGroup": true
                }
              },
              "workItem": {
                "select": {
                  "id": true,
                  "itemId": true,
                  "itemCode": true,
                  "itemName": true,
                  "nameCode": true
                }
              },
              "skills": {
                "select": {
                  "skill": {
                    "select": {
                      "codeValue": true,
                      "id": true
                    }
                  }
                }
              },
              "maintenanceWorkGroup": true
            }
          }
        }
      },
      responseTransform: (data: any) => {
        if (data && Array.isArray(data.maintenanceWorkItems)) {
          data.maintenanceWorkItems.forEach((item: any) => {
            if (item.workSubGroup) {
              item.workSubGroupId = item.workSubGroup.id;
              item.workSubGroupIdOptions = [{
                id: item.workSubGroup.id,
                codeValue: item.workSubGroup.itemWorkSubGroup?.codeValue
              }];
            }
            if (item.workItem) {
              item.workItemId = item.workItem.id;
              item.workItemIdOptions = [{
                id: item.workItem.id,
                nameCode: item.workItem.nameCode || item.workItem.itemCode || item.workItem.itemName
              }];
            }
            if (item.skills && Array.isArray(item.skills)) {
              item.skills = item.skills.map((s: any) => ({
                id: s.skill?.id,
                codeValue: s.skill?.codeValue
              }));
            }
          });
        }
        return data;
      }
    },
    'preventive-schedule': {
      endpoint: 'pmScheduleHeader/details-pmScheduleHeader',
      payload: {
        include: {
          details: {
            select: {
              workItem: true,
              workGroup: {
                select: {
                  id: true,
                  itemWorkSubGroup: {
                    select: { id: true, codeValue: true }
                  }
                }
              },
              everyRunKm: true,
              periodDays: true,
              mandatory: true
            },
          }
        }
      },
      responseTransform: (data: any) => {
        if (data && Array.isArray(data.details)) {
          data.details.forEach((item: any) => {
            if (item.workGroup) {
              item.workGroupId = item.workGroup.id;
              item.workGroupIdOptions = [{
                id: item.workGroup.id,
                codeValue: item.workGroup.itemWorkSubGroup?.codeValue || ''
              }];
            }
            if (item.workItem) {
              item.workItemId = item.workItem.id;
              item.workItemIdOptions = [{
                id: item.workItem.id,
                nameCode: item.workItem.nameCode || item.workItem.itemName || item.workItem.itemCode || ''
              }];
            }
          });
        }
        return data;
      }
    },
    'orm': {
      endpoint: 'onRoadMaintenance/details-onRoadMaintenance',
      payload: {
        "include": {
          nearestCity: { "select": { "id": true, "nameCode": true } },
          "attachments": true,
          "parts": {
            "select": {
              "qty": true,
              "itemSubGroup": {
                "select": {
                  "nameCode": true,
                  "id": true
                }
              },
              "itemGroup": {
                "select": {
                  "nameCode": true,
                  "id": true
                }
              },
              "item": {
                "select": {
                  "nameCode": true,
                  "id": true
                }
              },
              "oldPartsRequired": true
            }
          },
          "ormNature": {
            "select": {
              "codeValue": true
            }
          },
          "ormType": {
            "select": {
              "codeValue": true
            }
          },
          "vehicle": {
            "select": {
              "fleetTraffic": {
                "select": {
                  "fleetTrafficName": true,
                  "fleetSupervisor": true,
                  "email": true
                }
              }
            }
          },
          "driver": {
            "select": {
              "id": true,
              "name": true,
              "code": true,
              "nameCode": true
            }
          },
          "workGroup": {
            "select": {
              "id": true,
              "itemWorkSubGroup": {
                "select": {
                  "id": true,
                  "codeValue": true,
                  "codeType": true
                }
              }
            }
          }
        }
      },
      responseTransform: (data: any) => {
        if (data) {
          if (data.workGroup) {
            data.workGroupId = data.workGroup.id;
            data.workGroupIdOptions = [{
              id: data.workGroup.id,
              codeValue: data.workGroup.itemWorkSubGroup?.codeValue || ''
            }];
          } else if (data.jobGroup) {
            data.workGroupId = data.jobGroup.id;
            data.workGroupIdOptions = [{
              id: data.jobGroup.id,
              codeValue: data.jobGroup.codeValue || ''
            }];
          }
          if (data.workItem) {
            data.workItemId = data.workItem.id;
            data.workItemIdOptions = [{
              id: data.workItem.id,
              nameCode: data.workItem.nameCode || data.workItem.itemName || data.workItem.itemCode || ''
            }];
          }
          if (data.nearestCity) {
            data.nearestCityId = data.nearestCity.id;
            data.nearestCityIdOptions = [{
              id: data.nearestCity.id,
              name: data.nearestCity.name || ''
            }];
          }
        }
        return data;
      }
    },
    'item-work-group': {
      endpoint: 'itemWorkGroup/details-itemWorkGroup',
      payload: {
        include: {}
      }
    },
    'driverCounselling': {
      endpoint: DRIVER_COUNSELLING_ENDPOINTS.GET_DETAIL,
      payload: {
        include: {
          vehicle: { select: { vehicleNumber: true } },
          docType: { select: { codeValue: true } },
          driver: { select: { nameCode: true } },
          documents: true
        }
      }
    },
    'skill': {
      endpoint: 'skillMaster/details-skillMaster',
      payload: {
        include: {
          "workGroup": {
            "include": {
              "itemWorkGroup": true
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
      },
      responseTransform: (data: any) => {
        if (data) {
          if (data.workGroup) {
            data.workGroupIdOptions = [{
              id: data.workGroup.id,
              displayLabel: data.workGroup.description || data.workGroup.itemWorkGroup?.codeValue || '',
              description: data.workGroup.description,
              itemWorkGroup: data.workGroup.itemWorkGroup
            }];
          }
          if (Array.isArray(data.details)) {
            data.details.forEach((detail: any) => {
              if (detail.workSubGroup) {
                detail.workSubGroup = {
                  id: detail.workSubGroup.id,
                  codeValue: detail.workSubGroup.itemWorkSubGroup?.codeValue || '',
                  codeType: detail.workSubGroup.itemWorkSubGroup?.codeType || ''
                };
              }
              if (Array.isArray(detail.skillSets)) {
                detail.skillSets = detail.skillSets.map((ss: any) => ({
                  id: ss.skillSetId,
                  skillSetId: ss.skillSetId,
                  codeValue: ss.skillSet?.codeValue || '',
                  codeType: ss.skillSet?.codeType || 'SkillSet'
                }));
              }
            });
          }
        }
        return data;
      }
    }
  };

  /**
   * Retrieves the detail API configuration for a given master name.
   */
  getConfig(master: string): MasterDetailConfig | null {
    if (!master) return null;
    return this.configMap[master] || null;
  }

  /**
   * Checks if a master has detail API configuration defined.
   */
  hasConfig(master: string): boolean {
    if (!master) return false;
    return !!this.configMap[master];
  }
}
