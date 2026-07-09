import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LLM_PROVIDER } from '../../common/constants/injection-tokens';
import { ILlmProvider } from '../../interfaces/llm-provider.interface';
import { LangchainModule } from '../langchain/langchain.module';
import { LangchainLlmProvider } from '../langchain/langchain-llm.provider';
import { LlmService } from './llm.service';
import { MockLlmProvider } from './mock-llm.provider';
import { OllamaLlmProvider } from './ollama-llm.provider';

@Module({
  imports: [LangchainModule],
  providers: [
    LlmService,
    MockLlmProvider,
    OllamaLlmProvider,
    {
      provide: LLM_PROVIDER,
      useFactory: (
        configService: ConfigService,
        mockProvider: MockLlmProvider,
        ollamaProvider: OllamaLlmProvider,
        langchainProvider: LangchainLlmProvider,
      ): ILlmProvider => {
        const provider = configService.get<string>('llm.provider') ?? 'mock';
        if (provider === 'langchain') {
          return langchainProvider;
        }

        return provider === 'ollama' ? ollamaProvider : mockProvider;
      },
      inject: [
        ConfigService,
        MockLlmProvider,
        OllamaLlmProvider,
        LangchainLlmProvider,
      ],
    },
  ],
  exports: [LlmService],
})
export class LlmModule {}
