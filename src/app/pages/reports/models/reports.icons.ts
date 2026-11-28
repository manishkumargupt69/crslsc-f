const MAP: Record<string, string> = {
  'calendar-check': 'pi-calendar',
  'file-text': 'pi-file',
  package: 'pi-box',
  route: 'pi-directions',
  truck: 'pi-truck',
  users: 'pi-users',
  warehouse: 'pi-building',
  'map-pin': 'pi-map-marker',
  calculator: 'pi-calculator',
  'file-pdf': 'pi-file-pdf',
  pdf: 'pi-file-pdf',
  'file-spreadsheet': 'pi-file-excel',
  xlsx: 'pi-file-excel',
  excel: 'pi-file-excel',
  csv: 'pi-file',
  'chart-bar': 'pi-chart-bar',
  'chart-line': 'pi-chart-line',
  database: 'pi-database',
};
export const piIcon = (name?: string): string =>
  name?.startsWith('pi ') ? name : `pi ${(name && MAP[name]) || (name?.startsWith('pi-') ? name : 'pi-file')}`;
