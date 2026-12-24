import { wireDescription } from './task-fields';
import { isISODate } from '../lib/date';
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
    return !value.startsWith('0000-') && isISODate(value);
  }, 'Ngày không tồn tại.'),
);
const metadata = {
  id: string().check(
    minLength(1),
    maxLength(512),
    refine((value) => !value.includes('\u0000'), 'ID không được chứa ký tự rỗng.'),
  ),
  createdAt: iso.datetime().check(refine((value) => !value.startsWith('0000-'))),
  updatedAt: iso.datetime().check(refine((value) => !value.startsWith('0000-'))),
  rev: int().check(minimum(1), maximum(2147483647)),
};
const noNull = () =>
  refine(
    (value) => typeof value === 'string' && !value.includes('\u0000'),
    'Nội dung không được chứa ký tự rỗng.',
  );
const title = string().check(trim(), minLength(1), maxLength(120), noNull());
export const colors = ['blue', 'green', 'orange', 'purple', 'cyan', 'slate', 'lavender', 'rose'] as const;
export const categories = [
  'food',
  'transport',
  'shopping',
  'bills',
  'fun',
  'health',
  'other',
] as const;
const choice=optional(int().check(minimum(0),maximum(2)));
export const taskSchema = strictObject({
  ...metadata,
  title,
  date: optional(dateSchema),
  start: optional(int().check(minimum(0), maximum(1439))),
  end: optional(int().check(minimum(1), maximum(1440))),
  status: enumeration(['todo', 'done']),
  color: enumeration(colors),
  progress: optional(int().check(minimum(0),maximum(99))),
  job: choice, priority: choice, stage: choice, due: optional(dateSchema), focusDay: optional(dateSchema),
  description: optional(string().check(maxLength(2000), noNull())),
  createdBy: enumeration(['manual', 'quick']),
}).check(
  refine(task => (wireDescription(task)?.length??0)<=2000, 'Ghi chú quá dài.'),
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
  body: string().check(maxLength(50000), noNull()),
});
export type Task = Infer<typeof taskSchema>;
export type Expense = Infer<typeof expenseSchema>;
export type Note = Infer<typeof noteSchema>;
export const incomeSources = ['salary', 'bonus', 'business', 'gift', 'other'] as const;
export const incomeSchema = strictObject({
  ...metadata,
  date: dateSchema,
  text: title,
  amount: int().check(minimum(1), maximum(999999999)),
  source: enumeration(incomeSources),
  createdBy: enumeration(['manual', 'quick']),
});
// The month itself is the per-account primary key. Zero disables the limit
// without discarding the revision needed for conflict checks on reactivation.
export const budgetSchema = strictObject({
  ...metadata,
  id: string().check(regex(/^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$/)),
  cap: int().check(minimum(0), maximum(999999999)),
});
export type Income = Infer<typeof incomeSchema>;
export type MonthlyBudget = Infer<typeof budgetSchema>;
export type RecordValue = Task | Expense | Note | Income | MonthlyBudget;
export type TableName = 'tasks' | 'expenses' | 'notes' | 'incomes' | 'monthlyBudgets';
export function validate(table: TableName, value: unknown): RecordValue {
  if (table === 'tasks') return taskSchema.parse(value);
  if (table === 'expenses') return expenseSchema.parse(value);
  if (table === 'incomes') return incomeSchema.parse(value);
  if (table === 'monthlyBudgets') return budgetSchema.parse(value);
  return noteSchema.parse(value);
}
