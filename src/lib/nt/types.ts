export type NtTypeName =
  | 'boolean'
  | 'int'
  | 'double'
  | 'string'
  | 'boolean[]'
  | 'int[]'
  | 'double[]'
  | 'string[]';

export type NtValueTypeMap = {
  boolean: boolean;
  int: number;
  double: number;
  string: string;
  'boolean[]': boolean[];
  'int[]': number[];
  'double[]': number[];
  'string[]': string[];
};

export const NT4_TYPE_CODES: Record<NtTypeName, number> = {
  boolean: 0,
  double: 1,
  int: 2,
  string: 4,
  'boolean[]': 16,
  'double[]': 17,
  'int[]': 18,
  'string[]': 20
};

export interface NtTopic<K extends NtTypeName = NtTypeName> {
  readonly path: string;
  readonly type: K;
  readonly testValue: NtValueTypeMap[K];
  readonly interval?: number;
}

export const DEFAULT_NT_INTERVAL = 0.033;

export interface NtValue<T> {
  readonly hasValue: boolean;
  readonly value: T | null;
}

export function ntMissing<T>(): NtValue<T> {
  return { hasValue: false, value: null };
}

export function ntPresent<T>(value: T): NtValue<T> {
  return { hasValue: true, value };
}

export function resolveNtTopicPath(path: string): string {
  const withoutLeadingSlash = path.startsWith('/') ? path.slice(1) : path;
  if (withoutLeadingSlash.length === 0) {
    throw new Error(`Topic path must not be empty: "${path}"`);
  }
  return `Liana/${withoutLeadingSlash}`;
}

export function topicInterval(topic: NtTopic): number {
  const interval = topic.interval ?? DEFAULT_NT_INTERVAL;
  if (!Number.isFinite(interval) || interval <= 0) {
    throw new Error(`Topic interval must be positive: ${interval}`);
  }
  return interval;
}

export function convertNtPayload<K extends NtTypeName>(
  type: K,
  payload: unknown
): NtValueTypeMap[K] | null {
  if (payload === null || payload === undefined) return null;

  switch (type) {
    case 'boolean':
      return (typeof payload === 'boolean' ? payload : null) as NtValueTypeMap[K] | null;
    case 'int':
      return (
        typeof payload === 'number' && Number.isFinite(payload) ? Math.trunc(payload) : null
      ) as NtValueTypeMap[K] | null;
    case 'double':
      return (
        typeof payload === 'number' && Number.isFinite(payload) ? payload : null
      ) as NtValueTypeMap[K] | null;
    case 'string':
      return (typeof payload === 'string' ? payload : null) as NtValueTypeMap[K] | null;
    case 'boolean[]':
      if (!Array.isArray(payload) || payload.some((v) => typeof v !== 'boolean')) return null;
      return [...payload] as NtValueTypeMap[K];
    case 'int[]':
      if (!Array.isArray(payload) || payload.some((v) => typeof v !== 'number' || !Number.isFinite(v)))
        return null;
      return payload.map((v) => Math.trunc(v)) as NtValueTypeMap[K];
    case 'double[]':
      if (!Array.isArray(payload) || payload.some((v) => typeof v !== 'number' || !Number.isFinite(v)))
        return null;
      return payload.map((v) => Number(v)) as NtValueTypeMap[K];
    case 'string[]':
      if (!Array.isArray(payload)) return null;
      return payload.map((v) => String(v)) as NtValueTypeMap[K];
  }
}

export function cloneNtValue<T>(value: T): T {
  if (Array.isArray(value)) {
    return [...value] as unknown as T;
  }
  return value;
}

export function formatNtValue(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') {
    return Number.isInteger(value) ? String(value) : value.toFixed(2);
  }
  if (Array.isArray(value)) return `[${value.map((v) => String(v)).join(', ')}]`;
  return String(value);
}
