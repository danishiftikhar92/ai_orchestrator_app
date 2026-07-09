export default () => ({
  app: {
    port: parseInt(process.env.PORT ?? '3000', 10),
    nodeEnv: process.env.NODE_ENV ?? 'development',
  },
  llm: {
    provider: (process.env.LLM_PROVIDER ?? 'mock') as
      | 'mock'
      | 'ollama'
      | 'langchain',
    langchainModelBackend: (process.env.LANGCHAIN_MODEL_BACKEND ?? 'ollama') as
      | 'ollama'
      | 'openai-compatible',
    ollamaBaseUrl: process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434',
    defaultModel: process.env.OLLAMA_DEFAULT_MODEL ?? 'llama3.2',
    openAiCompatibleBaseUrl:
      process.env.OPENAI_COMPATIBLE_BASE_URL ?? 'http://localhost:1234/v1',
    openAiCompatibleApiKey:
      process.env.OPENAI_COMPATIBLE_API_KEY ?? 'dummy',
    openAiCompatibleModel:
      process.env.OPENAI_COMPATIBLE_MODEL ?? 'qwen2.5-7b-instruct',
    pullOnStart: process.env.OLLAMA_PULL_ON_START === 'true',
  },
  orchestrator: {
    defaultAgentId: process.env.DEFAULT_AGENT_ID ?? 'default-agent',
  },
  weather: {
    geocodingBaseUrl:
      process.env.WEATHER_GEOCODING_BASE_URL ??
      'https://geocoding-api.open-meteo.com/v1/search',
    forecastBaseUrl:
      process.env.WEATHER_FORECAST_BASE_URL ??
      'https://api.open-meteo.com/v1/forecast',
    defaultUnits: process.env.WEATHER_DEFAULT_UNITS ?? 'metric',
  },
});
