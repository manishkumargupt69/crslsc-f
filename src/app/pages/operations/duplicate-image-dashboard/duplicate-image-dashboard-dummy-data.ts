import { FolderDuplicateGroup, UserFolderDuplicateGroup, DuplicateDetailListItem } from './duplicate-image-dashboard.models';

// ── Helper to build large datasets programmatically ──

const FOLDER_NAMES = [
  'Consignment_Notes', 'Driver_Licenses', 'POD_Receipts', 'Vehicle_Photos_Front',
  'Fuel_Bills', 'Loading_Slips', 'Unloading_Slips', 'Weighbridge_Tickets',
  'Insurance_Docs', 'RC_Book_Scans', 'Toll_Receipts', 'Parking_Receipts',
  'Trip_Sheets', 'Gate_Pass', 'Inspection_Photos'
];

const USER_NAMES = [
  'Amit Kumar', 'Rajesh Sharma', 'Sanjay Singh', 'Priya Gupta', 'Vikram Patel',
  'Neha Verma', 'Rohit Yadav', 'Anita Joshi', 'Deepak Mishra', 'Kavita Nair',
  'Suresh Reddy', 'Meena Iyer', 'Ashok Tiwari', 'Pooja Chauhan', 'Ravi Saxena',
  'Sunita Desai', 'Manoj Pandey', 'Lata Bhatt', 'Kiran Kulkarni', 'Arjun Mehta'
];

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() + 0.5) * (max - min) + min;
}

function buildFolderGroup(folderName: string, seed: number): FolderDuplicateGroup {
  const totalImages = 100 + (seed % 7) * 15;
  const duplicateCount = 30 + (seed % 5) * 18;
  const countOfSets = 3 + (seed % 8);
  const maxDuplicate = 10 + (seed % 12);
  const minDuplicate = 2 + (seed % 3);
  const avgDuplicate = Math.round((maxDuplicate + minDuplicate) / 2);
  return { folderName, totalImages, duplicateCount, countOfSets, maxDuplicate, minDuplicate, avgDuplicate };
}

// ── MOCK_FOLDER_SUMMARY ──

export const MOCK_FOLDER_SUMMARY: FolderDuplicateGroup[] = FOLDER_NAMES.map((name, i) =>
  buildFolderGroup(name, i * 7 + 3)
);

// ── MOCK_USER_FOLDER_SUMMARY — each user gets 3-6 folders ──

export const MOCK_USER_FOLDER_SUMMARY: UserFolderDuplicateGroup[] = USER_NAMES.map((userName, idx) => {
  const userId = `USR${String(idx + 1).padStart(3, '0')}`;
  const folderCount = 3 + (idx % 4);                                        // 3–6 folders per user
  const startFolder = idx % FOLDER_NAMES.length;
  const folders: FolderDuplicateGroup[] = [];

  for (let f = 0; f < folderCount; f++) {
    const fi = (startFolder + f) % FOLDER_NAMES.length;
    folders.push(buildFolderGroup(FOLDER_NAMES[fi], idx * 13 + f * 7));
  }

  const totalDuplicateCount = folders.reduce((sum, fg) => sum + fg.duplicateCount, 0);

  return {
    userId,
    userName,
    userDisplay: `${userName} (${userId})`,
    totalDuplicateCount,
    folders
  };
});

// ── MOCK_DETAIL_LIST — ~1000 records spread across folders / users ──

const SOURCES: Array<'GCS' | 'AWS'> = ['GCS', 'AWS'];

function generateDetailRecords(): DuplicateDetailListItem[] {
  const records: DuplicateDetailListItem[] = [];
  let id = 1;

  for (const userGroup of MOCK_USER_FOLDER_SUMMARY) {
    for (const folder of userGroup.folders) {
      // Generate 3-6 duplicate sets per folder per user
      const setCount = Math.max(1, folder.countOfSets || 1);
      let folderRecordCount = 0;
      for (let s = 0; s < setCount; s++) {
        const pHash = `${userGroup.userId.toLowerCase()}_${folder.folderName.substring(0, 4).toLowerCase()}_${String(s).padStart(3, '0')}`;
        const remainingRecords = folder.duplicateCount - folderRecordCount;
        const remainingSets = setCount - s;
        const dupsInSet = Math.max(1, Math.ceil(remainingRecords / remainingSets));
        const source = SOURCES[id % 2];
        const group = `GP_${folder.folderName.substring(0, 4).toUpperCase()}_${String(id).padStart(4, '0')}`;

        for (let d = 0; d < dupsInSet && folderRecordCount < folder.duplicateCount; d++) {
          const suffix = d === 0 ? '' : d === 1 ? '_dup' : `_copy${d}`;
          records.push({
            id: `REC${String(id).padStart(5, '0')}`,
            folderName: folder.folderName,
            userDisplay: userGroup.userDisplay,
            imageName: `img_${folder.folderName.substring(0, 6).toLowerCase()}_${String(id).padStart(4, '0')}${suffix}.jpg`,
            pHash,
            source,
            group,
            uploadDate: new Date(2026, 4, 1 + (id % 28), 8 + (id % 10), id % 60).toISOString(),
            bucketName: `tms-${folder.folderName.toLowerCase().replace(/_/g, '-')}`
          });
          id++;
          folderRecordCount++;
        }
      }
    }
  }
  return records;
}

export const MOCK_DETAIL_LIST: DuplicateDetailListItem[] = generateDetailRecords();
