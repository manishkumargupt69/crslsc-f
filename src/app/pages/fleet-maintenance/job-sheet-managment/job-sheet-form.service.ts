import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import {
  JOB_SHEET_MANAGMENT_ENDPOINTS,
  JOB_SHEET_DETAIL_ENDPOINTS,
  VEHICLE_ENDPOINTS,
  DRIVER_MASTER_ENDPOINTS,
  VEHICLE_TYPE_ENDPOINTS,
  MASTER_PREVENTIVE,
  QUICK_CODE_ENDPOINTS,
  VENDOR_ENDPOINTS,
  // EMPLOYEE_ENDPOINTS,
  USER_ENDPOINTS,
  LOCATION_ENDPOINTS,
  TRIPSHEET_ENDPOINTS,
  ITEM_ENDPOINTS,
  ORM_FLEET_MAINTENANCE,
  STORE_ENDPOINTS,
  ITEM_GROUP_ENDPOINTS,
  ITEM_SUB_GROUP_ENDPOINTS,
  ON_HAND_INVENTORY_ENDPOINTS,
  MASTER_MECHANIC,
  VEHICLE_DAILY_KILOMETER_ENDPOINTS,
  PROCESS_LEVEL_ENDPOINTS,
  VEHICLE_TOOLS,
  // USER_ENDPOINTS
} from '@/apiEndPoint';
import { environment } from 'src/environment/environment';
import type { JobSheetPayload, JobSheetStep1LookupConfig } from './job-sheet-form/job-sheet.interfaces';

@Injectable({ providedIn: 'root' })
export class JobSheetFormService {
  private apiClient = inject(ApiClientService);

  getStep1LookupConfig(roleName: string): JobSheetStep1LookupConfig {
    return {
      vehicle: {
        endpoint: `${environment.baseUrls.api}${VEHICLE_ENDPOINTS.GET_ALL}`,
        payload: {
          sortBy: 'vehicleNumber',
          sortOrder: 'asc',
          include: {
            vehicleType: { select: { id: true, vehicleType: true } },
            drivers: { select: { id: true, nameCode: true } }
          }
        },
        optionLabel: 'vehicleNumber',
        optionValue: 'id',
        labelField: 'vehicleNumber',
        placeholder: 'Search vehicle...'
      },
      jobSheetType: {
        endpoint: `${environment.baseUrls.api}${QUICK_CODE_ENDPOINTS.GET_ALL}`,
        payload: {
          sortBy: 'codeValue',
          sortOrder: 'asc',
          filters: { codeType: 'JobSheetType' }
        },
        optionLabel: 'codeValue',
        optionValue: 'codeValue',
        labelField: 'codeValue',
        placeholder: 'Select Job Sheet Type'
      },
      workshop: {
        endpoint: `${environment.baseUrls.api}${VENDOR_ENDPOINTS.GET_ALL}`,
        payload: {
          sortBy: 'vendorName',
          sortOrder: 'asc'
        },
        optionLabel: 'vendorName',
        optionValue: 'id',
        labelField: 'vendorName',
        placeholder: 'Select Workshop'
      },
      supervisor: {
        endpoint: `${environment.baseUrls.api}${USER_ENDPOINTS.GET_ALL}`,
        payload: {
          sortBy: 'nameCode',
          sortOrder: 'asc',
          "select": {
            "id": true,
            "name": true,
            "nameCode": true
          },
          filters: {
            userCompany: {
              some: {
                userRole: {
                  some: {
                    role: {
                      roleName: { equals: roleName }
                    }
                  }
                }
              }
            }
          }
        },
        optionLabel: 'nameCode',
        optionValue: 'id',
        labelField: 'nameCode',
        placeholder: 'Search supervisor...'
      }
    };
  }

  getProcessLevel(parameterName: string): Observable<any> {
    const payload = {
      page: 1,
      limit: 1,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      select: {
        id: true,
        parameterName: true,
        parameterValue: true
      },
      filters: {
        parameterName: parameterName
      }
    };
    return this.apiClient.post<any>(PROCESS_LEVEL_ENDPOINTS.GET_ALL, payload);
  }

  // ── Job Sheet CRUD ─────────────────────────────────────────────────────────

  getJobSheet(payload: any): Observable<any> {
    return this.apiClient.post<any>(JOB_SHEET_MANAGMENT_ENDPOINTS.GET_ALL, payload);
  }

  getJobSheetDetail(id: string, customPayload?: any): Observable<any> {
    const payload = customPayload || {
      include: {
        "ormDetails": true,
        attachments: true,
        status: {
          "select": {
            codeValue: true
          }
        },
        tyreSupervisor: true,
        supervisor: true,
        store: { select: { id: true, storeName: true } },
        type: { select: { codeValue: true } },
        driverComplaints: {
          include: {
            "attachments": {
              "select": {
                "id": true,
                "moduleName": true,
                "documentType": true,
                "documentNumber": true,
                "attachmentUrl": true,
                "signedUrl": true
              }
            },
            workGroup: {
              select: {
                id: true,
                "itemWorkSubGroup": {
                  "select": { "id": true, "codeValue": true }
                }
              }
            },
            workItem: { "select": { "nameCode": true, id: true } }
          },
          orderBy: { lineNo: "asc" },
        },
        preventiveMaintenances: {
          include: {
            "attachments": {
              "select": {
                "id": true,
                "moduleName": true,
                "documentType": true,
                "documentNumber": true,
                "attachmentUrl": true,
                "signedUrl": true
              }
            },
            workGroup: {
              select: {
                id: true,
                "itemWorkSubGroup": {
                  "select": { "id": true, "codeValue": true }
                }
              }
            }
            , workItem: { "select": { "nameCode": true, id: true } }, scheduleDetail: true
          },
          orderBy: { lineNo: "asc" },
        },
        materialRequirements: {
          include: { itemGroup: true, itemSubGroup: true, item: true, stockStatus: true, inventoryStatus: true },
          orderBy: { lineNo: "asc" },
        },
        mechanics: {
          include: {
            mechanic: true,
            workSubGroup: true,
            workItem: true,
            status: { select: { codeValue: true } }
          }
        },
        "toolVerificationHistories": true,
        tools: {
          "include": {

            "item": {
              "select": {
                "nameCode": true
              }
            },
            "itemGroup": {
              "select": {
                "nameCode": true
              }
            },
            "itemSubGroup": {
              "select": {
                "nameCode": true
              }
            },
            "serialNo": true,
            "quantity": true,
            "issueQty": true,
            "isVerified": true,
            "verificationStatus": true,
            "verifiedAt": true,
            "remarks": true,
            "vehicleTool": true
          }
        }

      },
    };
    return this.apiClient.post<any>(`${JOB_SHEET_MANAGMENT_ENDPOINTS.GET_DETAIL}/${id}`, payload);
  }

  addJobSheet(payload: Partial<JobSheetPayload>): Observable<any> {
    return this.apiClient.post<any>(JOB_SHEET_MANAGMENT_ENDPOINTS.ADD, payload);
  }

  updateJobSheet(id: string, payload: Partial<JobSheetPayload>): Observable<any> {
    return this.apiClient.put<any>(`${JOB_SHEET_MANAGMENT_ENDPOINTS.UPDATE}/${id}`, payload);
  }

  deleteJobSheet(id: string): Observable<any> {
    return this.apiClient.delete<any>(`${JOB_SHEET_MANAGMENT_ENDPOINTS.DELETE}/${id}`);
  }

  closeJobSheet(id: string, payload: any): Observable<any> {
    return this.apiClient.put<any>(`${JOB_SHEET_MANAGMENT_ENDPOINTS.CLOSE_JOB_SHEET}/${id}`, payload);
  }

  cancelJobSheet(id: string, payload: { remarks: string }): Observable<any> {
    return this.apiClient.put<any>(`${JOB_SHEET_MANAGMENT_ENDPOINTS.CANCEL_JOB_SHEET}/${id}`, payload);
  }

  saveDraft(payload: Partial<JobSheetPayload>): Observable<any> {
    return this.apiClient.post<any>(JOB_SHEET_MANAGMENT_ENDPOINTS.UPDATE, payload);
  }


  // ── Trip Sheet Lookups ──────────────────────────────────────────────────────

  getTripSheets(payload: any): Observable<any> {
    return this.apiClient.post<any>(TRIPSHEET_ENDPOINTS.GET_ALL, payload);
  }

  searchTripSheets(search: string = ''): Observable<any> {
    const payload: any = {
      page: 1,
      limit: 100,
      sortBy: 'vehicle.vehicleNumber',
      sortOrder: 'asc',
      filters: {
        toDate: null
      },
      include: {
        vehicle: {
          "select": {
            "id": true,
            "vehicleNumber": true,
            "initialKm": true,
            "gpsLastLocation": true,
            "totalTyres": true,
            "registrationDate": true,
            "modelId": true,
            "makeId": true,
            "model": {
              "select": {
                id: true,
                "modelName": true
              }
            },
            "make": {
              "select": {
                "nameCode": true,
                "id": true,
              }
            }
          }
        },
        "driver": {
          "select": {
            "nameCode": true,
            "id": true,
            "licenseNumber": true,
            "licenseValidTill": true
          }
        },
        "status": {
          "select": {
            "codeValue": true
          }
        },
        "trips": {
          "select": {
            "id": true,
            "endDate": true,
            "startDate": true
          }
        }
      }
    };
    if (search) {
      payload.filters = {
        ...payload.filters,
        'vehicle.vehicleNumber': { contains: search }
      };
    }
    return this.apiClient.post<any>(TRIPSHEET_ENDPOINTS.GET_ALL, payload);
  }

  searchVehicles(search: string = ''): Observable<any> {
    const payload: any = {
      page: 1,
      limit: 100,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      select: {
        id: true,
        vehicleNumber: true,
        ownershipType: true,
        initialKm: true,
        purchaseDate: true,
        registrationDate: true,
        modelId: true,
        makeId: true,
        vehicleStatus: {
          select: {
            codeValue: true
          }
        },
        vehicleType: {
          select: {
            vehicleType: true
          }
        },
        make: {
          select: {
            nameCode: true
          }
        },
        model: {
          select: {
            modelName: true
          }
        }
      },
      filters: {
        ownershipType: 'Own'
      }
    };
    if (search) {
      payload.filters.vehicleNumber = { contains: search };
    }
    return this.apiClient.post<any>(VEHICLE_ENDPOINTS.GET_ALL, payload);
  }

  searchVehicleDetails(vehicleNumber: string): Observable<any> {
    const payload: any = {
      page: 1,
      limit: 1,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      select: {
        registrationDate: true,
        initialKm: true,
        vehicleNumber: true
      },
      filters: {
        vehicleNumber: vehicleNumber
      }
    };
    return this.apiClient.post<any>(VEHICLE_ENDPOINTS.GET_ALL, payload);
  }

  getLastTripSheetForVehicle(vehicleNumber: string): Observable<any> {
    const payload: any = {
      page: 1,
      limit: 1,
      sortBy: 'toDate',
      sortOrder: 'desc',
      filters: {
        vehicle: { vehicleNumber: vehicleNumber }
      },
      select: {
        tripSheetNumber: true,
        status: {
          select: {
            codeValue: true
          }
        },
        driver: {
          select: {
            nameCode: true,
            id: true,
            licenseNumber: true,
            licenseValidTill: true
          }
        }
      }
    };
    return this.apiClient.post<any>(TRIPSHEET_ENDPOINTS.GET_ALL, payload);
  }



  // ── Preventive Schedule ────────────────────────────────────────────────────

  /**
   * Fetch preventive work items for a given vehicle using the new PREVENTIVE_WORK_ITEMS API.
   * Payload: { vehicleId, currentKm, currentDate }  (currentDate = vehicleInDate)
   */
  getPreventiveWorkItems(vehicleId: string, currentKm: number, currentDate: string): Observable<any> {
    return this.apiClient.post<any>(JOB_SHEET_MANAGMENT_ENDPOINTS.PREVENTIVE_WORK_ITEMS, {
      vehicleId,
      currentKm,
      currentDate
    });
  }

  /**
   * Fetch preventive schedule records filtered by modelName.
   * Returns the full details array including workItem and workGroup for display.
   */
  getPreventiveScheduleByModelId(modelName: string, kmRun: number = 0, calculatedDays: number | null = null): Observable<any> {
    const periodFilter = calculatedDays !== null
      ? { periodDays: { lte: calculatedDays, gt: 0 } }
      : { periodDays: { gt: 0 } };

    return this.apiClient.post<any>(MASTER_PREVENTIVE.GET_ALL, {
      page: 1,
      limit: 200,
      filters: {
        "model": {
          modelName: modelName
        }
      },
      include: {
        model: { select: { id: true, modelName: true } },
        make: { select: { id: true, nameCode: true } },
        details: {
          where: {
            OR: [
              { everyRunKm: { lte: kmRun, gt: 0 } },
              periodFilter
            ]
          },
          select: {
            id: true,
            everyRunKm: true,
            periodDays: true,
            mandatory: true,
            workItem: {
              select: {
                id: true,
                nameCode: true,
                itemId: true,
                uom: true
              }
            },
            workGroup: {
              select: {
                id: true,
                itemWorkSubGroup: {
                  select: { id: true, codeValue: true }
                }
              }
            }
          }
        }
      }
    });
  }

  /**
   * Fetch the most recent closed job sheet for a given vehicle number
   * to retrieve the last actualCompletionDate for period-based PM due checking.
   */
  getLastClosedJobSheetByVehicle(vehicleNumber: string): Observable<any> {
    return this.apiClient.post<any>(JOB_SHEET_MANAGMENT_ENDPOINTS.GET_ALL, {
      page: 1,
      limit: 1,
      sortBy: 'actualCompletionDate',
      sortOrder: 'desc',
      filters: {
        vehicleNumber: vehicleNumber,
        actualCompletionDate: { not: null }
      }
    });
  }

  /**
   * Fetch previous work done (workItem entries) for a specific vehicle and work item.
   */
  getPreviousWorkDone(workItemId: string | string[], vehicleNumber: string, limit = 1): Observable<any> {
    const workItemFilter = Array.isArray(workItemId) ? { in: workItemId } : workItemId;
    return this.apiClient.post<any>(JOB_SHEET_DETAIL_ENDPOINTS.GET_ALL, {
      page: 1,
      limit: limit,
      sortBy: 'currentDate',
      sortOrder: 'desc',
      select: {
        id: true,
        jobSheetId: true,
        kmReading: true,
        currentDate: true,
        jobSheet: {
          select: {
            jobSheetNumber: true
          }
        },
        workItem: {
          select: {
            id: true,
            nameCode: true
          }
        }
      },
      filters: {
        vehicleNumber: vehicleNumber,
        workItemId: workItemFilter
      }
    });
  }




  // ── Last KM from previous Job Sheet ───────────────────────────────────────
  // Fetches the most recent closed job sheet for the vehicle to get last currentKm
  getLastJobSheetKm(vehicleId: string): Observable<any> {
    return this.apiClient.post<any>(JOB_SHEET_MANAGMENT_ENDPOINTS.GET_ALL, {
      page: 1,
      limit: 1,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      filters: { vehicleId: { equals: vehicleId } }
    });
  }

  // ── Previous Closed Job Sheet ──────────────────────────────────────────────
  // Fetches the previous closed job sheet by vehicle number to get kmRun
  getPreviousClosedJobSheet(vehicleId: string): Observable<any> {
    return this.apiClient.post<any>(JOB_SHEET_DETAIL_ENDPOINTS.GET_ALL, {
      page: 1,
      limit: 1,
      sortBy: 'currentDate',
      sortOrder: 'desc',
      select: {
        jobSheetId: true,
        jobSheet: {
          select: {
            jobSheetNumber: true
          }
        },
        kmReading: true,
        currentDate: true
      },
      filters: {
        vehicleId: vehicleId
      }
    });
  }



  // ── Vehicle Types ──────────────────────────────────────────────────────────

  getVehicleTypes(): Observable<any> {
    return this.apiClient.post<any>(VEHICLE_TYPE_ENDPOINTS.GET_ALL, {
      page: 1, limit: 200, sortBy: 'vehicleType', sortOrder: 'asc'
    });
  }

  // ── Employee/user Role Lookups ───────────────────────────────────────────
  searchEmployeesByRole(roleName: string, branchId?: string): Observable<any> {
    const payload: any = {
      page: 1,
      limit: 100,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      "select": {
        "id": true,
        "name": true,
        "nameCode": true
      },
      filters: {
        userCompany: {
          some: {
            userRole: {
              some: {
                role: {
                  roleName: { equals: roleName }
                }
              }
            }
          }
        }
      }
    };
    if (branchId) {
      payload.filters.userCompany.some.userBranch = {
        some: {
          branchId: { equals: branchId }
        }
      };
    }
    return this.apiClient.post<any>(USER_ENDPOINTS.GET_ALL, payload);
  }

  getVehicleDailyKilometer(vehicleNumber: string, date?: string | null): Observable<any> {
    const filters: any = {
      vehicleNumber: vehicleNumber
    };
    if (date) {
      filters.date = { lte: date };
    }
    return this.apiClient.post<any>(VEHICLE_DAILY_KILOMETER_ENDPOINTS.GET_ALL, {
      page: 1,
      limit: 1,
      sortBy: 'date',
      sortOrder: 'desc',
      filters: filters
    });
  }

  // ── Job Sheet Types ────────────────────────────────────────────────────────
  getJobSheetTypes(): Observable<any> {
    return this.apiClient.post<any>(QUICK_CODE_ENDPOINTS.GET_ALL, {
      sortBy: 'codeValue',
      sortOrder: 'asc',
      filters: { codeType: 'JobSheetType' }
    });
  }

  getMechanicWorkGroups(): Observable<any> {
    return this.apiClient.post<any>('itemWorkSubGroup/search-itemWorkSubGroup', {
      page: 0,
      limit: 25,
      select: {
        id: true,
        itemWorkGroupMasterId: true,
        itemWorkSubGroup: {
          select: {
            id: true,
            codeType: true,
            codeValue: true
          }
        }
      },
      filters: {
        itemWorkGroupMaster: {
          itemWorkGroup: {
            codeValue: "Fleet Maintenance"
          }
        }
      }
    });
  }

  getMaintenanceItems(): Observable<any> {
    return this.apiClient.post<any>(ITEM_ENDPOINTS.GET_ALL, {
      page: 1,
      limit: 500,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      select: {
        id: true,
        nameCode: true
      },
    });
  }

  getItemsByWorkGroup(workGroupId: string, search: string = ''): Observable<any> {
    const payload: any = {
      page: 1,
      limit: 100,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      select: {
        id: true,
        nameCode: true
      },
      filters: {
        workSubGroupId: { equals: workGroupId },
        goodsService: {
          codeValue: 'Services'
        }
      }
    };
    if (search) {
      payload.filters.nameCode = { contains: search };
    }
    return this.apiClient.post<any>(ITEM_ENDPOINTS.GET_ALL, payload);
  }

  // ── Mechanic Lookups ───────────────────────────────────────────────────────
  searchMechanics(workSubGroupId: string, search: string = ''): Observable<any> {
    const payload: any = {
      page: 1,
      limit: 100,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      include: {
        mechanicType: { select: { codeValue: true } },
        skillMatrix: {
          select: {
            workSubGroupId: true,
            workSubGroup: {
              select: {
                itemWorkSubGroupId: true,
                itemWorkSubGroup: {
                  select: { codeValue: true }
                }
              }
            },
            skillLevel: { select: { codeValue: true } },
            "fromDate": true,
            "toDate": true
          }
        }
      },
      filters: {}
    };
    if (workSubGroupId) {
      payload.filters["skillMatrix.workSubGroupId"] = workSubGroupId;
    }
    if (search) {
      payload.search = search;
    }
    return this.apiClient.post<any>(MASTER_MECHANIC.GET_ALL, payload);
  }

  // ── Workshop / Vendor Lookups ──────────────────────────────────────────────
  searchWorkshops(search: string = ''): Observable<any> {
    const payload: any = {
      page: 1,
      limit: 100,
      sortBy: 'vendorName',
      sortOrder: 'asc'
    };
    if (search) {
      payload.filters = { vendorName: { contains: search } };
    }
    return this.apiClient.post<any>(VENDOR_ENDPOINTS.GET_ALL, payload);
  }

  // ── On Road Maintenance Lookups ───────────────────────────────────────────
  searchOrms(payload: any): Observable<any> {
    return this.apiClient.post<any>(ORM_FLEET_MAINTENANCE.GET_ALL, payload);
  }

  verifyOrm(ormId: string): Observable<any> {
    return this.apiClient.put<any>(`${ORM_FLEET_MAINTENANCE.VERIFY}/${ormId}`, {});
  }

  searchLocations(payload: any): Observable<any> {
    return this.apiClient.post<any>(LOCATION_ENDPOINTS.GET_ALL, payload);
  }

  // ── Material Requirements Lookups ──────────────────────────────────────────
  getStores(locationId: any, search: string = ''): Observable<any> {
    const locId = locationId && typeof locationId === 'object' ? (locationId.id || locationId.value) : locationId;
    const payload: any = {
      page: 1,
      limit: 25,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      filters: { locationId: locId },
      select: {
        storeName: true,
        id: true,
        contactPerson: { select: { nameCode: true } },
        location: { select: { nameCode: true } }
      }
    };
    if (search) {
      payload.filters.storeName = { contains: search };
    }
    return this.apiClient.post<any>(STORE_ENDPOINTS.GET_ALL, payload);
  }

  getItemGroups(): Observable<any> {
    return this.apiClient.post<any>(ITEM_GROUP_ENDPOINTS.GET_ALL, {
      page: 1,
      limit: 250,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      include: {
        department: { select: { nameCode: true } },
        itemSubGroup: {
          select: {
            ledger: { select: { accountLedgerName: true } },
            itemSubGroupName: true,
            nameCode: true,
            itemSubGroupCode: true
          }
        }
      }
    });
  }

  searchItemGroups(payload: any): Observable<any> {
    return this.apiClient.post<any>(ITEM_GROUP_ENDPOINTS.GET_ALL, payload);
  }

  getItemSubGroups(itemGroupId: string): Observable<any> {
    return this.apiClient.post<any>(ITEM_SUB_GROUP_ENDPOINTS.GET_ALL, {
      page: 1,
      limit: 100,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      select: {
        id: true,
        nameCode: true,
        itemSubGroupName: true
      },
      filters: { itemGroupId }
    });
  }

  getItemsBySubGroup(itemSubGroupId: string, search: string = ''): Observable<any> {
    const payload: any = {
      page: 1,
      limit: 100,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      select: {
        id: true,
        nameCode: true
      },
      filters: { itemSubGroupId }
    };
    if (search) {
      payload.filters.nameCode = { contains: search };
    }
    return this.apiClient.post<any>(ITEM_ENDPOINTS.GET_ALL, payload);
  }

  getOnHandQty(locationId: string, storeId: string, itemId: string, itemSubGroupId?: string, stockStatusId?: string, inventoryStatusId?: string): Observable<any> {
    const filters: any = {
      stockStatus: { code: 'AVL' }
    };
    if (locationId) filters.locationId = locationId;
    if (storeId) filters.storeId = storeId;
    if (itemId) filters.itemId = itemId;
    if (itemSubGroupId) filters.itemSubGroupId = itemSubGroupId;
    if (stockStatusId) filters.stockStatusId = stockStatusId;
    if (inventoryStatusId) {
      filters.inventoryStatusId = inventoryStatusId;
    } else {
      filters.inventoryStatus = { code: 'NEW' };
    }

    return this.apiClient.post<any>(ON_HAND_INVENTORY_ENDPOINTS.GET_ALL, {
      page: 1,
      limit: 25,
      sortBy: 'locationId',
      sortOrder: 'desc',
      select: {
        id: true,
        item: {
          select: {
            nameCode: true,
            id: true,
            itemId: true
          }
        },
        stockQty: true,
        uom: true,
        stockStatus: {
          select: {
            id: true,
            nameCode: true
          }
        },
        inventoryStatus: {
          select: {
            id: true,
            nameCode: true
          }
        },
        totalValue: true,
        onHandInventoryLot: {
          select: {
            totalValue: true
          }
        }
      },
      filters
    });
  }

  getUomOptions(): Observable<any> {
    return this.apiClient.post<any>(QUICK_CODE_ENDPOINTS.GET_ALL, {
      filters: { codeType: 'UOM' },
      sortBy: 'codeValue',
      sortOrder: 'asc'
    });
  }

  getWorkWorkShop(payload: any): Observable<any> {
    return this.apiClient.post<any>(VENDOR_ENDPOINTS.GET_ALL, payload);
  }

  searchWorkItems(payload: any): Observable<any> {
    return this.apiClient.post<any>(JOB_SHEET_DETAIL_ENDPOINTS.GET_ALL, payload);
  }

  getActiveToolsByVehicle(vehicleId: string): Observable<any> {
    return this.apiClient.post<any>(VEHICLE_TOOLS.GET_ALL_ACTIVE_TOOLS, { vehicleId });
  }

  verifyTools(payload: {
    jobSheetId: string;
    vehicleId: string;
    verifications: Array<{
      itemId: string;
      isVerified?: boolean;
      verificationStatus: string;
      currentQty?: number;
      qty?: number;
      serialNo?: string | null;
    }>;
  }): Observable<any> {
    return this.apiClient.post<any>(VEHICLE_TOOLS.VERIFY_TOOLS, payload);
  }
}
