import { Injectable } from '@nestjs/common';
import {
  TenantApplicationInput,
  TenantScreeningDecision,
  TenantScreeningFactor,
  TenantScreeningResult,
} from './tenant-screening.types';

@Injectable()
export class TenantScreeningService {
  screen(application: TenantApplicationInput): TenantScreeningResult {
    const normalized = this.normalize(application);
    const affordabilityRatio =
      normalized.requestedRent > 0
        ? normalized.monthlyIncome / normalized.requestedRent
        : 0;

    const factors: TenantScreeningFactor[] = [
      this.scoreEligibility(normalized),
      this.scoreAffordability(affordabilityRatio),
      this.scoreStability(normalized),
      this.scoreRentalHistory(normalized),
      this.scoreRiskFlags(normalized),
    ];

    const totalScore = factors.reduce((sum, factor) => sum + factor.score, 0);
    const decision = this.getDecision(normalized, totalScore);
    const rationale = this.buildRationale(decision, factors, affordabilityRatio);

    return {
      totalScore,
      decision,
      rationale,
      factors,
      applicant: normalized,
    };
  }

  formatResult(result: TenantScreeningResult): string {
    const factors = result.factors
      .map(
        (factor) =>
          `- ${factor.factor}: ${factor.score}/${factor.maxScore} (${factor.summary})`,
      )
      .join('\n');

    return [
      `Tenant screening for ${result.applicant.fullName}:`,
      `Decision: ${result.decision}.`,
      `Total score: ${result.totalScore}/100.`,
      `Rationale: ${result.rationale}`,
      'Breakdown:',
      factors,
    ].join('\n');
  }

  private normalize(
    application: TenantApplicationInput,
  ): TenantApplicationInput {
    return {
      ...application,
      fullName: application.fullName.trim(),
      employer: application.employer?.trim() || undefined,
    };
  }

  private scoreEligibility(
    application: TenantApplicationInput,
  ): TenantScreeningFactor {
    let score = 0;
    const notes: string[] = [];

    if (application.age >= 18) {
      score += 10;
      notes.push('adult applicant');
    }

    return {
      factor: 'Eligibility',
      score,
      maxScore: 10,
      summary: notes.join(', ') || 'basic eligibility not met',
    };
  }

  private scoreAffordability(ratio: number): TenantScreeningFactor {
    let score = 0;
    let summary = `income-to-rent ratio ${ratio.toFixed(2)}`;

    if (ratio >= 3) {
      score = 35;
    } else if (ratio >= 2.5) {
      score = 28;
    } else if (ratio >= 2) {
      score = 18;
    } else if (ratio >= 1.5) {
      score = 8;
    }

    if (ratio < 2) {
      summary += ', affordability is weak';
    }

    return {
      factor: 'Affordability',
      score,
      maxScore: 35,
      summary,
    };
  }

  private scoreStability(
    application: TenantApplicationInput,
  ): TenantScreeningFactor {
    let score = 0;
    const notes: string[] = [];

    if (
      application.employmentStatus === 'employed' ||
      application.employmentStatus === 'self_employed'
    ) {
      score += 10;
      notes.push(`employment status: ${application.employmentStatus}`);
    } else {
      notes.push(`employment status: ${application.employmentStatus}`);
    }

    if (application.jobTenureMonths >= 24) {
      score += 15;
      notes.push('strong job tenure');
    } else if (application.jobTenureMonths >= 12) {
      score += 10;
      notes.push('solid job tenure');
    } else if (application.jobTenureMonths >= 6) {
      score += 5;
      notes.push('moderate job tenure');
    } else {
      notes.push('limited job tenure');
    }

    return {
      factor: 'Stability',
      score,
      maxScore: 25,
      summary: notes.join(', '),
    };
  }

  private scoreRentalHistory(
    application: TenantApplicationInput,
  ): TenantScreeningFactor {
    let score = 0;

    if (application.landlordReferencesCount >= 2) {
      score = 15;
    } else if (application.landlordReferencesCount === 1) {
      score = 8;
    }

    return {
      factor: 'Rental History',
      score,
      maxScore: 15,
      summary: `${application.landlordReferencesCount} landlord reference(s)`,
    };
  }

  private scoreRiskFlags(
    application: TenantApplicationInput,
  ): TenantScreeningFactor {
    let score = 15;
    const notes: string[] = [];

    if (application.priorEvictions > 0) {
      score = Math.max(0, score - 10);
      notes.push(`${application.priorEvictions} prior eviction(s)`);
    }

    if (application.criminalRecord) {
      score = Math.max(0, score - 5);
      notes.push('criminal record disclosed');
    }

    if (application.smoking) {
      score = Math.max(0, score - 3);
      notes.push('smoking disclosed');
    }

    if (application.pets) {
      score = Math.max(0, score - 2);
      notes.push('pets disclosed');
    }

    if (application.creditScore >= 720) {
      notes.push('strong credit');
    } else if (application.creditScore >= 650) {
      score = Math.max(0, score - 2);
      notes.push('fair credit');
    } else {
      score = Math.max(0, score - 7);
      notes.push('weak credit');
    }

    return {
      factor: 'Risk Flags',
      score,
      maxScore: 15,
      summary: notes.join(', ') || 'no major risk flags',
    };
  }

  private getDecision(
    application: TenantApplicationInput,
    totalScore: number,
  ): TenantScreeningDecision {
    if (application.priorEvictions > 0 || application.criminalRecord) {
      return totalScore >= 70 ? 'manual_review' : 'reject';
    }

    if (totalScore >= 75) {
      return 'proceed';
    }
    if (totalScore >= 50) {
      return 'manual_review';
    }
    return 'reject';
  }

  private buildRationale(
    decision: TenantScreeningDecision,
    factors: TenantScreeningFactor[],
    affordabilityRatio: number,
  ): string {
    const weakestFactor = [...factors].sort((a, b) => a.score - b.score)[0];
    const strongestFactor = [...factors].sort((a, b) => b.score - a.score)[0];

    return `Decision is ${decision} based on affordability ratio ${affordabilityRatio.toFixed(
      2,
    )}, strongest area "${strongestFactor.factor}", and weakest area "${weakestFactor.factor}".`;
  }
}
