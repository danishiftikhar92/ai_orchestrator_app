import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { TenantApplicationInput } from '../../modules/tenant-screening/tenant-screening.types';

enum EmploymentStatus {
  Employed = 'employed',
  SelfEmployed = 'self_employed',
  Unemployed = 'unemployed',
  Student = 'student',
}

export class ScreenTenantDto implements TenantApplicationInput {
  @IsString()
  @IsNotEmpty()
  fullName!: string;

  @IsInt()
  @Min(18)
  @Max(120)
  age!: number;

  @IsNumber()
  @Min(0)
  monthlyIncome!: number;

  @IsEnum(EmploymentStatus)
  employmentStatus!: TenantApplicationInput['employmentStatus'];

  @IsOptional()
  @IsString()
  employer?: string;

  @IsInt()
  @Min(0)
  jobTenureMonths!: number;

  @IsNumber()
  @Min(0)
  requestedRent!: number;

  @IsInt()
  @Min(1)
  householdSize!: number;

  @IsBoolean()
  pets!: boolean;

  @IsBoolean()
  smoking!: boolean;

  @IsInt()
  @Min(300)
  @Max(850)
  creditScore!: number;

  @IsInt()
  @Min(0)
  priorEvictions!: number;

  @IsBoolean()
  criminalRecord!: boolean;

  @IsInt()
  @Min(0)
  landlordReferencesCount!: number;
}
