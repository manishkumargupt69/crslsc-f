import { Injectable } from '@angular/core';
import {
  AI_DOCUMENT_TYPE,
  CITY_ENDPOINTS,
  COUNTRY_ENDPOINTS,
  DEFAULT_COMPONENT_ENDPOINTS,
  DEPARTMENT_ENDPOINTS,
  DRIVER_COUNSELLING_ENDPOINTS,
  FINANCIAL_YEAR,
  HSN_CODE_ENDPOINTS,
  INSTRUCTION_ENDPOINTS,
  INVENTORY_STATUS_ENDPOINTS,
  LANGUAGE_ENDPOINTS,
  PAYMENT_TERMS_ENDPOINTS,
  PREFIX_ENDPOINTS,
  CUSTOMER_GROUP_ENDPOINTS,
  HAPPAY_MASTER_ENDPOINTS,
  CARRIER_ENDPOINTS,
  ITEM_ENDPOINTS,
  APPLICATION_ENDPOINTS,
  QUICK_CODE_ENDPOINTS,
  ROLE_ENDPOINTS,
  STATE_ENDPOINTS,
  STATIONARY_ENDPOINTS,
  STOCK_STATUS_ENDPOINTS,
  SYSTEM_LEVEL_ENDPOINTS,
  VEHICLE_DAILY_KILOMETER_ENDPOINTS,
  VEHICLE_TYPE_ENDPOINTS,
  ACCOUNT_HEAD_ENDPOINTS,
  ACCOUNT_GROUP_ENDPOINTS,
  ACCOUNT_SUB_GROUP_ENDPOINTS,
  ACCOUNT_MASTER_ENDPOINTS,
  STORE_ENDPOINTS,
  Fleet_TRAFFIC_ENDPOINTS,
  ODA_ENDPOINTS,
  DAILY_FUEL_RATE_ENDPOINTS,
  TRIP_ADVANCE_BUDGET_MATRIX_ENDPOINTS,
  PROBLEM_TYPE_ENDPOINTS,
  LEDGER_CONFIG_ENDPOINTS,
  MAIN_PARAMETER_ENDPOINTS,
  PRODUCT_ENDPOINTS,
  SLA_MASTER_ENDPOINTS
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
    'state': {
      endpoint: STATE_ENDPOINTS.GET_DETAIL,
      payload: {
        include: {
          country: {
            select: {
              id: true,
              nameCode: true
            }
          }
        }
      }
    },
    'city': {
      endpoint: CITY_ENDPOINTS.GET_DETAIL,
      payload: {
        include: {
          country: {
            select: {
              id: true,
              nameCode: true
            }
          },
          state: {
            select: {
              id: true,
              nameCode: true
            }
          }
        }
      }
    },
    'role': {
      endpoint: ROLE_ENDPOINTS.GET_DETAIL
    },
    'financialYear': {
      endpoint: FINANCIAL_YEAR.GET_DETAIL
    },
    'ai-document-type': {
      endpoint: AI_DOCUMENT_TYPE.GET_DETAIL,
      payload: {
        include: { category: { select: { codeValue: true } } }
      }
    },
    'item': {
      endpoint: ITEM_ENDPOINTS.GET_DETAIL,
      payload: {
        include: {
          oem: { select: { nameCode: true } },
          goodsService: { select: { codeValue: true } },
          itemType: { select: { codeValue: true } },
          purpose: { select: { codeValue: true } },
          workGroup: { select: { id: true, itemWorkGroup: { select: { id: true, codeValue: true } } } },
          workSubGroup: { select: { itemWorkSubGroup: { select: { codeValue: true } } } },
          itemGroup: { select: { nameCode: true } },
          itemSubGroup: { select: { nameCode: true } },
          invTrackingMethod: { select: { codeValue: true } },
          assetType: { select: { codeValue: true } },
          fsnCategory: { select: { codeValue: true } },
          depreciationMethod: { select: { codeValue: true } },
          hsnSacCode: { select: { hsnSacCode: true, description: true } },
          usedInItemCode: { select: { nameCode: true } },
          account: { select: { accountLedgerName: true } }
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
    },
    'systemLevel': {
      endpoint: SYSTEM_LEVEL_ENDPOINTS.GET_DETAIL
    },
    'language': {
      endpoint: LANGUAGE_ENDPOINTS.GET_DETAIL
    },
    'payment-terms': {
      endpoint: PAYMENT_TERMS_ENDPOINTS.GET_DETAIL
    },
    'HSN Code': {
      endpoint: HSN_CODE_ENDPOINTS.GET_DETAIL
    },
    'vehicleDailyKilometer': {
      endpoint: VEHICLE_DAILY_KILOMETER_ENDPOINTS.GET_DETAIL
    },
    'stock-status': {
      endpoint: STOCK_STATUS_ENDPOINTS.GET_DETAIL
    },
    'inventory-status': {
      endpoint: INVENTORY_STATUS_ENDPOINTS.GET_DETAIL
    },
    'stationary': {
      endpoint: STATIONARY_ENDPOINTS.GET_DETAIL,
      payload: {
        include: {
          bookType: { select: { codeValue: true } },
          bookFor: { select: { codeValue: true } },
          nature: { select: { codeValue: true } },
          status: { select: { codeValue: true } },
          party: { select: { name: true } },
          vendor: { select: { nameCode: true } },
          customer: { select: { nameCode: true } },
          branch: { select: { nameCode: true } }
        }
      }
    },
    'quickCode': {
      endpoint: QUICK_CODE_ENDPOINTS.GET_DETAIL
    },
    'defaultComponent': {
      endpoint: DEFAULT_COMPONENT_ENDPOINTS.GET_DETAIL,
      payload: {
        include: { component: { select: { componentName: true } } }
      }
    },
    'prefix': {
      endpoint: PREFIX_ENDPOINTS.GET_DETAIL,
      payload: {
        include: { type: { select: { codeValue: true } } }
      }
    },
    'vehicle-type': {
      endpoint: VEHICLE_TYPE_ENDPOINTS.GET_DETAIL,
      payload: {
        include: {
          bodyType: { select: { codeValue: true } },
          vehicleCategory: { select: { codeValue: true } },
          transportMode: { select: { codeValue: true } }
        }
      }
    },
    'instruction': {
      endpoint: INSTRUCTION_ENDPOINTS.GET_DETAIL,
      payload: {
        include: { instructionType: { select: { codeValue: true } } }
      }
    },
    'department': {
      endpoint: DEPARTMENT_ENDPOINTS.GET_DETAIL,
      payload: {
        include: { hod: { select: { nameCode: true } } }
      }
    },
    'account-head': {
      endpoint: ACCOUNT_HEAD_ENDPOINTS.GET_DETAIL,
      payload: {
        include: { accountStatement: { select: { codeValue: true } } }
      }
    },
    'account-group': {
      endpoint: ACCOUNT_GROUP_ENDPOINTS.GET_DETAIL,
      payload: {
        include: { accountHead: { select: { headName: true } } }
      }
    },
    'account-sub-group': {
      endpoint: ACCOUNT_SUB_GROUP_ENDPOINTS.GET_DETAIL,
      payload: {
        include: {
          accountHead: { select: { headName: true } },
          accountGroup: { select: { groupName: true } }
        }
      }
    },
    'store': {
      endpoint: STORE_ENDPOINTS.GET_DETAIL,
      payload: {
        include: {
          contactPerson: { select: { nameCode: true } },
          location: { select: { nameCode: true } }
        }
      }
    },
    'oda': {
      endpoint: ODA_ENDPOINTS.GET_DETAIL,
      payload: {
        include: { zoneType: { select: { codeValue: true } } }
      }
    },
    'fleetTraffic': {
      endpoint: Fleet_TRAFFIC_ENDPOINTS.GET_DETAIL,
      payload: {
        include: {
          branch: { select: { nameCode: true } },
          fleetType: { select: { codeValue: true } },
          fleetSupervisor: { select: { nameCode: true } }
        }
      }
    },
    'dailyFuelRate': {
      endpoint: DAILY_FUEL_RATE_ENDPOINTS.GET_DETAIL,
      payload: {
        include: {
          fuelCompany: { select: { nameCode: true } },
          city: { select: { name: true } },
          fuelType: { select: { codeValue: true } }
        }
      }
    },
    'tripAdvanceBudgetMatrix': {
      endpoint: TRIP_ADVANCE_BUDGET_MATRIX_ENDPOINTS.GET_DETAIL,
      payload: {
        include: {
          fromZone: { select: { nameCode: true } },
          toZone: { select: { nameCode: true } },
          fleetType: { select: { codeValue: true } },
          vehicleType: { select: { vehicleType: true } }
        }
      }
    },
    'application': {
      endpoint: APPLICATION_ENDPOINTS.GET_DETAIL,
      payload: { include: { supportHead: { select: { nameCode: true } }, developmentHead: { select: { nameCode: true } } } }
    },
    'problem-type': {
      endpoint: PROBLEM_TYPE_ENDPOINTS.GET_DETAIL,
      payload: {
        include: {
          process: { select: { nameCode: true } },
          subProcess: { select: { nameCode: true } },
          department: { select: { nameCode: true } }
        }
      }
    },
    'ledgerConfig': {
      endpoint: LEDGER_CONFIG_ENDPOINTS.GET_DETAIL,
      payload: {
        include: {
          accountHead: { select: { headName: true } },
          accountGroup: { select: { groupName: true } },
          accountSubGroup: { select: { subGroupName: true } },
          documentType: { select: { codeValue: true } }
        },
      }
    },
    'customerGroup': {
      endpoint: CUSTOMER_GROUP_ENDPOINTS.GET_DETAIL,
    },
    'happay-master': {
      endpoint: HAPPAY_MASTER_ENDPOINTS.DETAILS,
    },
    'slaMaster': {
      endpoint: SLA_MASTER_ENDPOINTS.GET_DETAIL,
      payload: {
        include: {
          KPI: { select: { codeValue: true } },
          serviceLevel: { select: { codeValue: true } },
          slaCategory: { select: { codeValue: true } }
        }
      }
    },
    'carrier': {
      endpoint: CARRIER_ENDPOINTS.GET_DETAIL,
      payload: {
        include: {
          carrierType: { select: { codeValue: true } },
          vehicleType: { select: { vehicleType: true } }
        }
      }
    },
    'product': {
      endpoint: PRODUCT_ENDPOINTS.GET_DETAIL
    },
    'mainParameter': {
      endpoint: MAIN_PARAMETER_ENDPOINTS.GET_DETAIL,
      payload: {
        include: {
          mainParameter: { select: { codeValue: true } },
          parameterType: { select: { codeValue: true } },
          domain: { select: { codeValue: true } },
          apiSource: { select: { codeValue: true } },
          country: { select: { nameCode: true } },
          state: { select: { nameCode: true } },
          responseType: { select: { codeValue: true } },
          service: { select: { nameCode: true } },
          subService: { select: { name: true } },
          overallGroupingValue: { select: { codeValue: true } },
          specialCommodityValue: { select: { codeValue: true } },
          productCategory: { select: { codeValue: true } },
          source: { select: { codeValue: true } }
        }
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
