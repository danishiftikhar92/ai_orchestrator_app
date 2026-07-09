import { IsNotEmpty, IsObject, IsOptional, IsString } from 'class-validator';

export class RunOrchestrationDto {
  @IsString()
  @IsNotEmpty()
  query!: string;

  @IsOptional()
  @IsString()
  sessionId?: string;

  @IsOptional()
  @IsString()
  agentId?: string;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
