import {
  string,
  int,
  strictObject,
  optional,
  minimum,
  maximum,
  minLength,
  maxLength,
  trim,
  regex,
  refine,
  enum as enumeration,
  iso,
  type infer as Infer,
} from 'zod/mini';

export const dateSchema = string().check(
  regex(/^\d{4}-\d{2}-\d{2}$/),
  refine((value) => {
    const date = new Date(value + 'T00:00:00Z');
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, 'Ngày không tồn tại.'),
);
const metadata = {
  id: string().check(minLength(1)),
  createdAt: iso.datetime(),
  updatedAt: iso.datetime(),
  rev: int().check(minimum(1)),
};
const title = string().check(trim(), minLength(1), maxLength(120));
export const colors = ['blue', 'green', 'orange', 'purple', 'cyan', 'slate'] as const;
export const categories = [
  'food',
  'transport',
  'shopping',
  'bills',
  'fun',
  'health',
  'other',
] as const;
export const taskSchema = strictObject({
  ...metadata,
  title,
  date: optional(dateSchema),
  start: optional(int().check(minimum(0), maximum(1439))),
  end: optional(int().check(minimum(1), maximum(1440))),
  status: enumeration(['todo', 'done']),
  color: enumeration(colors),
  description: optional(string().check(maxLength(2000))),
  createdBy: enumeration(['manual', 'quick']),
}).check(
  refine((task) => {
    if (task.date === undefined) return task.start === undefined && task.end === undefined;
    return task.start !== undefined && task.end !== undefined && task.end > task.start;
  }, 'Chọn đủ ngày, giờ bắt đầu và giờ kết thúc sau giờ bắt đầu.'),
);
export const expenseSchema = strictObject({
  ...metadata,
  date: dateSchema,
  text: title,
  amount: int().check(minimum(1), maximum(999999999)),
  category: enumeration(categories),
  createdBy: enumeration(['manual', 'quick']),
});
export const noteSchema = strictObject({
  ...metadata,
  title,
  body: string().check(maxLength(50000)),
});
export type Task = Infer<typeof taskSchema>;
export type Expense = Infer<typeof expenseSchema>;
export type Note = Infer<typeof noteSchema>;
export type RecordValue = Task | Expense | Note;
export type TableName = 'tasks' | 'expenses' | 'notes';
export function validate(table: TableName, value: unknown): RecordValue {
  if (table === 'tasks') return taskSchema.parse(value);
  if (table === 'expenses') return expenseSchema.parse(value);
  return noteSchema.parse(value);
}
