import { LlmProviderType } from '../types/orchestration.types';

export interface LlmGenerateOptions {
  model?: string;
  temperature?: number;
  signal?: AbortSignal;
}

export interface LlmGenerateResult {
  content: string;
  provider: LlmProviderType;
  model: string;
}

export interface ILlmProvider {
  generate(prompt: string, options?: LlmGenerateOptions): Promise<LlmGenerateResult>;
  streamGenerate?(
    prompt: string,
    options?: LlmGenerateOptions,
  ): AsyncGenerator<string, LlmGenerateResult>;
  getProviderType(): LlmProviderType;
}
