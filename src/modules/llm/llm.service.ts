import { Inject, Injectable } from '@nestjs/common';
import { LLM_PROVIDER } from '../../common/constants/injection-tokens';
import {
  ILlmProvider,
  LlmGenerateOptions,
  LlmGenerateResult,
} from '../../interfaces/llm-provider.interface';
import { LlmProviderType } from '../../types/orchestration.types';

@Injectable()
export class LlmService {
  constructor(
    @Inject(LLM_PROVIDER)
    private readonly llmProvider: ILlmProvider,
  ) {}

  generate(
    prompt: string,
    options?: LlmGenerateOptions,
  ): Promise<LlmGenerateResult> {
    return this.llmProvider.generate(prompt, options);
  }

  streamGenerate(
    prompt: string,
    options?: LlmGenerateOptions,
  ): AsyncGenerator<string, LlmGenerateResult> {
    if (!this.llmProvider.streamGenerate) {
      throw new Error('Streaming is not supported by the active LLM provider');
    }

    return this.llmProvider.streamGenerate(prompt, options);
  }

  getProviderType(): LlmProviderType {
    return this.llmProvider.getProviderType();
  }
}
