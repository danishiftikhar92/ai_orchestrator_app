import { TenantApplicationInput } from '../tenant-screening/tenant-screening.types';

const TENANT_SCREENING_QUERY =
  /\b(screen|screening|evaluate|score|review)\b.*\b(tenant|rental application|applicant|lease application)\b|\btenant screening\b/i;

export function isTenantScreeningQuery(query: string): boolean {
  return TENANT_SCREENING_QUERY.test(query);
}

export function extractTenantApplication(
  input: Record<string, unknown>,
): TenantApplicationInput | null {
  const candidate = input.application;
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    return null;
  }

  const application = candidate as Record<string, unknown>;

  if (
    typeof application.fullName !== 'string' ||
    typeof application.age !== 'number' ||
    typeof application.monthlyIncome !== 'number' ||
    typeof application.employmentStatus !== 'string' ||
    typeof application.jobTenureMonths !== 'number' ||
    typeof application.requestedRent !== 'number' ||
    typeof application.householdSize !== 'number' ||
    typeof application.pets !== 'boolean' ||
    typeof application.smoking !== 'boolean' ||
    typeof application.creditScore !== 'number' ||
    typeof application.priorEvictions !== 'number' ||
    typeof application.criminalRecord !== 'boolean' ||
    typeof application.landlordReferencesCount !== 'number'
  ) {
    return null;
  }

  return {
    fullName: application.fullName,
    age: application.age,
    monthlyIncome: application.monthlyIncome,
    employmentStatus: application.employmentStatus as TenantApplicationInput['employmentStatus'],
    employer:
      typeof application.employer === 'string' ? application.employer : undefined,
    jobTenureMonths: application.jobTenureMonths,
    requestedRent: application.requestedRent,
    householdSize: application.householdSize,
    pets: application.pets,
    smoking: application.smoking,
    creditScore: application.creditScore,
    priorEvictions: application.priorEvictions,
    criminalRecord: application.criminalRecord,
    landlordReferencesCount: application.landlordReferencesCount,
  };
}
