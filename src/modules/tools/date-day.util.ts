const DATE_DAY_QUERY =
  /\b(current date|today'?s date|what date is it|what is the date|what day is it|today'?s day|day and date|current day)\b/i;

export function isDateDayQuery(query: string): boolean {
  return DATE_DAY_QUERY.test(query);
}

export function formatCurrentDateDay(now: Date = new Date()): string {
  const weekday = now.toLocaleDateString('en-US', { weekday: 'long' });
  const date = now.toISOString().slice(0, 10);
  return `Today is ${weekday}, ${date}.`;
}
