const API_PAGE_RESULT = Symbol('extroly.api-page-result');

export interface ApiPageResult<T> {
  readonly items: T[];
  readonly cursor: string | null;
  readonly hasMore: boolean;
  readonly [API_PAGE_RESULT]: true;
}

export function apiPage<T>(items: T[], cursor: string | null, hasMore: boolean): ApiPageResult<T> {
  return { items, cursor, hasMore, [API_PAGE_RESULT]: true };
}

export function isApiPageResult(value: unknown): value is ApiPageResult<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    API_PAGE_RESULT in value &&
    (value as ApiPageResult<unknown>)[API_PAGE_RESULT] === true
  );
}
