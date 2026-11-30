/** Shapes of the assessment detail response, limited to the fields this screen reads. */
export interface AssessmentAuditor {
    name?: string;
    email?: string;
    mobile?: string;
    role?: string;
    assignedAt?: string;
    auditor?: { name?: string; email?: string; mobile?: string; role?: string };
}

export interface AssessmentParameter {
    parameterCode?: string;
    mainParameter?: { codeValue?: string };
    parameterType?: { codeValue?: string };
    subParameter?: string;
    questions?: string;
    status?: string;
    rating?: number | string | null;
    answer?: string;
    remarks?: string;
    documents?: string[];
}

export interface AssessmentDetail {
    assessmentNo?: string;
    status?: string;
    assesmentOf?: { companyName?: string };
    demandedBy?: { companyName?: string };
    service?: { nameCode?: string };
    subService?: { name?: string };
    domain?: { codeValue?: string };
    geoType?: { codeValue?: string };
    geoName?: string;
    toBeCompletedBy?: string;
    createdBy?: string;
    createdByRole?: string;
    createdAt?: string;
    remarks?: string;
    auditors?: AssessmentAuditor[];
    parameters?: AssessmentParameter[];
}

export type StatusFilter = 'ALL' | 'AUDITED' | 'PENDING';
export type TagSeverity = 'success' | 'warn' | 'info' | 'secondary';

/** Row and card models, prepared once so the template stays free of lookups. */
export interface ParameterRow extends AssessmentParameter {
    statusLabel: string;
    isAudited: boolean;
    ratingValue: number | null;
    ratingClass: string;
    documentLinks: { url: string; name: string }[];
    searchText: string;
}

export interface AuditorCard {
    name?: string;
    initials: string;
    role?: string;
    email?: string;
    mobile?: string;
    assignedAt: string | null;
}