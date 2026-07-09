import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ChatOllama } from '@langchain/ollama';
import { ChatOpenAI } from '@langchain/openai';
import { LlmGenerateOptions } from '../../interfaces/llm-provider.interface';

export type LangchainModelBackend = 'ollama' | 'openai-compatible';

@Injectable()
export class ModelFactoryService {
  constructor(private readonly configService: ConfigService) {}

  getBackend(): LangchainModelBackend {
    const backend =
      this.configService.get<string>('llm.langchainModelBackend') ?? 'ollama';
    return backend === 'openai-compatible' ? backend : 'ollama';
  }

  getModelName(options?: LlmGenerateOptions): string {
    if (options?.model) {
      return options.model;
    }

    if (this.getBackend() === 'openai-compatible') {
      return (
        this.configService.get<string>('llm.openAiCompatibleModel') ??
        'qwen2.5-7b-instruct'
      );
    }

    return this.configService.get<string>('llm.defaultModel') ?? 'llama3.2';
  }

  createChatModel(options?: LlmGenerateOptions): ChatOllama | ChatOpenAI {
    const backend = this.getBackend();
    const model = this.getModelName(options);
    const temperature = options?.temperature ?? 0;

    if (backend === 'openai-compatible') {
      return new ChatOpenAI({
        apiKey:
          this.configService.get<string>('llm.openAiCompatibleApiKey') ??
          'dummy',
        model,
        temperature,
        configuration: {
          baseURL:
            this.configService.get<string>('llm.openAiCompatibleBaseUrl') ??
            'http://localhost:1234/v1',
        },
      });
    }

    return new ChatOllama({
      model,
      baseUrl:
        this.configService.get<string>('llm.ollamaBaseUrl') ??
        'http://localhost:11434',
      temperature,
    });
  }
}
