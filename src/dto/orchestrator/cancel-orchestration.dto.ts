import { IsNotEmpty, IsString } from 'class-validator';

export class CancelOrchestrationDto {
  @IsString()
  @IsNotEmpty()
  requestId!: string;
}
