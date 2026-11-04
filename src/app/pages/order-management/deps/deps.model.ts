export enum DEPS_Type {
  Damage = 'Damage',
  Shortage = 'Shortage',
  Excess = 'Excess',
  Pilferage = 'Pilferage'
}

export interface SerialOption {
  label: string;
  value: string;
  ghuName?: string;
}

export interface ResponsiblePersonPayload {
  id?: string;
  depsIncidentId: string;
  roleId: string | null;
  roleName: string | null;
  userId: string | null;
  userName: string | null;
  recoveryPercentage: number;
  recoveryAmount: number;
  remarks: string | null;
}

export interface InvestigationPayload {
  depsIncidentId: string;
  investigatorId: string | null;
  investigatorName: string | null;
  investigationFindingId: string | null;
  investigationFindingRemarks: string | null;
  assessedClaimAmount: number | null;
  recoverySettledAmount: number | null;
  recoverySettlementModeId: string | null;
  depsIncidentStatusId: string | null;
  supervisorRemarks: string | null;
  responsiblePersons: ResponsiblePersonPayload[];
}
