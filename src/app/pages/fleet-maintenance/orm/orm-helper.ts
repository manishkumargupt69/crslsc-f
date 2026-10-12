import { ApiClientService } from '@/core/api/api-client.service';
import { PROCESS_LEVEL_ENDPOINTS } from '@/apiEndPoint';

export function loadHubSupervisorRole(
  apiClient: ApiClientService
): Promise<string> {
  const payload = {
    page: 1,
    limit: 1,
    sortBy: 'createdAt',
    sortOrder: 'desc',
    filters: {
      parameterName: 'Fleet-Maintenance-Supervisor-Role'
    }
  };
  return new Promise<string>((resolve) => {
    apiClient.post<any>(PROCESS_LEVEL_ENDPOINTS.GET_ALL, payload).subscribe({
      next: (res) => {
        const data = res?.data?.data || res?.data || res || [];
        const role = data[0]?.parameterValue;
        resolve(role || '');
      },
      error: (err) => {
        console.error('Failed to load dynamic Hub Supervisor role:', err);
        resolve('');
      }
    });
  });
}
