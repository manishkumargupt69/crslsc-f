import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environment/environment';
import { Observable, of } from 'rxjs';
import {
  RFQ_ENDPOINTS, PR_ENDPOINTS, VENDOR_PORTAL_ENDPOINTS, PO_ENDPOINTS, GSRN_ENDPOINTS,
  APPROVAL_ENDPOINTS, VENDOR_TEAMS_ENDPOINTS, VENDOR_EQUIPMENT_ENDPOINTS,
  TYRE_ORDER_TRANSACTION_ENDPOINTS, REPAIR_ORDER_MANAGMENT_ENDPOINTS,
  MATERIAL_REQUEST_ENDPOINTS, SUPPLIER_RETURN_ENDPOINTS, ON_HAND_INVENTORY_ENDPOINTS,
  CUSTOMER_CONTRACT_ENDPOINTS, VENDOR_ENDPOINTS, ORM_FLEET_MAINTENANCE,
  TRIP_ADVANCE_REQUEST_ENDPOINTS, TRIP_EXPENSES_ENDPOINTS, TRIP_ENDPOINTS,
  GATE_PASS_ENDPOINTS, JOB_SHEET_MANAGMENT_ENDPOINTS
} from '@/apiEndPoint';

@Injectable({
  providedIn: 'root'
})
export class ProcurementService {
  sendToVendor(rfqId: string, payload: { vendorIds: string[] }): Observable<any> {
    return this.http.put(`${environment.baseUrls.api}${RFQ_ENDPOINTS['SEND_VENDOR']}/${rfqId}`, payload);
  }
  constructor(private http: HttpClient) { }
  // Prerequisition Requisition
  getPurchaseRequisition(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${PR_ENDPOINTS['GET_ALL']}`, payload);
  }
  saveVendorResponse(data: any): Observable<any> {
    return this.http.post<{ status: string; data: any }>(`${environment.baseUrls.api}${PO_ENDPOINTS['ADD']}`, data);
  }
  deletePurchaseRequisition(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>(
      'delete',
      `${environment.baseUrls.api}${PR_ENDPOINTS['DELETE']}`,
      {
        body: { ids }
      }
    );
  }

  updatePurchaseRequisition(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.put<{ status: string; data: any }>(
      `${environment.baseUrls.api}${PR_ENDPOINTS['UPDATE']}/${id}`, data
    );
  }

  detailPurchaseRequisition(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${PR_ENDPOINTS['GET_DETAIL']}/${id}`, data
    );
  }

  addPurchaseRequisition(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${PR_ENDPOINTS['ADD']}`, data
    );
  }

  // RFQ API
  getRfq(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${RFQ_ENDPOINTS['GET_ALL']}`, payload);
  }

  deleteRfq(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>(
      'delete',
      `${environment.baseUrls.api}${RFQ_ENDPOINTS['DELETE']}`,
      {
        body: { ids }
      }
    );
  }

  updateRfq(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.put<{ status: string; data: any }>(
      `${environment.baseUrls.api}${RFQ_ENDPOINTS['UPDATE']}/${id}`, data
    );
  }

  addRfq(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${RFQ_ENDPOINTS['ADD']}`, data
    );
  }

  detailRfq(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${RFQ_ENDPOINTS['GET_DETAIL']}/${id}`, data
    );
  }

  // Po API
  getPo(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${PO_ENDPOINTS['GET_ALL']}`, payload);
  }

  deletePo(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>(
      'delete',
      `${environment.baseUrls.api}${PO_ENDPOINTS['DELETE']}`,
      {
        body: { ids }
      }
    );
  }

  updatePo(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.put<{ status: string; data: any }>(
      `${environment.baseUrls.api}${PO_ENDPOINTS['UPDATE']}/${id}`, data
    );
  }

  addPo(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${PO_ENDPOINTS['ADD']}`, data
    );
  }

  detailPo(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${PO_ENDPOINTS['GET_DETAIL']}/${id}`, data
    );
  }

  getVendorPortal(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${VENDOR_PORTAL_ENDPOINTS['GET_ALL']}`, payload);
  }

  getVehicleBiddingVendorPortal(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${VENDOR_PORTAL_ENDPOINTS['GET_LIST_SUPPLIERS']}`, payload);
  }

  getVehicleBiddingRfqDetails(bidId: string, vendorId: string) {
    return this.http.put(`${environment.baseUrls.api}${VENDOR_PORTAL_ENDPOINTS['GET_DETAILS_SUPPLIERS']}/${bidId}`, { vendorId: vendorId });
  }

  vendorVehicleBiddingShowInterest(tripid: string, payload: { interested: boolean, vendorId: string, items?: any[] }) {
    return this.http.put(`${environment.baseUrls.api}${VENDOR_PORTAL_ENDPOINTS['SHOW_INTEREST_VEHICLE_BIDDING']}/${tripid}`, payload);
  }

  getVendorPortalRfqDetails(rfqId: string, vendorId: string) {
    // Example: /vendorPortal/details-rfq/{rfqId}?vendorId=xxx
    return this.http.get(`${environment.baseUrls.api}vendorPortal/details-rfq/${rfqId}?vendorId=${vendorId}`);
  }

  getScoreRanking(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${VENDOR_PORTAL_ENDPOINTS['GET_SCORED_RANKING']}`, payload);
  }

  //gsrn api
  getGsrn(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${GSRN_ENDPOINTS['GET_ALL']}`, payload);
  }

  deleteGsrn(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>(
      'delete',
      `${environment.baseUrls.api}${GSRN_ENDPOINTS['DELETE']}`,
      {
        body: { ids }
      }
    );
  }

  updateGsrn(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.put<{ status: string; data: any }>(
      `${environment.baseUrls.api}${GSRN_ENDPOINTS['UPDATE']}/${id}`, data
    );
  }

  addGsrn(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${GSRN_ENDPOINTS['ADD']}`, data
    );
  }

  detailGsrn(id: string, payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${GSRN_ENDPOINTS['GET_DETAIL']}/${id}`, payload);
  }

  vendorShowInterest(rfqId: string, payload: { interested: boolean, vendorId: string, items?: any[] }) {
    // Use PUT and include environment.baseUrls.api for consistency
    return this.http.put(`${environment.baseUrls.api}rfq/VendorShowInterest/${rfqId}`, payload);
  }
  // approval
  getApprovalList(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${APPROVAL_ENDPOINTS.GET_ALL}`, payload);
  }
  approveById(id: string, payload: any): Observable<any> {
    return this.http.put(`${environment.baseUrls.api}${APPROVAL_ENDPOINTS.APPROVE}${id}`, payload);
  }
  rejectById(id: string, payload: any): Observable<any> {
    return this.http.put(`${environment.baseUrls.api}${APPROVAL_ENDPOINTS.REJECT}${id}`, payload);
  }

  getDocumentApprovals(docType: string, docId: string): Observable<any> {
    const endpoint = this.resolveDetailEndpoint(docType);
    if (!endpoint || !docId) {
      return of({ status: 'error', message: 'No endpoint or document ID found', data: { data: { approvals: [] } } });
    }
    const payload = { select: { approvals: true } };
    return this.http.post(`${environment.baseUrls.api}${endpoint}/${docId}`, payload);
  }

  resolveDetailEndpoint(docType: string): string | null {
    const cleaned = (docType || '').toLowerCase().replace(/[\s_-]/g, '');
    switch (cleaned) {
      case 'pr':
      case 'purchaserequisition':
        return PR_ENDPOINTS.GET_DETAIL;
      case 'po':
      case 'purchaseorder':
        return PO_ENDPOINTS.GET_DETAIL;
      case 'gsrn':
        return GSRN_ENDPOINTS.GET_DETAIL;
      case 'rfq':
        return RFQ_ENDPOINTS.GET_DETAIL;
      case 'contract':
      case 'customercontract':
        return CUSTOMER_CONTRACT_ENDPOINTS.GET_DETAIL;
      case 'vendor':
        return VENDOR_ENDPOINTS.GET_DETAIL;
      case 'orm':
        return ORM_FLEET_MAINTENANCE.GET_DETAIL;
      case 'tripadvancerequest':
      case 'tripadvance':
      case 'tripadvancerequestst':
        return TRIP_ADVANCE_REQUEST_ENDPOINTS.GET_DETAIL;
      case 'tripexpenserequest':
      case 'tripexpense':
      case 'tripexpenses':
        return TRIP_EXPENSES_ENDPOINTS.GET_DETAIL;
      case 'trip':
        return TRIP_ENDPOINTS.GET_DETAIL;
      case 'gatepass':
        return GATE_PASS_ENDPOINTS.GET_DETAIL;
      case 'tyreorder':
      case 'orderbill':
        return TYRE_ORDER_TRANSACTION_ENDPOINTS.GET_DETAIL;
      case 'repairorder':
        return REPAIR_ORDER_MANAGMENT_ENDPOINTS.GET_DETAIL;
      case 'materialrequest':
      case 'mr':
        return MATERIAL_REQUEST_ENDPOINTS.GET_DETAIL;
      case 'jobsheet':
        return JOB_SHEET_MANAGMENT_ENDPOINTS.GET_DETAIL;
      default:
        return null;
    }
  }

  // team api 
  updateTeam(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.put<{ status: string; data: any }>(
      `${environment.baseUrls.api}${VENDOR_TEAMS_ENDPOINTS['UPDATE']}/${id}`, data
    );
  }

  addTeam(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${VENDOR_TEAMS_ENDPOINTS['ADD']}`, data
    );
  }

  getTeam(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${VENDOR_TEAMS_ENDPOINTS['GET_ALL']}`, payload);
  }

  deleteTeam(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>(
      'delete',
      `${environment.baseUrls.api}${VENDOR_TEAMS_ENDPOINTS['DELETE']}`,
      {
        body: { ids }
      }
    );
  }

  // vendor equipment 
  updateVendorEquipment(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.put<{ status: string; data: any }>(
      `${environment.baseUrls.api}${VENDOR_EQUIPMENT_ENDPOINTS['UPDATE']}/${id}`, data
    );
  }

  addVendorEquipment(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${VENDOR_EQUIPMENT_ENDPOINTS['ADD']}`, data
    );
  }

  getVendorEquipment(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${VENDOR_EQUIPMENT_ENDPOINTS['GET_ALL']}`, payload);
  }

  deleteVendorEquipment(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>(
      'delete',
      `${environment.baseUrls.api}${VENDOR_EQUIPMENT_ENDPOINTS['DELETE']}`,
      {
        body: { ids }
      }
    );
  }

  detailVendorEquipment(id: string, payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${VENDOR_EQUIPMENT_ENDPOINTS['GET_DETAIL']}/${id}`, payload);
  }

  getTyreOrderDetail(id: string, payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${TYRE_ORDER_TRANSACTION_ENDPOINTS.GET_DETAIL}/${id}`, payload);
  }

  getRepairOrderDetail(id: string, payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${REPAIR_ORDER_MANAGMENT_ENDPOINTS.GET_DETAIL}/${id}`, payload);
  }

  // Material Request API
  getMaterialRequest(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${MATERIAL_REQUEST_ENDPOINTS['GET_ALL']}`, payload);
  }

  deleteMaterialRequest(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>(
      'delete',
      `${environment.baseUrls.api}${MATERIAL_REQUEST_ENDPOINTS['DELETE']}`,
      { body: { ids } }
    );
  }

  updateMaterialRequest(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.put<{ status: string; data: any }>(
      `${environment.baseUrls.api}${MATERIAL_REQUEST_ENDPOINTS['UPDATE']}/${id}`, data
    );
  }

  addMaterialRequest(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${MATERIAL_REQUEST_ENDPOINTS['ADD']}`, data
    );
  }

  detailMaterialRequest(id: string, payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${MATERIAL_REQUEST_ENDPOINTS['GET_DETAIL']}/${id}`, payload);
  }

  // Supplier Return API
  getSupplierReturn(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${SUPPLIER_RETURN_ENDPOINTS.GET_ALL}`, payload);
  }

  deleteSupplierReturn(ids: string[]): Observable<{ status: string; data: any }> {
    return this.http.request<{ status: string; data: any }>(
      'delete',
      `${environment.baseUrls.api}${SUPPLIER_RETURN_ENDPOINTS.DELETE}`,
      { body: { ids } }
    );
  }

  updateSupplierReturn(id: string, data: any): Observable<{ status: string; data: any }> {
    return this.http.put<{ status: string; data: any }>(
      `${environment.baseUrls.api}${SUPPLIER_RETURN_ENDPOINTS.UPDATE}/${id}`, data
    );
  }

  addSupplierReturn(data: any): Observable<{ status: string; data: any }> {
    return this.http.post<{ status: string; data: any }>(
      `${environment.baseUrls.api}${SUPPLIER_RETURN_ENDPOINTS.ADD}`, data
    );
  }

  detailSupplierReturn(id: string, payload?: any): Observable<any> {
    const defaultPayload = {
      include: {
        vendor: {
          select: {
            id: true,
            nameCode: true
          }
        },
        branch: {
          select: {
            id: true,
            nameCode: true
          }
        },
        status: {
          select: {
            codeValue: true
          }
        },
        returnDetails: {
          include: {
            gsrn: {
              select: {
                deliveryChallan: true,
                invoice: true,
                gsrnDate: true,
                po: {
                  select: {
                    poNumber: true,
                    poDate: true
                  }
                }
              }
            },
            itemSubGroup: {
              select: {
                nameCode: true
              }
            },
            itemGroup: {
              select: {
                nameCode: true
              }
            },
            returnSerials: {
              select: {
                serialNo: true
              }
            }
          }
        }
      }
    };
    return this.http.post(`${environment.baseUrls.api}${SUPPLIER_RETURN_ENDPOINTS.GET_DETAIL}/${id}`, payload || defaultPayload);
  }

  getOnHandInventory(payload: any): Observable<any> {
    return this.http.post(`${environment.baseUrls.api}${ON_HAND_INVENTORY_ENDPOINTS.GET_ALL}`, payload);
  }

  getOnHandQty(params: {
    locationId?: string | null;
    storeId?: string | null;
    itemId: string;
    itemSubGroupId?: string | null;
    stockStatusId?: string | null;
    inventoryStatusId?: string | null;
  }): Observable<any> {
    const filters: any = {};
    if (params.locationId) filters.locationId = params.locationId;
    if (params.storeId) filters.storeId = params.storeId;
    if (params.itemId) filters.itemId = params.itemId;
    if (params.itemSubGroupId) filters.itemSubGroupId = params.itemSubGroupId;
    if (params.stockStatusId) filters.stockStatusId = params.stockStatusId;
    if (params.inventoryStatusId) filters.inventoryStatusId = params.inventoryStatusId;

    const payload = {
      page: 1,
      limit: 25,
      sortBy: 'locationId',
      sortOrder: 'desc',
      select: {
        id: true,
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
    };
    return this.getOnHandInventory(payload);
  }

  getCombinedOnHandQty(params: {
    locationId?: string | null;
    storeId?: string | null;
    items: Array<{
      itemId: string;
      stockStatusId?: string | null;
      inventoryStatusId?: string | null;
    }>;
  }): Observable<any> {
    const filters: any = {};
    if (params.locationId) filters.locationId = params.locationId;
    if (params.storeId) filters.storeId = params.storeId;

    const orConditions = params.items
      .filter(item => Boolean(item.itemId))
      .map(item => {
        const cond: any = { itemId: item.itemId };
        if (item.stockStatusId) cond.stockStatusId = item.stockStatusId;
        if (item.inventoryStatusId) cond.inventoryStatusId = item.inventoryStatusId;
        return cond;
      });

    if (orConditions.length > 0) {
      filters.OR = orConditions;
    }

    const payload = {
      page: 1,
      limit: Math.max(100, params.items.length * 25),
      sortBy: 'locationId',
      sortOrder: 'desc',
      select: {
        id: true,
        itemId: true,
        stockQty: true,
        uom: true,
        stockStatusId: true,
        inventoryStatusId: true,
        item: {
          select: {
            id: true,
            nameCode: true
          }
        },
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
    };
    return this.getOnHandInventory(payload);
  }
}
