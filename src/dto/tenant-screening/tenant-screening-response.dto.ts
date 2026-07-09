import {
  TenantApplicationInput,
  TenantScreeningDecision,
  TenantScreeningFactor,
} from '../../modules/tenant-screening/tenant-screening.types';

export class TenantScreeningResponseDto {
  totalScore!: number;
  decision!: TenantScreeningDecision;
  rationale!: string;
  factors!: TenantScreeningFactor[];
  applicant!: TenantApplicationInput;
}
