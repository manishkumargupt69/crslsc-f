import { Injectable, inject } from '@angular/core';
import { forkJoin, of, Observable } from 'rxjs';
import { map, catchError, switchMap, shareReplay } from 'rxjs/operators';
import { JobSheetFormService } from '../job-sheet-form.service';
import { formatToISODate } from './job-sheet-utils';

import type {
  DropdownOption,
  JobSheetPayload,
  JobSheetToolPayload,
  PreventiveMaintenanceItem,
  MechanicRequirementItem
} from './job-sheet.interfaces';

export type VehicleDropdowType = DropdownOption & {
  vehicleType?: string;
  vehicleNo?: string;
  vehicleModel?: string;
  vehicleOwnerId?: string;
  vehicleOwnerName?: string;
  initialKilometer?: number | null;
  driver?: any;
  vehicle?: any;
}

@Injectable({
  providedIn: 'root'
})
export class JobSheetFacadeService {
  private jobSheetService = inject(JobSheetFormService);

  /** Cached role name observables — fetched once and replayed to all subscribers. */
  private readonly hubSupervisorRole$ = this.jobSheetService.getProcessLevel('Fleet-Maintenance-Supervisor-Role').pipe(
    map(res => {
      const data = res?.data?.data || [];
      return data[0]?.parameterValue || '';
    }),
    catchError(() => of('')),
    shareReplay(1)
  );

  private readonly tyreSupervisorRole$ = this.jobSheetService.getProcessLevel('Tyre-Supervisor-Role').pipe(
    map(res => {
      const data = res?.data?.data || [];
      return data[0]?.parameterValue || 'Tyre Supervisor';
    }),
    catchError(() => of('Tyre Supervisor')),
    shareReplay(1)
  );

  loadLocalLocations(): DropdownOption[] {
    try {
      const loginInfoStr = localStorage.getItem('loginInfo');
      if (loginInfoStr) {
        const loginInfo = JSON.parse(loginInfoStr);
        const userCompany = loginInfo?.userData?.userCompany || [];
        const options: DropdownOption[] = [];

        userCompany.forEach((companyItem: any) => {
          const companyName = companyItem.company?.name || '';
          const userBranches = companyItem.userBranch || [];
          userBranches.forEach((ub: any) => {
            const branch = ub.branch || {};
            const branchName = branch.nameCode || branch.name || branch.branchCode || `Branch ${ub.branchId}`;
            const label = companyName ? `${branchName} (${companyName})` : branchName;
            options.push({
              label: label,
              value: ub.branchId,
              companyId: branch.companyId || companyItem.companyId || companyItem.company?.id || null
            });
          });
        });

        const seen = new Set();
        return options.filter(opt => {
          if (seen.has(opt.value)) {
            return false;
          }
          seen.add(opt.value);
          return true;
        });
      }
    } catch (e) {
      console.error('Error loading locations from loginInfo localStorage:', e);
    }
    return [];
  }

  searchLocations(query?: string, locationId?: string): Observable<DropdownOption[]> {
    const filters: any = {};
    if (query) {
      filters.nameCode = { contains: query };
    }
    if (locationId) {
      filters.id = { equals: locationId };
    }
    return this.jobSheetService.searchLocations({
      page: 1,
      limit: 100,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      filters,
      select: {
        id: true,
        nameCode: true,
        branchStatus: {
          select: { codeValue: true }
        },
        branchTypes: {
          include: {
            type: { select: { codeValue: true } }
          }
        },
        postalCode: { select: { code: true } },
        state: { select: { nameCode: true } },
        city: { select: { name: true } },
        branchManager: { select: { nameCode: true } },
        zone: { select: { nameCode: true } }
      }
    }).pipe(
      map(res => {
        const data = res?.data?.data || [];
        return data.map((item: any) => ({
          label: item.nameCode || item.branchName || item.name || 'Unknown Location',
          value: item.id,
          companyId: item.companyId || null
        }));
      }),
      catchError(() => of([]))
    );
  }

  getSupervisors(branchId?: string): Observable<DropdownOption[]> {
    return this.hubSupervisorRole$.pipe(
      switchMap(roleName => this.jobSheetService.searchEmployeesByRole(roleName, branchId)),
      map(res => {
        const data = res?.data?.data || [];
        return data.map((item: any) => ({
          label: item.nameCode || item.name || 'Unknown',
          value: item.id,
          name: item.name || item.nameCode || ''
        }));
      }),
      catchError(() => of([]))
    );
  }

  getTyreSupervisors(branchId?: string): Observable<DropdownOption[]> {
    return this.tyreSupervisorRole$.pipe(
      switchMap(roleName => this.jobSheetService.searchEmployeesByRole(roleName, branchId)),
      map(res => {
        const data = res?.data?.data || [];
        return data.map((item: any) => ({
          label: item.nameCode || item.name || 'Unknown',
          value: item.id
        }));
      }),
      catchError(() => of([]))
    );
  }

  loadAllLookups(companyId?: string): Observable<{
    locations: DropdownOption[];
    jobSheetTypes: DropdownOption[];
    vehicles: VehicleDropdowType[];
    supervisors: DropdownOption[];
    tyreSupervisors: DropdownOption[];
    workItems: DropdownOption[];
  }> {
    const locations$ = this.searchLocations();

    const jobSheetTypes$ = this.jobSheetService.getJobSheetTypes().pipe(
      map(res => {
        const data = res?.data?.data || [];
        return data.map((item: any) => ({
          label: item.codeValue,
          value: item.id,
          typeCode: item.codeValue
        }));
      }),
      catchError(() => of([]))
    );

    const vehicles$ = this.jobSheetService.searchVehicles().pipe(
      map(res => {
        const data = res?.data?.data || [];
        return data.map((item: any) => ({
          ...item,
          label: item.vehicleNumber || 'Unknown Vehicle',
          value: item.id,
          vehicle: item
        }));
      }),
      catchError(() => of([]))
    );

    const supervisors$ = this.getSupervisors(companyId);

    const tyreSupervisors$ = this.getTyreSupervisors(companyId);

    // Load maintenance items for the manual PM row's workItemId dropdown
    const workItems$ = this.jobSheetService.getMaintenanceItems().pipe(
      map(res => {
        const data = res?.data?.data || [];
        return data.map((item: any) => ({
          label: item.nameCode || item.itemName || item.itemCode || 'Unknown',
          value: item.id,
          workSubGroupId: item.workSubGroupId
        }));
      }),
      catchError(() => of([]))
    );

    return forkJoin({
      locations: locations$,
      jobSheetTypes: jobSheetTypes$,
      vehicles: vehicles$,
      supervisors: supervisors$,
      tyreSupervisors: tyreSupervisors$,
      workItems: workItems$
    });
  }

  getMechanicWorkGroups(): Observable<DropdownOption[]> {
    return this.jobSheetService.getMechanicWorkGroups().pipe(
      map(res => {
        const data = res?.data?.data || [];
        return data.map((item: any) => ({
          label: item.itemWorkSubGroup?.codeValue || item.codeValue,
          value: item.id
        }));
      }),
      catchError(() => of([]))
    );
  }

  searchVehicles(query?: string): Observable<VehicleDropdowType[]> {
    return this.jobSheetService.searchVehicles(query).pipe(
      map(res => {
        const data = res?.data?.data || [];
        return data.map((item: any) => ({
          ...item,
          label: item.vehicleNumber || 'Unknown Vehicle',
          value: item.id,
          vehicle: item
        }));
      }),
      catchError(() => of([]))
    );
  }

  searchVehicleDetails(vehicleNumber: string): Observable<{ initialKm: number | null; purchaseDate: string | null; registrationDate: string | null } | null> {
    if (!vehicleNumber) return of(null);
    return this.jobSheetService.searchVehicleDetails(vehicleNumber).pipe(
      map(res => {
        const list = res?.data?.data || res?.data || [];
        const found = Array.isArray(list) ? (list.find((v: any) => v.vehicleNumber === vehicleNumber) || list[0]) : null;
        if (found) {
          return {
            initialKm: (found.initialKm !== undefined && found.initialKm !== null) ? Number(found.initialKm) : null,
            purchaseDate: found.purchaseDate || null,
            registrationDate: found.registrationDate || null
          };
        }
        return null;
      }),
      catchError(() => of(null))
    );
  }

  getLastTripSheetForVehicle(vehicleNumber: string): Observable<any> {
    return this.jobSheetService.getLastTripSheetForVehicle(vehicleNumber).pipe(
      map(res => {
        const arr = res?.data?.data || [];
        return arr[0] || null;
      }),
      catchError(() => of(null))
    );
  }

  getJobSheetDetail(id: string): Observable<any> {
    return this.jobSheetService.getJobSheetDetail(id).pipe(
      map(res => res?.data?.data || res?.data?.data || res || {})
    );
  }

  getPreviousClosedJobSheet(vehicleId: string): Observable<any> {
    return this.jobSheetService.getPreviousClosedJobSheet(vehicleId).pipe(
      map(res => res?.data?.data || [])
    );
  }

  addJobSheet(payload: any): Observable<any> {
    return this.jobSheetService.addJobSheet(payload);
  }

  updateJobSheet(id: string, payload: any): Observable<any> {
    return this.jobSheetService.updateJobSheet(id, payload);
  }

  getStep1Payload(
    formVal: any,
    initialValue: any,
    locationName: string,
    locationOptions: DropdownOption[],
    jobSheetTypeOptions: DropdownOption[],
    vehicleNumber: string,
    kmRun: number,
    lastKm: number,
    supervisorName?: string
  ): Partial<JobSheetPayload> | null {
    const rawVehicleId = formVal.basic_info?.vehicleId;
    const vehicleId = rawVehicleId && typeof rawVehicleId === 'object' ? rawVehicleId.value : rawVehicleId;

    // Resolve locationName from options if not already set
    const locId = formVal.basic_info?.locationId;
    const resolvedLocationName = locationName ||
      locationOptions.find(o => o.value === locId)?.label || '';

    // Resolve typeId and jobSheetType (codeValue) from selected option
    const selectedTypeOpt = (jobSheetTypeOptions as any[]).find(
      o => o.value === formVal.basic_info?.typeId
    );
    const typeId = selectedTypeOpt?.value || formVal.basic_info?.typeId || null;

    const { driverCode, ...basicInfo } = formVal.basic_info;
    const currentKm = Number(formVal.basic_info?.kmReading || 0);
    const addKmRun = Number(formVal.basic_info?.addKmRun || 0);
    const totalKm = currentKm + addKmRun;

    return {
      ...initialValue,
      ...basicInfo,
      kmReading: totalKm,
      vehicleInDate: formatToISODate(basicInfo.vehicleInDate),
      expectedCompletionDate: formatToISODate(basicInfo.expectedCompletionDate),
      vehicleId,
      locationName: resolvedLocationName,
      vehicleNumber,
      typeId,
      kmRun,
      prevKmReading: lastKm,
      supervisorName
    };
  }

  getStep2Payload(formVal: any, initialValue: any): Partial<JobSheetPayload> | null {
    const complaints = formVal.step_complaints?.driverComplaints || [];
    const formattedComplaints = complaints.map((c: any) => {
      const { audioBlob, audioUrl, documentBlob, documentUrl, ...rest } = c;
      return {
        ...rest,
        complaintDate: formatToISODate(c.complaintDate)
      };
    });

    return {
      ...initialValue,
      driverComplaints: formattedComplaints
    };
  }

  /**
   * Load preventive schedule items for a vehicle model name.
   * @deprecated Use getPreventiveWorkItems instead.
   */
  getPreventiveScheduleForVehicle(modelName: string, kmRun: number = 0, calculatedDays: number | null = null): Observable<any[]> {
    return this.jobSheetService.getPreventiveScheduleByModelId(modelName, kmRun, calculatedDays).pipe(
      map(res => res?.data?.data || []),
      catchError(() => of([]))
    );
  }

  /**
   * Fetch preventive work items directly from the new PREVENTIVE_WORK_ITEMS API.
   * Returns the data array from data.data.
   */
  getPreventiveWorkItems(vehicleId: string, currentKm: number, currentDate: string): Observable<any[]> {
    return this.jobSheetService.getPreventiveWorkItems(vehicleId, currentKm, currentDate).pipe(
      map(res => res?.data?.data || []),
      catchError(() => of([]))
    );
  }

  /**
   * Fetch previous work done (workItem entries) for a specific vehicle and work item.
   */
  getPreviousWorkDone(workItemId: string | string[], vehicleNumber: string, limit = 1): Observable<any[]> {
    return this.jobSheetService.getPreviousWorkDone(workItemId, vehicleNumber, limit).pipe(
      map(res => res?.data?.data || []),
      catchError(() => of([]))
    );
  }


  getItemsByWorkGroup(workGroupId: string, search: string = ''): Observable<DropdownOption[]> {
    return this.jobSheetService.getItemsByWorkGroup(workGroupId, search).pipe(
      map(res => {
        const data = res?.data?.data || [];
        return data.map((item: any) => ({
          label: item.nameCode || item.itemName || item.itemCode || 'Unknown',
          value: item.id
        }));
      }),
      catchError(() => of([]))
    );
  }

  searchMechanics(workSubGroupId: string, search: string = ''): Observable<DropdownOption[]> {
    return this.jobSheetService.searchMechanics(workSubGroupId, search).pipe(
      map(res => {
        const data = res?.data?.data || [];
        return data.map((item: any) => {
          const matchSkill = (item.skillMatrix || []).find((s: any) =>
            s.workSubGroupId === workSubGroupId ||
            s.workSubGroup?.itemWorkSubGroupId === workSubGroupId ||
            s.workSubGroup?.id === workSubGroupId
          ) || item.skillMatrix?.[0];

          const skillLevel = matchSkill?.skillLevel?.codeValue || (typeof matchSkill?.skillLevel === 'string' ? matchSkill?.skillLevel : '') || '';
          const baseName = item.name || item.nameCode || 'Unknown';
          const label = skillLevel ? `${baseName} (${skillLevel})` : baseName;

          return {
            label,
            value: item.id,
            data: item,
            skillLevel,
            fromDate: matchSkill?.fromDate || null,
            toDate: matchSkill?.toDate || null
          };
        });
      }),
      catchError(() => of([]))
    );
  }

  getStep3Payload(formVal: any, initialValue: any): Partial<JobSheetPayload> | null {
    const pmItems: PreventiveMaintenanceItem[] = formVal.step_preventive?.preventiveMaintenances || [];
    const formattedItems = pmItems.map((item: PreventiveMaintenanceItem, idx: number) => ({
      id: item.id,
      lineNo: idx + 1,
      selected: item.selected,
      additional: item.additional,
      isPreventive: item.isPreventive ?? false,
      isRemoved: item.isRemoved ?? false,
      isDriverComplaint: item.isDriverComplaint ?? false,
      reason: item.reason || null,
      scheduleDetailId: item.scheduleDetailId,
      workGroupId: item.workGroupId,
      workItemId: item.workItemId,
      lastJobDate: item.lastJobDate,
      lastJobKmRun: item.lastJobKmRun,
      dueKm: item.dueKm,
      dueDate: item.dueDate,
      overdueKm: item.overdueKm,
      overdueDays: item.overdueDays,
      remarks: item.remarks,
      mandatory: item.mandatory,
      uniqueId: item.uniqueId,
      mechanics: (item as any).mechanics?.map((mat: any) => ({
        id: mat.id || null,
        mechanicId: mat.mechanicId,
        name: mat.name,
        email: mat.email,
        phone: mat.phone,
        mechanicType: mat.mechanicType,
        skillLevel: mat.skillLevel || null,
        fromDate: mat.fromDate || null,
        toDate: mat.toDate || null,
        workSubGroupId: mat.workSubGroupId,
        workSubGroupName: mat.workSubGroupName,
        workItemId: mat.workItemId || ""
      })) || []
    }));

    return {
      preventiveMaintenances: formattedItems
    };
  }

  getOrmsForVehicle(vehicleId: string, prevCompletionDate?: string | null): Observable<any[]> {
    const presentDay = new Date().toISOString();
    const filters: any = {
      vehicleId: { equals: vehicleId }
    };

    if (prevCompletionDate) {
      filters.ormDate = {
        gte: formatToISODate(prevCompletionDate),
        lte: presentDay
      };
    } else {
      filters.ormDate = {
        lte: presentDay
      };
    }
    filters.status = {
      codeValue: "Approved"
    }

    const payload = {
      page: 1,
      limit: 100,
      sortBy: 'ormDate',
      sortOrder: 'desc',
      filters,
      include: {
        status: {
          select: {
            codeValue: true
          }
        },
        parts: {
          select: {
            itemGroup: { select: { nameCode: true } },
            itemWorkSubGroup: true,
            item: { select: { nameCode: true } },
            qty: true,
            oldPartsRequired: true
          }
        },
        attachments: true,
        ormNature: {
          select: {
            codeValue: true
          }
        },
        ormType: {
          select: {
            codeValue: true
          }
        },
        vehicle: {
          select: {
            vehicleNumber: true,
            ownershipType: true
          }
        },
        workGroup: {
          select: {
            itemWorkSubGroup: {
              select: {
                codeValue: true
              }
            }
          }
        },
        maintenanceSupervisor: {
          select: {
            nameCode: true,
            name: true
          }
        }
      }
    };

    return this.jobSheetService.searchOrms(payload).pipe(
      map(res => res?.data?.data || [])
    );
  }

  verifyOrm(ormId: string): Observable<any> {
    return this.jobSheetService.verifyOrm(ormId).pipe(
      map(res => res?.data?.orm || res?.data || res || {})
    );
  }

  getStores(locationId: string, search: string = ''): Observable<any> {
    return this.jobSheetService.getStores(locationId, search);
  }

  getItemGroups(): Observable<any> {
    return this.jobSheetService.getItemGroups();
  }

  getItemSubGroups(itemGroupId: string): Observable<any> {
    return this.jobSheetService.getItemSubGroups(itemGroupId);
  }

  getItemsBySubGroup(itemSubGroupId: string, search: string = ''): Observable<DropdownOption[]> {
    return this.jobSheetService.getItemsBySubGroup(itemSubGroupId, search).pipe(
      map(res => {
        const data = res?.data?.data || [];
        return data.map((item: any) => ({
          label: item.nameCode || item.itemName || item.itemCode || 'Unknown',
          value: item.id,
          fullData: item
        }));
      }),
      catchError(() => of([]))
    );
  }

  getOnHandQty(locationId: string, storeId: string, itemId: string, itemSubGroupId?: string, stockStatusId?: string, inventoryStatusId?: string): Observable<any> {
    return this.jobSheetService.getOnHandQty(locationId, storeId, itemId, itemSubGroupId, stockStatusId, inventoryStatusId);
  }

  getUomOptions(): Observable<DropdownOption[]> {
    return this.jobSheetService.getUomOptions().pipe(
      map(res => {
        const data = res?.data?.data || [];
        return data.map((item: any) => ({
          label: item.codeValue,
          value: item.id
        }));
      }),
      catchError(() => of([]))
    );
  }

  getWorkWorkShop(search: string = ''): Observable<DropdownOption[]> {
    const payload: any = {
      page: 1,
      limit: 25,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      select: {
        id: true,
        nameCode: true
      }
    };
    if (search) {
      payload.filters = {
        nameCode: { contains: search }
      };
    }
    return this.jobSheetService.getWorkWorkShop(payload).pipe(
      map(res => {
        const data = res?.data?.data || [];
        return data.map((item: any) => ({
          label: item.nameCode || 'Unknown',
          value: item.id
        }));
      }),
      catchError(() => of([]))
    );
  }

  getStepMaterialPayload(formVal: any, initialValue: any): Partial<JobSheetPayload> | null {
    const materials = formVal.step_material?.materials || [];
    const storeId = formVal.basic_info?.storeId;
    const formattedMaterials = materials.map((mat: any, index: number) => {
      const singleVal = Number(mat.singleValue) || 0;
      const qty = mat.approvedQty ? Number(mat.approvedQty) : (Number(mat.requiredQty) || 0);
      const approxTotalVal = (mat.approxTotalAmount != null && Number(mat.approxTotalAmount) > 0)
        ? Number(mat.approxTotalAmount)
        : ((singleVal > 0 && qty > 0) ? (singleVal * qty) : 0);

      return {
        id: mat.id || null,
        storeId: storeId,
        lineNo: index + 1,
        itemGroupId: mat.itemGroupId,
        itemSubGroupId: mat.itemSubGroupId,
        itemId: mat.itemCode,
        stockStatusId: mat.stockStatusId || mat.stock_status || null,
        inventoryStatusId: mat.inventoryStatusId || mat.inventory_status || null,
        availableQty: mat.availableQty,
        requiredQty: mat.requiredQty,
        issuedQty: mat.issuedQty,
        pendingQty: mat.pendingQty,
        approvedQty: mat.approvedQty,
        consumedQty: mat.consumedQty,
        remarks: mat.remarks || '',
        make: mat.make || '',
        model: mat.model || '',
        uom: mat.uom || mat.uomName || '',
        approxTotalAmount: approxTotalVal
      };
    });

    return {
      ...initialValue,
      storeId,
      materialRequirements: formattedMaterials
    };
  }

  getVehicleDailyKilometer(vehicleNumber: string, date?: string | null): Observable<any> {
    return this.jobSheetService.getVehicleDailyKilometer(vehicleNumber, date);
  }

  getHubSupervisorRole(): Observable<string> {
    return this.hubSupervisorRole$;
  }

  getTyreSupervisorRole(): Observable<string> {
    return this.tyreSupervisorRole$;
  }

  getMaintenanceItems(): Observable<DropdownOption[]> {
    return this.jobSheetService.getMaintenanceItems().pipe(
      map(res => {
        const data = res?.data?.data || [];
        return data.map((item: any) => ({
          label: item.nameCode || item.itemName || item.itemCode || 'Unknown',
          value: item.id,
          workSubGroupId: item.workSubGroupId
        }));
      }),
      catchError(() => of([]))
    );
  }

  getProcessLevel(parameterName: string): Observable<any> {
    return this.jobSheetService.getProcessLevel(parameterName);
  }

  searchItemGroups(payload: any): Observable<any> {
    return this.jobSheetService.searchItemGroups(payload);
  }

  getActiveToolsByVehicle(vehicleId: string): Observable<any[]> {
    return this.jobSheetService.getActiveToolsByVehicle(vehicleId).pipe(
      map((res: any) => res?.data?.data || res?.data || []),
      catchError(() => of([]))
    );
  }

  getAvailableSerials(tool: any): string[] {
    if (!tool) return [];
    if (Array.isArray(tool.serialNos) && tool.serialNos.length > 0) {
      return tool.serialNos.map((s: any) => String(s).trim()).filter(Boolean);
    }
    const raw = tool.serialNo || tool.serialNumber;
    if (!raw) return [];
    if (typeof raw === 'string') {
      return raw.split(',').map((s: string) => s.trim()).filter(Boolean);
    }
    return [String(raw)];
  }

  getStepToolsPayload(toolsList: any[]): { tools: JobSheetToolPayload[] } {
    const tools: JobSheetToolPayload[] = [];
    for (const tool of (toolsList || [])) {
      const histories = Array.isArray(tool.verificationHistories)
        ? tool.verificationHistories
        : (Array.isArray(tool.vehicleTool?.verificationHistories)
          ? tool.vehicleTool.verificationHistories
          : (Array.isArray(tool.verifications) ? tool.verifications : []));
      let latestHistory: any = null;
      if (histories.length > 0) {
        latestHistory = [...histories].sort((a: any, b: any) => {
          const timeA = new Date(a.verifiedAt || a.createdAt || 0).getTime();
          const timeB = new Date(b.verifiedAt || b.createdAt || 0).getTime();
          return timeB - timeA;
        })[0];
      }
      const totalQty = latestHistory?.issueQty ?? tool.issueQty ?? tool.issuedQty ?? tool.vehicleTool?.quantity ?? tool.qty ?? tool.quantity ?? 1;
      const currentQty = tool.currentQty !== undefined && tool.currentQty !== null
        ? Number(tool.currentQty)
        : (latestHistory?.quantity !== undefined && latestHistory.quantity !== null
          ? Number(latestHistory.quantity)
          : (tool.quantity !== undefined && tool.quantity !== null && (tool.isVerified || latestHistory?.isVerified)
            ? Number(tool.quantity)
            : (tool.isVerified || latestHistory?.isVerified ? ((tool.verificationStatus || latestHistory?.verificationStatus) === 'Missing' ? 0 : Number(totalQty)) : Number(totalQty))));
      const uom = tool.uom || tool.item?.uom || '';
      const availableSerials = this.getAvailableSerials(tool);
      const selectedSerials = tool.selectedSerialNos && tool.selectedSerialNos.length > 0
        ? tool.selectedSerialNos
        : (currentQty > 0 && availableSerials.length > 0 ? availableSerials.slice(0, currentQty) : []);
      const missingSerials = availableSerials.filter((s: string) => !selectedSerials.includes(s));
      const status = tool.verificationStatus || latestHistory?.verificationStatus || (tool.isVerified || latestHistory?.isVerified ? 'Present' : 'PENDING');
      const isVerified = tool.isVerified !== undefined ? !!tool.isVerified : (latestHistory?.isVerified !== undefined ? !!latestHistory.isVerified : !!(status && status !== 'PENDING'));
      const verifiedAt = tool.verifiedAt || latestHistory?.verifiedAt || (isVerified ? new Date().toISOString() : null);

      if (isVerified && currentQty < totalQty) {
        const missingQty = totalQty - currentQty;
        if (currentQty > 0) {
          tools.push({
            id: tool.id,
            itemId: tool.itemId || tool.item?.id,
            itemSubGroupId: tool.itemSubGroupId || tool.itemSubGroup?.id,
            itemGroupId: tool.itemGroupId || tool.itemGroup?.id,
            serialNo: selectedSerials.length > 0 ? selectedSerials.join(', ') : (tool.serialNo ?? tool.serialNumber ?? null),
            quantity: currentQty,
            issueQty: totalQty,
            qty: totalQty,
            currentQty,
            uom,
            isVerified: true,
            verificationStatus: status === 'Missing' ? 'Present' : status,
            verifiedAt
          });
        }
        tools.push({
          id: undefined,
          itemId: tool.itemId || tool.item?.id,
          itemSubGroupId: tool.itemSubGroupId || tool.itemSubGroup?.id,
          itemGroupId: tool.itemGroupId || tool.itemGroup?.id,
          serialNo: missingSerials.length > 0 ? missingSerials.join(', ') : null,
          quantity: missingQty,
          issueQty: totalQty,
          qty: totalQty,
          currentQty: 0,
          uom,
          isVerified: true,
          verificationStatus: 'Missing',
          verifiedAt
        });
      } else {
        tools.push({
          id: tool.id,
          itemId: tool.itemId || tool.item?.id,
          itemSubGroupId: tool.itemSubGroupId || tool.itemSubGroup?.id,
          itemGroupId: tool.itemGroupId || tool.itemGroup?.id,
          serialNo: selectedSerials.length > 0 ? selectedSerials.join(', ') : (tool.serialNo ?? tool.serialNumber ?? null),
          quantity: currentQty,
          issueQty: totalQty,
          qty: totalQty,
          currentQty,
          uom,
          isVerified,
          verificationStatus: status,
          verifiedAt
        });
      }
    }
    return { tools };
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
    return this.jobSheetService.verifyTools(payload);
  }
}
