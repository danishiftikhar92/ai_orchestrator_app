import { Injectable } from '@nestjs/common';
import {
  ILlmProvider,
  LlmGenerateOptions,
  LlmGenerateResult,
} from '../../interfaces/llm-provider.interface';
import { LlmProviderType } from '../../types/orchestration.types';
import { ModelFactoryService } from './model-factory.service';

@Injectable()
export class LangchainLlmProvider implements ILlmProvider {
  constructor(private readonly modelFactory: ModelFactoryService) {}

  getProviderType(): LlmProviderType {
    return LlmProviderType.Langchain;
  }

  async generate(
    prompt: string,
    options?: LlmGenerateOptions,
  ): Promise<LlmGenerateResult> {
    const model = this.modelFactory.getModelName(options);
    const llm = this.modelFactory.createChatModel(options);
    const response = await llm.invoke(
      prompt,
      options?.signal ? { signal: options.signal } : undefined,
    );
    const content = this.normalizeContent(response.content);

    return {
      content,
      provider: LlmProviderType.Langchain,
      model,
    };
  }

  async *streamGenerate(
    prompt: string,
    options?: LlmGenerateOptions,
  ): AsyncGenerator<string, LlmGenerateResult> {
    const model = this.modelFactory.getModelName(options);
    const llm = this.modelFactory.createChatModel(options);
    const stream = await llm.stream(
      prompt,
      options?.signal ? { signal: options.signal } : undefined,
    );
    let fullContent = '';

    for await (const chunk of stream) {
      const text = this.normalizeContent(chunk.content);
      if (!text) {
        continue;
      }

      fullContent += text;
      yield text;
    }

    return {
      content: fullContent,
      provider: LlmProviderType.Langchain,
      model,
    };
  }

  private normalizeContent(content: unknown): string {
    if (typeof content === 'string') {
      return content;
    }

    if (Array.isArray(content)) {
      return content
        .map((part) => {
          if (typeof part === 'string') {
            return part;
          }

          if (
            part &&
            typeof part === 'object' &&
            'text' in part &&
            typeof part.text === 'string'
          ) {
            return part.text;
          }

          return '';
        })
        .join('');
    }

    return '';
  }
}
