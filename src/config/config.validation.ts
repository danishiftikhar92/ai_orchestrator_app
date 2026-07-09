import { plainToInstance } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
  validateSync,
} from 'class-validator';

enum Environment {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

enum LlmProvider {
  Mock = 'mock',
  Ollama = 'ollama',
  Langchain = 'langchain',
}

enum LangchainModelBackend {
  Ollama = 'ollama',
  OpenAiCompatible = 'openai-compatible',
}

enum WeatherUnits {
  Metric = 'metric',
}

class EnvironmentVariables {
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 3000;

  @IsEnum(Environment)
  NODE_ENV: Environment = Environment.Development;

  @IsEnum(LlmProvider)
  LLM_PROVIDER: LlmProvider = LlmProvider.Mock;

  @IsString()
  @IsNotEmpty()
  OLLAMA_BASE_URL: string = 'http://localhost:11434';

  @IsString()
  @IsNotEmpty()
  OLLAMA_DEFAULT_MODEL: string = 'llama3.2';

  @IsEnum(LangchainModelBackend)
  LANGCHAIN_MODEL_BACKEND: LangchainModelBackend =
    LangchainModelBackend.Ollama;

  @IsString()
  @IsNotEmpty()
  OPENAI_COMPATIBLE_BASE_URL: string = 'http://localhost:1234/v1';

  @IsString()
  @IsNotEmpty()
  OPENAI_COMPATIBLE_API_KEY: string = 'dummy';

  @IsString()
  @IsNotEmpty()
  OPENAI_COMPATIBLE_MODEL: string = 'qwen2.5-7b-instruct';

  @IsOptional()
  @IsString()
  OLLAMA_PULL_ON_START?: string;

  @IsString()
  @IsNotEmpty()
  WEATHER_GEOCODING_BASE_URL: string =
    'https://geocoding-api.open-meteo.com/v1/search';

  @IsString()
  @IsNotEmpty()
  WEATHER_FORECAST_BASE_URL: string = 'https://api.open-meteo.com/v1/forecast';

  @IsEnum(WeatherUnits)
  WEATHER_DEFAULT_UNITS: WeatherUnits = WeatherUnits.Metric;

  @IsString()
  @IsNotEmpty()
  DEFAULT_AGENT_ID: string = 'default-agent';
}

export function validate(config: Record<string, unknown>) {
  const validatedConfig = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });

  const errors = validateSync(validatedConfig, {
    skipMissingProperties: false,
  });

  if (errors.length > 0) {
    throw new Error(errors.toString());
  }

  return validatedConfig;
}
