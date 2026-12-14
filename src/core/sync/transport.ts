import { validate, type RecordValue, type TableName } from '../db/schemas';
import type { Command } from '../db/database';

export const tables: TableName[] = ['tasks', 'expenses', 'notes', 'incomes', 'monthlyBudgets'];
export type RemoteSnapshot = Record<TableName, RecordValue[]> & {
  readOnly: boolean;
  cursor?: string;
  versions?: { table: TableName; id: string; rev: number }[];
};
export interface Transport {
  send(command: Command): Promise<void>;
  pull(): Promise<RemoteSnapshot>;
  probe?(): Promise<{ cursor: string; readOnly: boolean }>;
}
const fields: Record<string, string> = {
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  createdBy: 'created_by',
};
export function encode(row: RecordValue): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(row)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [fields[k] ?? k, v]),
  );
}
export function decode(table: TableName, row: Record<string, unknown>): RecordValue {
  const reverse = Object.fromEntries(Object.entries(fields).map(([a, b]) => [b, a]));
  const data = Object.fromEntries(
    Object.entries(row)
      .filter(([k, v]) => k !== 'user_id' && v !== null)
      .map(([k, v]) => [reverse[k] ?? k, v]),
  );
  // Postgres emits +00:00; Zod ISO datetime deliberately accepts Z only.
  for (const key of ['createdAt', 'updatedAt']) {
    if (typeof data[key] === 'string') data[key] = data[key].replace(/\+00:00$/, 'Z');
  }
  return validate(table, data);
}
export class SyncError extends Error {
  constructor(
    readonly code: 'conflict' | 'auth' | 'readonly' | 'network' | 'rate' | 'invalid' | 'batch',
  ) {
    super(code);
  }
}
