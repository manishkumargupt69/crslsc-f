import { Injectable } from '@angular/core';
import {
  DuplicateDashboardFilter,
  DuplicateDashboardUser,
  DuplicateSelection,
  FolderDuplicateGroup,
  OpsFolderEmbeddingRecord,
  UserFolderDuplicateGroup
} from './duplicate-image-dashboard.models';

@Injectable({
  providedIn: 'root'
})
export class DuplicateImageDashboardAnalyticsService {
  applyFilters(records: OpsFolderEmbeddingRecord[], filter: DuplicateDashboardFilter): OpsFolderEmbeddingRecord[] {
    return records.filter((record) => {
      if (record.clientId !== filter.clientId) {
        return false;
      }

      if (filter.userId && record.uploadedByUserId !== filter.userId) {
        return false;
      }

      if (filter.folderName && record.folderName !== filter.folderName) {
        return false;
      }

      if (filter.source !== 'ALL' && record.source !== filter.source) {
        return false;
      }

      return true;
    });
  }

  buildFolderGroups(records: OpsFolderEmbeddingRecord[]): FolderDuplicateGroup[] {
    const groups = new Map<string, OpsFolderEmbeddingRecord[]>();

    for (const record of records) {
      const items = groups.get(record.folderName) || [];
      items.push(record);
      groups.set(record.folderName, items);
    }

    const results: FolderDuplicateGroup[] = [];
    groups.forEach((items, folderName) => {
      const hashCounts = this.createHashCountMap(items);
      const duplicateHashes = Array.from(hashCounts.entries()).filter((entry) => entry[1] > 1);
      const duplicateCount = duplicateHashes.reduce((acc, [, count]) => acc + count, 0);

      if (duplicateCount > 0) {
        results.push({
          folderName,
          duplicateCount,
          totalImages: items.length
        });
      }
    });

    return results.sort((a, b) => b.duplicateCount - a.duplicateCount || a.folderName.localeCompare(b.folderName));
  }

  buildUserFolderGroups(records: OpsFolderEmbeddingRecord[], users: DuplicateDashboardUser[]): UserFolderDuplicateGroup[] {
    const userNameMap = new Map(users.map((user) => [user.id, user.name]));
    const byUser = new Map<string, OpsFolderEmbeddingRecord[]>();

    for (const record of records) {
      const items = byUser.get(record.uploadedByUserId) || [];
      items.push(record);
      byUser.set(record.uploadedByUserId, items);
    }

    const groups: UserFolderDuplicateGroup[] = [];

    byUser.forEach((items, userId) => {
      const folderGroups = this.buildFolderGroups(items);
      const totalDuplicateCount = folderGroups.reduce((acc, item) => acc + item.duplicateCount, 0);

      if (totalDuplicateCount > 0) {
        groups.push({
          userId,
          userName: userNameMap.get(userId) || userId,
          userDisplay: `${userNameMap.get(userId) || userId} (${userId})`,
          totalDuplicateCount,
          folders: folderGroups
        });
      }
    });

    return groups.sort((a, b) => b.totalDuplicateCount - a.totalDuplicateCount || a.userName.localeCompare(b.userName));
  }

  buildDetails(records: OpsFolderEmbeddingRecord[], selection: DuplicateSelection): OpsFolderEmbeddingRecord[] {
    const relevantRows = records.filter((record) => {
      if (record.folderName !== selection.folderName) {
        return false;
      }

      if (selection.userId && record.uploadedByUserId !== selection.userId) {
        return false;
      }

      return true;
    });

    const hashCounts = this.createHashCountMap(relevantRows);
    const duplicateHashes = new Set(
      Array.from(hashCounts.entries())
        .filter((entry) => entry[1] > 1)
        .map((entry) => entry[0])
    );

    return relevantRows
      .filter((record) => duplicateHashes.has(record.pHash))
      .sort((a, b) => {
        if (a.pHash !== b.pHash) {
          return a.pHash.localeCompare(b.pHash);
        }

        return a.imageName.localeCompare(b.imageName);
      });
  }

  private createHashCountMap(records: OpsFolderEmbeddingRecord[]): Map<string, number> {
    const map = new Map<string, number>();

    for (const record of records) {
      map.set(record.pHash, (map.get(record.pHash) || 0) + 1);
    }

    return map;
  }
}
