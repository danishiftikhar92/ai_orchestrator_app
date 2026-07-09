export type TenantScreeningDecision = 'proceed' | 'manual_review' | 'reject';

export interface TenantApplicationInput {
  fullName: string;
  age: number;
  monthlyIncome: number;
  employmentStatus: 'employed' | 'self_employed' | 'unemployed' | 'student';
  employer?: string;
  jobTenureMonths: number;
  requestedRent: number;
  householdSize: number;
  pets: boolean;
  smoking: boolean;
  creditScore: number;
  priorEvictions: number;
  criminalRecord: boolean;
  landlordReferencesCount: number;
}

export interface TenantScreeningFactor {
  factor: string;
  score: number;
  maxScore: number;
  summary: string;
}

export interface TenantScreeningResult {
  totalScore: number;
  decision: TenantScreeningDecision;
  rationale: string;
  factors: TenantScreeningFactor[];
  applicant: TenantApplicationInput;
}
