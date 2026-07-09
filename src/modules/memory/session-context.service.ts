import { Injectable } from '@nestjs/common';
import { SessionState } from '../../types/orchestration.types';

@Injectable()
export class SessionContextService {
  buildPromptContext(
    sessionState: SessionState | null,
    query: string,
  ): {
    resolvedQuery: string;
    transcriptSnippet: string;
    subject?: string;
  } {
    const subject = sessionState?.activeContext?.subject;
    const transcriptSnippet = (sessionState?.history ?? [])
      .slice(-4)
      .map(
        (entry) =>
          `User: ${entry.query}\nAssistant: ${entry.answer}`,
      )
      .join('\n');

    const followUpPattern =
      /\b(it|its|they|them|that|this|the capital|the population|the currency|the language)\b/i;
    const needsSubject = followUpPattern.test(query) && subject;

    const resolvedQuery = needsSubject
      ? `Active subject: ${subject}\nCurrent user query: ${query}`
      : query;

    return {
      resolvedQuery,
      transcriptSnippet,
      subject,
    };
  }

  updateActiveContext(
    sessionState: SessionState | null,
    query: string,
  ): SessionState['activeContext'] {
    const previous = sessionState?.activeContext;
    const extractedSubject = this.extractSubject(query) ?? previous?.subject;

    return {
      subject: extractedSubject,
      entities: extractedSubject ? [extractedSubject] : previous?.entities ?? [],
      lastUserIntent: this.detectIntent(query),
    };
  }

  private extractSubject(query: string): string | undefined {
    const match = query.match(
      /\b(?:about|of|in|for)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/,
    );
    if (match?.[1]) {
      return match[1];
    }

    const leadingSubject = query.match(/^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)\b/);
    return leadingSubject?.[1];
  }

  private detectIntent(query: string): string {
    const normalized = query.toLowerCase();
    if (normalized.includes('capital')) return 'capital';
    if (normalized.includes('population')) return 'population';
    if (normalized.includes('currency')) return 'currency';
    if (normalized.includes('language')) return 'language';
    return 'general';
  }
}
