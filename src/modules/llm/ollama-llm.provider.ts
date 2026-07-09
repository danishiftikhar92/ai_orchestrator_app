import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ILlmProvider,
  LlmGenerateOptions,
  LlmGenerateResult,
} from '../../interfaces/llm-provider.interface';
import { LlmProviderType } from '../../types/orchestration.types';

interface OllamaChatResponse {
  message?: {
    content?: string;
  };
  error?: string;
  done?: boolean;
}

@Injectable()
export class OllamaLlmProvider implements ILlmProvider {
  private static readonly TIMEOUT_MS = 120_000;

  constructor(private readonly configService: ConfigService) {}

  getProviderType(): LlmProviderType {
    return LlmProviderType.Ollama;
  }

  async generate(
    prompt: string,
    options?: LlmGenerateOptions,
  ): Promise<LlmGenerateResult> {
    const baseUrl = this.getBaseUrl();
    const model = this.getModel(options);
    const url = `${baseUrl.replace(/\/$/, '')}/api/chat`;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          messages: [{ role: 'user', content: prompt }],
          stream: false,
        }),
        signal: options?.signal ?? AbortSignal.timeout(OllamaLlmProvider.TIMEOUT_MS),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new ServiceUnavailableException(
          `Ollama request failed (${response.status}): ${errorBody}`,
        );
      }

      const data = (await response.json()) as OllamaChatResponse;
      const content = this.extractContent(data);

      return {
        content,
        provider: LlmProviderType.Ollama,
        model,
      };
    } catch (error) {
      this.rethrow(baseUrl, error);
    }
  }

  async *streamGenerate(
    prompt: string,
    options?: LlmGenerateOptions,
  ): AsyncGenerator<string, LlmGenerateResult> {
    const baseUrl = this.getBaseUrl();
    const model = this.getModel(options);
    const url = `${baseUrl.replace(/\/$/, '')}/api/chat`;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          messages: [{ role: 'user', content: prompt }],
          stream: true,
        }),
        signal: options?.signal ?? AbortSignal.timeout(OllamaLlmProvider.TIMEOUT_MS),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new ServiceUnavailableException(
          `Ollama request failed (${response.status}): ${errorBody}`,
        );
      }

      if (!response.body) {
        throw new ServiceUnavailableException(
          'Ollama did not provide a readable response stream',
        );
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullContent = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) {
            continue;
          }

          const payload = JSON.parse(trimmed) as OllamaChatResponse;
          if (payload.error) {
            throw new ServiceUnavailableException(
              `Ollama error: ${payload.error}`,
            );
          }

          const token = payload.message?.content ?? '';
          if (token) {
            fullContent += token;
            yield token;
          }
        }
      }

      if (buffer.trim()) {
        const payload = JSON.parse(buffer.trim()) as OllamaChatResponse;
        const token = payload.message?.content ?? '';
        if (token) {
          fullContent += token;
          yield token;
        }
      }

      if (!fullContent) {
        throw new ServiceUnavailableException(
          'Ollama returned an empty streamed response',
        );
      }

      return {
        content: fullContent,
        provider: LlmProviderType.Ollama,
        model,
      };
    } catch (error) {
      this.rethrow(baseUrl, error);
    }
  }

  private getBaseUrl(): string {
    return (
      this.configService.get<string>('llm.ollamaBaseUrl') ??
      'http://localhost:11434'
    );
  }

  private getModel(options?: LlmGenerateOptions): string {
    return (
      options?.model ??
      this.configService.get<string>('llm.defaultModel') ??
      'llama3.2'
    );
  }

  private extractContent(data: OllamaChatResponse): string {
    if (data.error) {
      throw new ServiceUnavailableException(`Ollama error: ${data.error}`);
    }

    const content = data.message?.content;
    if (!content) {
      throw new ServiceUnavailableException(
        'Ollama returned an empty response',
      );
    }

    return content;
  }

  private rethrow(baseUrl: string, error: unknown): never {
    if (error instanceof ServiceUnavailableException) {
      throw error;
    }

    const message =
      error instanceof Error ? error.message : 'Unknown Ollama error';
    throw new ServiceUnavailableException(
      `Failed to reach Ollama at ${baseUrl}: ${message}`,
    );
  }
}
