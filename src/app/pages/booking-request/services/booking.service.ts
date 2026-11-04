import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environment/environment';
import { BOOKING_ENDPOINTS, PACKING_MATERIAL_ISSUE_ENDPOINTS, QUICK_CODE_ENDPOINTS } from '../../../apiEndPoint';
import { ApiClientService } from '../../../core/api/api-client.service';

export interface BookingRequest {
  id?: string;
  bookingStatusId?: string;
  pickupDateTime: string;
  rdd: string;
  edd?: string;
  isHazardous: boolean;
  isContracted: boolean;
  isWalkinCustomer: boolean;
  transportServiceTypeId: string;
  riskCoverId: string;
  riskCoverAmount: number;
  customerName: string;
  customerMobile: string;
  customerEmail: string;
  customerAddress: string;
  customerPRNo: string;
  customerPRRef?: string;
  customerId: string;
  customerContractId?: string;
  consignorConsigneeId?: string;
  consignorName: string;
  consignorMobile: string;
  consignorEmail: string;
  consignorAddress: string;
  Charge: ChargeItem[];
  freightCharge: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  taxAmount: number;
  TotalAmount: number;
  instructions: InstructionItem[];
  shipmentDetails: ShipmentDetailItem[];
  invoice: InvoiceItem[];
  isGCGenerated: boolean;
  BookingService: string;
}

export interface ChargeItem {
  chargeTypeId: string;
  chargeRate: number;
  chargeValue: number;
}

export interface InstructionItem {
  instructionTypeId: string;
  name: string;
  description: string;
}

export interface ShipmentDetailItem {
  articleId: string;
  packingTypeId: string;
  quantity: number;
  weight: number;
  volume: number;
  material: string;
  isHazardous: boolean;
  isTempControlled: boolean;
  goodsValue: number;
  hsnCode: string;
}

export interface InvoiceItem {
  invoiceNumber: string;
  invoiceDate: string;
  value: number;
  eWaybill: string;
  expiryDate: string;
}

export interface BookingResponse {
  [x: string]: any;
  success: boolean;
  message: string;
  data: any;
}

@Injectable({
  providedIn: 'root'
})
export class BookingService {
  private baseUrl = environment.baseUrls.api;
  private apiClient = inject(ApiClientService);

  constructor(private http: HttpClient) { }

  // Create new booking
createBooking(bookingData: FormData): Observable<BookingResponse> {
  return this.http.post<BookingResponse>(`${this.baseUrl}${BOOKING_ENDPOINTS.ADD}`, bookingData);
}

// Update existing booking
updateBooking(id: string, bookingData: FormData): Observable<BookingResponse> {
  return this.http.put<BookingResponse>(`${this.baseUrl}${BOOKING_ENDPOINTS.UPDATE}/${id}`, bookingData);
}

inprogressBookingJob(payload:any): Observable<BookingResponse> {
  const { id, ...restPayload } = payload || {};
  const requestBody: any = {};
  if (restPayload?.dateTime) {
    requestBody.dateTime = restPayload.dateTime;
  }
  if (restPayload?.remark) {
    requestBody.remark = restPayload.remark;
  }
  return this.http.put<BookingResponse>(`${this.baseUrl}${BOOKING_ENDPOINTS.INPROGRESS}/${id}`, requestBody);
}

completeBookingJob(payload:any): Observable<BookingResponse> {
  const { id, ...restPayload } = payload || {};
  const requestBody: any = {};
  if (restPayload?.dateTime) {
    requestBody.dateTime = restPayload.dateTime;
  }
  if (restPayload?.remark) {
    requestBody.remark = restPayload.remark;
  }
  return this.http.put<BookingResponse>(`${this.baseUrl}${BOOKING_ENDPOINTS.COMPLETE}/${id}`, requestBody);
}

assignResourcesToBookingJob(jobId: string, payload:any): Observable<BookingResponse> {
  return this.http.post<BookingResponse>(`${this.baseUrl}${BOOKING_ENDPOINTS.ASSIGN_RESOURCE}/${jobId}`, payload || {});
}

startBookingTask(taskId: string, payload:any): Observable<BookingResponse> {
  return this.http.put<BookingResponse>(`${this.baseUrl}${BOOKING_ENDPOINTS.TASK_START}/${taskId}`, payload || {});
}

endBookingTask(taskId: string, payload:any): Observable<BookingResponse> {
  return this.http.put<BookingResponse>(`${this.baseUrl}${BOOKING_ENDPOINTS.TASK_END}/${taskId}`, payload || {});
}

completeBookingTaskAction(actionId: string, payload:any): Observable<BookingResponse> {
  return this.http.put<BookingResponse>(`${this.baseUrl}${BOOKING_ENDPOINTS.ACTION_COMPLETE}/${actionId}`, payload || {});
}


  // Get booking details with payload
  getBookingDetailsWithPayload(id: string, payload: any): Observable<BookingResponse> {
    return this.apiClient.post<BookingResponse>(`${BOOKING_ENDPOINTS.GET_DETAIL}/${id}`, payload);
  }

  // Get booking by ID
  getBookingById(id: string,payload:any): Observable<BookingResponse> {
    return this.http.post<BookingResponse>(`${this.baseUrl}${BOOKING_ENDPOINTS.GET_BY_ID}/${id}`, payload);
  }

  // Get all bookings with search/filter
  getAllBookings(searchParams?: any): Observable<BookingResponse> {
    return this.http.post<BookingResponse>(`${this.baseUrl}${BOOKING_ENDPOINTS.GET_ALL}`, searchParams || {});
  }
  // Get all bookings with search/filter
  getAllBookingExecutionPlan(searchParams?: any): Observable<BookingResponse> {
    return this.http.post<BookingResponse>(`${this.baseUrl}${BOOKING_ENDPOINTS.GET_ALL_BOOKINGJOBS}`, searchParams || {});
  }

  getGeoTypes(payload: any = { filters: { codeType: 'Geo' }, sortBy: 'codeValue', sortOrder: 'asc' }): Observable<any> {
    return this.apiClient.post<any>(QUICK_CODE_ENDPOINTS.GET_ALL, payload);
  }

  getBookingJobById(id: string, payload: any): Observable<BookingResponse> {
    return this.http.post<BookingResponse>(`${this.baseUrl}${BOOKING_ENDPOINTS.GET_BOOKINGJOBS_BY_ID}/${id}`, payload);
  }

  addBookingJobs(id: string, payload: any): Observable<BookingResponse> {
    return this.apiClient.post<BookingResponse>(`${BOOKING_ENDPOINTS.ADD_BOOKING_JOBS}/${id}`, payload);
  }

  updateBookingJobs(id: string, payload: any[]): Observable<BookingResponse> {
    return this.apiClient.put<BookingResponse>(`${BOOKING_ENDPOINTS.UPDATE_BOOKING_JOBS}/${id}`, payload);
  }

  deleteBookingJobs(id: string): Observable<BookingResponse> {
    return this.apiClient.delete<BookingResponse>(`${BOOKING_ENDPOINTS.DELETE_BOOKING_JOBS}/${id}`);
  }

  generateIssueSlip(bookingJobId: string, payload: any): Observable<BookingResponse> {
    return this.http.post<BookingResponse>(`${this.baseUrl}${BOOKING_ENDPOINTS.GET_BOOKINGJOBS_BY_ID}/${bookingJobId}`, payload || {});
  }

  saveIssueSlip(bookingJobId: string, payload: any): Observable<BookingResponse> {
    return this.apiClient.post<BookingResponse>(`${BOOKING_ENDPOINTS.SAVE_ISSUE_SLIP}/${bookingJobId}`, payload || {});
  }

  submitIssueSlip(bookingJobId: string, payload: any): Observable<BookingResponse> {
    return this.apiClient.post<BookingResponse>(`${BOOKING_ENDPOINTS.GENERATE_ISSUE_SLIP}/${bookingJobId}`, payload || {});
  }

  addPackingMaterialIssue(payload: any): Observable<BookingResponse> {
    return this.apiClient.post<BookingResponse>(PACKING_MATERIAL_ISSUE_ENDPOINTS.ADD, payload);
  }

  updatePackingMaterialIssue(id: string, payload: any): Observable<BookingResponse> {
    return this.apiClient.put<BookingResponse>(`${PACKING_MATERIAL_ISSUE_ENDPOINTS.UPDATE}/${id}`, payload);
  }

  // Delete booking
  deleteBooking(id: string[]): Observable<BookingResponse> {
    return this.http.delete<BookingResponse>(`${this.baseUrl}${BOOKING_ENDPOINTS.DELETE}/${id}`);
  }
  // Delete booking
  confirmBooking(id: string): Observable<BookingResponse> {
    return this.http.put<BookingResponse>(`${this.baseUrl}${BOOKING_ENDPOINTS.CONFIRM}/${id}`, {});
  }

  // Get booking details
  getBookingDetails(id: string): Observable<BookingResponse> {
    return this.http.get<BookingResponse>(`${this.baseUrl}${BOOKING_ENDPOINTS.GET_DETAIL}/${id}`);
  }

  // Save as draft
  saveAsDraft(bookingData: Partial<BookingRequest>): Observable<BookingResponse> {
    const draftData = { ...bookingData, bookingStatusId: 'draft-status-id' };
    return this.http.post<BookingResponse>(`${this.baseUrl}/${BOOKING_ENDPOINTS.ADD}`, draftData);
  }

  // Update booking status
  updateBookingStatus(id: string, statusId: string): Observable<BookingResponse> {
    return this.http.patch<BookingResponse>(`${this.baseUrl}/${BOOKING_ENDPOINTS.UPDATE}/${id}`, {
      bookingStatusId: statusId
    });
  }
}
