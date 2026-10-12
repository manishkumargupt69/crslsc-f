export type ImageSource = 'GCS' | 'AWS';

export interface DuplicateDashboardUser {
  id: string;
  name: string;
}

export interface DuplicateDashboardFilter {
  clientId: number;
  userId: string | null;
  folderName: string | null;
  source: ImageSource | 'ALL';
}

export interface DuplicateSummaryFilterPayload {
  clientId: number;
  userId?: string;
  folderName?: string;
  source?: ImageSource | 'ALL';
}

export interface OpsFolderEmbeddingRecord {
  id: string;
  clientId: number;
  folderName: string;
  bucketName: string;
  imageName: string;
  pHash: string;
  source: ImageSource;
  createdAt: string;
  uploadDate?: string | null;
  CFRNo?: string | null;
  GBONo?: string | null;
  APMLId?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  group?: string | null;
  uploadedByUserId: string;
}

export interface FolderDuplicateGroup {
  folderName: string;
  duplicateCount: number;
  totalImages: number;
  countOfSets?: number;
  maxDuplicate?: number;
  minDuplicate?: number;
  avgDuplicate?: number;
}

export interface UserFolderDuplicateGroup {
  userId: string;
  userName: string;
  userDisplay: string;
  totalDuplicateCount: number;
  folders: FolderDuplicateGroup[];
}

export interface DuplicateSummaryTableRow extends FolderDuplicateGroup {
  userId?: string;
  userName?: string;
  userDisplay?: string;
  showUserCell?: boolean;
  userRowSpan?: number;
}

export interface DuplicateSelection {
  folderName: string;
  duplicateCount: number;
  userId?: string;
  userDisplay?: string;
}

export interface SelectOption {
  label: string;
  value: string;
}

export interface DuplicateSummaryResponse<T> {
  data: {
    totalDuplicateImages: number;
    rows: T[];
  };
}

export interface DuplicateDetailListRequest {
  detailFilter: {
    userId: string;
    folderName: string;
  };
  page: number;
  limit: number;
  search?: string | Record<string, string>;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  filters?: Record<string, unknown>;
  Excel?: boolean;
  Csv?: boolean;
  Pdf?: boolean;
  download?: boolean;
}

export interface DuplicateDetailListItem {
  id: string;
  folderName: string;
  userDisplay: string;
  imageName: string;
  pHash: string;
  source: ImageSource;
  group?: string | null;
  uploadDate?: string | null;
  bucketName: string;
}

export interface DuplicateDetailListResponse {
  data: {
    data: DuplicateDetailListItem[];
    totalRecords: number;
    totalPages: number;
    currentPage: number;
  };
}

export interface DuplicateDownloadResponse {
  data: {
    url: string;
  };
}
