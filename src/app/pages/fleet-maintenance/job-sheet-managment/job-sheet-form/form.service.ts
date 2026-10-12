import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import {
    JOB_SHEET_MANAGMENT_ENDPOINTS,
    VEHICLE_ENDPOINTS,
    DRIVER_MASTER_ENDPOINTS,
    VEHICLE_TYPE_ENDPOINTS,
    MASTER_PREVENTIVE,
    QUICK_CODE_ENDPOINTS,
    VENDOR_ENDPOINTS,
    EMPLOYEE_ENDPOINTS,
} from '@/apiEndPoint';
import { environment } from 'src/environment/environment';

@Injectable({ providedIn: 'root' })
export class JobSheetFormService {
    private apiClient = inject(ApiClientService);

}
