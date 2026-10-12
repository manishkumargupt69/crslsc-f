import { Injectable, inject } from '@angular/core';
import { INTERNAL_STOCK_TRANSFER_ENDPOINTS, ISTN_DISPATCH_ENDPOINTS, ISTN_RECEIVE_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';

@Injectable({
    providedIn: 'root'
})
export class StockTransferService {
    private readonly apiClient = inject(ApiClientService);

    getStockTransfers(payload: any) {
        return this.apiClient.post(INTERNAL_STOCK_TRANSFER_ENDPOINTS['GET_ALL'], payload);
    }

    getStockTransfersReceive(payload: any) {
        return this.apiClient.post(INTERNAL_STOCK_TRANSFER_ENDPOINTS['GET_ALL_RECEIVE'], payload);
    }

    getStockTransfersDispatch(payload: any) {
        return this.apiClient.post(INTERNAL_STOCK_TRANSFER_ENDPOINTS['GET_ALL_DISPATCH'], payload);
    }

    deleteStockTransfers(ids: string[]) {
        return this.apiClient.delete(INTERNAL_STOCK_TRANSFER_ENDPOINTS['DELETE'], 'api', { body: { ids } });
    }
    updateStockTransfer(id: string, data: any) {
        return this.apiClient.put(`${INTERNAL_STOCK_TRANSFER_ENDPOINTS['UPDATE']}/${id}`, data);
    }

    addStockTransfer(data: any) {
        return this.apiClient.post(INTERNAL_STOCK_TRANSFER_ENDPOINTS['ADD'], data);
    }

    detailStockTransfer(id: string, payload: any) {
        return this.apiClient.post(`${INTERNAL_STOCK_TRANSFER_ENDPOINTS['GET_DETAIL']}/${id}`, payload);
    }

    detailDispatchStockTransfer(id: string, payload: any) {
        return this.apiClient.post(`${INTERNAL_STOCK_TRANSFER_ENDPOINTS['GET_DISPATCH_DETAILS']}/${id}`, payload);
    }

    detailReceiveStockTransfer(id: string, payload: any) {
        return this.apiClient.post(`${INTERNAL_STOCK_TRANSFER_ENDPOINTS['GET_RECEIVE_DETAILS']}/${id}`, payload);
    }

    dispatchStockTransfer(id: string, data: any) {
        return this.apiClient.put(`${INTERNAL_STOCK_TRANSFER_ENDPOINTS['DISPATCH']}/${id}`, data);
    }

    receiveStockTransfer(id: string, data: any) {
        return this.apiClient.put(`${INTERNAL_STOCK_TRANSFER_ENDPOINTS['RECEIVE']}/${id}`, data);
    }
    // istn dispatch
    getIStnDispatchList(payload: any) {
        return this.apiClient.post(ISTN_DISPATCH_ENDPOINTS['GET_ALL'], payload);
    }

    deleteIStnDispatch(ids: string[]) {
        return this.apiClient.delete(ISTN_DISPATCH_ENDPOINTS['DELETE'], 'api', { body: { ids } });
    }


    // 🔍 Get all ISTN Receive entries
    getIStnReceiveList(payload: any) {
        return this.apiClient.post(ISTN_RECEIVE_ENDPOINTS['GET_ALL'], payload);
    }

    deleteIStnReceive(ids: string[]) {
        return this.apiClient.delete(ISTN_RECEIVE_ENDPOINTS['DELETE'], 'api', { body: { ids } });
    }

}


