import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  IToolRegistry,
  ToolDefinition,
  ToolInvocationResult,
} from '../../interfaces/tool.interface';
import { TenantScreeningService } from '../tenant-screening/tenant-screening.service';
import {
  evaluateArithmeticExpression,
  extractArithmeticExpression,
} from './calculator.util';
import {
  parseWeatherQuery,
  weatherCodeToDescription,
} from './weather.util';
import { formatCurrentDateDay } from './date-day.util';
import { extractTenantApplication } from './tenant-screening.util';

interface GeocodingResponse {
  results?: Array<{
    name: string;
    country?: string;
    admin1?: string;
    latitude: number;
    longitude: number;
    timezone?: string;
  }>;
}

interface ForecastResponse {
  current?: {
    time: string;
    temperature_2m: number;
    apparent_temperature: number;
    weather_code: number;
    wind_speed_10m: number;
  };
  hourly?: {
    time: string[];
    temperature_2m: number[];
    apparent_temperature: number[];
    precipitation_probability: number[];
    weather_code: number[];
  };
}

@Injectable()
export class MockToolRegistryService implements IToolRegistry {
  constructor(
    private readonly configService: ConfigService,
    private readonly tenantScreeningService: TenantScreeningService,
  ) {}

  private readonly tools: ToolDefinition[] = [
    {
      name: 'search',
      description: 'Search for information (mocked)',
    },
    {
      name: 'calculator',
      description: 'Perform basic arithmetic calculations',
    },
    {
      name: 'weather',
      description: 'Look up current weather and short-term forecasts',
    },
    {
      name: 'date_day',
      description: 'Get the current date and day of week',
    },
    {
      name: 'tenant_screening',
      description: 'Screen a tenant application and return a score and decision',
    },
  ];

  async listTools(): Promise<ToolDefinition[]> {
    return this.tools;
  }

  async invoke(
    toolName: string,
    input: Record<string, unknown>,
  ): Promise<ToolInvocationResult> {
    if (toolName === 'calculator') {
      return this.invokeCalculator(input);
    }
    if (toolName === 'weather') {
      return this.invokeWeather(input);
    }
    if (toolName === 'date_day') {
      return this.invokeDateDay();
    }
    if (toolName === 'tenant_screening') {
      return this.invokeTenantScreening(input);
    }

    return {
      toolName,
      output: `Mock result from ${toolName} with input: ${JSON.stringify(input)}`,
    };
  }

  private async invokeCalculator(
    input: Record<string, unknown>,
  ): Promise<ToolInvocationResult> {
    const rawQuery =
      typeof input.query === 'string'
        ? input.query
        : typeof input.expression === 'string'
          ? input.expression
          : '';
    const expression = extractArithmeticExpression(rawQuery);

    if (!expression) {
      return {
        toolName: 'calculator',
        output:
          'Calculator error: please provide a basic arithmetic expression using numbers, +, -, *, /, decimals, and parentheses.',
      };
    }

    try {
      const result = evaluateArithmeticExpression(expression);
      return {
        toolName: 'calculator',
        output: `Calculator result: ${expression} = ${result}`,
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unknown calculation error';
      return {
        toolName: 'calculator',
        output: `Calculator error: ${message}`,
      };
    }
  }

  private async invokeWeather(
    input: Record<string, unknown>,
  ): Promise<ToolInvocationResult> {
    const rawQuery =
      typeof input.query === 'string'
        ? input.query
        : typeof input.location === 'string'
          ? `weather in ${input.location}`
          : '';

    const details = parseWeatherQuery(rawQuery);
    if (!details.location) {
      return {
        toolName: 'weather',
        output:
          'Weather error: please provide a city or town name, for example "weather in Dubai" or "next 24 hours forecast for Islamabad".',
      };
    }

    try {
      const place = await this.geocodeLocation(details.location);
      if (!place) {
        return {
          toolName: 'weather',
          output: `Weather error: I could not find a matching city or town for "${details.location}".`,
        };
      }

      const forecast = await this.fetchForecast(
        place.latitude,
        place.longitude,
        place.timezone,
      );

      const placeLabel = [place.name, place.admin1, place.country]
        .filter(Boolean)
        .join(', ');

      if (details.mode === 'forecast') {
        return {
          toolName: 'weather',
          output: this.formatForecastSummary(
            placeLabel,
            details.forecastHours ?? 24,
            forecast,
          ),
        };
      }

      return {
        toolName: 'weather',
        output: this.formatCurrentWeather(placeLabel, forecast),
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unknown weather lookup error';
      return {
        toolName: 'weather',
        output: `Weather error: ${message}`,
      };
    }
  }

  private async geocodeLocation(location: string) {
    const baseUrl =
      this.configService.get<string>('weather.geocodingBaseUrl') ??
      'https://geocoding-api.open-meteo.com/v1/search';
    const url = new URL(baseUrl);
    url.searchParams.set('name', location);
    url.searchParams.set('count', '5');
    url.searchParams.set('language', 'en');
    url.searchParams.set('format', 'json');

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`geocoding request failed with status ${response.status}`);
    }

    const data = (await response.json()) as GeocodingResponse;
    return data.results?.[0] ?? null;
  }

  private async fetchForecast(
    latitude: number,
    longitude: number,
    timezone?: string,
  ): Promise<ForecastResponse> {
    const baseUrl =
      this.configService.get<string>('weather.forecastBaseUrl') ??
      'https://api.open-meteo.com/v1/forecast';
    const units =
      this.configService.get<string>('weather.defaultUnits') ?? 'metric';
    const url = new URL(baseUrl);
    url.searchParams.set('latitude', String(latitude));
    url.searchParams.set('longitude', String(longitude));
    url.searchParams.set(
      'current',
      'temperature_2m,apparent_temperature,weather_code,wind_speed_10m',
    );
    url.searchParams.set(
      'hourly',
      'temperature_2m,apparent_temperature,precipitation_probability,weather_code',
    );
    url.searchParams.set('forecast_days', '3');
    url.searchParams.set('timezone', timezone ?? 'auto');
    if (units === 'metric') {
      url.searchParams.set('temperature_unit', 'celsius');
      url.searchParams.set('wind_speed_unit', 'kmh');
    }

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`forecast request failed with status ${response.status}`);
    }

    return (await response.json()) as ForecastResponse;
  }

  private formatCurrentWeather(
    placeLabel: string,
    forecast: ForecastResponse,
  ): string {
    if (!forecast.current) {
      throw new Error('current weather data was unavailable');
    }

    const current = forecast.current;
    return [
      `Current weather for ${placeLabel}:`,
      `Temperature: ${current.temperature_2m} C (feels like ${current.apparent_temperature} C).`,
      `Conditions: ${weatherCodeToDescription(current.weather_code)}.`,
      `Wind: ${current.wind_speed_10m} km/h.`,
      `Observed at: ${current.time}.`,
    ].join(' ');
  }

  private formatForecastSummary(
    placeLabel: string,
    hours: 24 | 48,
    forecast: ForecastResponse,
  ): string {
    const hourly = forecast.hourly;
    if (
      !hourly ||
      hourly.time.length === 0 ||
      hourly.temperature_2m.length === 0
    ) {
      throw new Error('forecast data was unavailable');
    }

    const sliceLength = Math.min(hours, hourly.time.length);
    const temperatures = hourly.temperature_2m.slice(0, sliceLength);
    const rainChances = hourly.precipitation_probability.slice(0, sliceLength);
    const codes = hourly.weather_code.slice(0, sliceLength);
    const startTime = hourly.time[0];
    const endTime = hourly.time[sliceLength - 1];
    const minTemp = Math.min(...temperatures);
    const maxTemp = Math.max(...temperatures);
    const maxRainChance = Math.max(...rainChances);
    const dominantCondition = weatherCodeToDescription(codes[0] ?? 0);

    return [
      `${hours}-hour forecast for ${placeLabel}:`,
      `From ${startTime} to ${endTime}.`,
      `Temperature range: ${minTemp} C to ${maxTemp} C.`,
      `Conditions start as ${dominantCondition}.`,
      `Highest precipitation chance: ${maxRainChance}%.`,
    ].join(' ');
  }

  private async invokeDateDay(): Promise<ToolInvocationResult> {
    return {
      toolName: 'date_day',
      output: formatCurrentDateDay(),
    };
  }

  private async invokeTenantScreening(
    input: Record<string, unknown>,
  ): Promise<ToolInvocationResult> {
    const application = extractTenantApplication(input);
    if (!application) {
      return {
        toolName: 'tenant_screening',
        output:
          'Tenant screening error: please provide structured applicant details in metadata.application before screening.',
      };
    }

    const result = this.tenantScreeningService.screen(application);
    return {
      toolName: 'tenant_screening',
      output: this.tenantScreeningService.formatResult(result),
    };
  }
}
