import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ILlmProvider,
  LlmGenerateOptions,
  LlmGenerateResult,
} from '../../interfaces/llm-provider.interface';
import { LlmProviderType } from '../../types/orchestration.types';

@Injectable()
export class MockLlmProvider implements ILlmProvider {
  constructor(private readonly configService: ConfigService) {}

  getProviderType(): LlmProviderType {
    return LlmProviderType.Mock;
  }

  async generate(
    prompt: string,
    options?: LlmGenerateOptions,
  ): Promise<LlmGenerateResult> {
    const model =
      options?.model ??
      this.configService.get<string>('llm.defaultModel') ??
      'mock-model';
    const content = `[Mock LLM] Processed query: "${prompt}"`;

    return {
      content,
      provider: LlmProviderType.Mock,
      model,
    };
  }

  async *streamGenerate(
    prompt: string,
    options?: LlmGenerateOptions,
  ): AsyncGenerator<string, LlmGenerateResult> {
    const result = await this.generate(prompt, options);
    const parts = result.content.split(/(\s+)/).filter(Boolean);

    for (const part of parts) {
      if (options?.signal?.aborted) {
        return {
          ...result,
          content: parts.slice(0, parts.indexOf(part)).join(''),
        };
      }
      yield part;
    }

    return result;
  }
}
