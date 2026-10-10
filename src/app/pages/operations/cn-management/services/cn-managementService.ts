import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from 'src/environment/environment';
import { BOOKING_ENDPOINTS, GN } from '@/apiEndPoint';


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
export class cnManagementService {
  private baseUrl = environment.baseUrls.api;

  constructor(private http: HttpClient) { }

  // Create new booking
createCNManagement(bookingData: FormData): Observable<BookingResponse> {
  return this.http.post<BookingResponse>(`${this.baseUrl}${GN.ADD}`, bookingData);
}

// Update existing booking
updateCNManagement(id: string, bookingData: FormData): Observable<BookingResponse> {
  return this.http.put<BookingResponse>(`${this.baseUrl}${GN.UPDATE}/${id}`, bookingData);
}

  // Get booking by ID
  getBookingById(id: string,payload:any): Observable<BookingResponse> {
    return this.http.post<BookingResponse>(`${this.baseUrl}${GN.GET_DETAIL}/${id}`, payload);
  }

  // Get all bookings with search/filter
  getAllBookings(searchParams?: any): Observable<BookingResponse> {
    return this.http.post<BookingResponse>(`${this.baseUrl}${GN.GET_ALL}`, searchParams || {});
  }

  // Delete booking
  deleteBooking(id: string): Observable<BookingResponse> {
    return this.http.delete<BookingResponse>(`${this.baseUrl}${GN.DELETE}/${id}`);
  }

  // Get booking details
  getBookingDetails(id: string): Observable<BookingResponse> {
    return this.http.get<BookingResponse>(`${this.baseUrl}${GN.GET_DETAIL}/${id}`);
  }

  // Save as draft
  saveAsDraft(bookingData: Partial<BookingRequest>): Observable<BookingResponse> {
    const draftData = { ...bookingData, bookingStatusId: 'draft-status-id' };
    return this.http.post<BookingResponse>(`${this.baseUrl}/${GN.ADD}`, draftData);
  }

  // Update booking status
  updateBookingStatus(id: string, statusId: string): Observable<BookingResponse> {
    return this.http.patch<BookingResponse>(`${this.baseUrl}/${GN.UPDATE}/${id}`, {
      bookingStatusId: statusId
    });
  }
}
