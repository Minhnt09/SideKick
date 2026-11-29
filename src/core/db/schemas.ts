import { string, number, object, enum as enumeration, iso, type infer as Infer } from 'zod';

export const dateSchema = string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Ngày không tồn tại.');
const metadata = {
  id: string().min(1),
  createdAt: iso.datetime(),
  updatedAt: iso.datetime(),
  rev: number().int().positive(),
};
const title = string().trim().min(1).max(120);
export const colors = ['blue', 'green', 'orange', 'purple', 'cyan', 'slate'] as const;
export const categories = ['food', 'transport', 'shopping', 'bills', 'fun', 'health', 'other'] as const;
export const taskSchema = object({
  ...metadata, title, date: dateSchema.optional(),
  start: number().int().min(0).max(1439).optional(),
  end: number().int().min(1).max(1440).optional(),
  status: enumeration(['todo', 'done']), color: enumeration(colors),
  description: string().max(2000).optional(),
  createdBy: enumeration(['manual', 'quick']),
}).strict().refine(task => {
  if (task.date === undefined) return task.start === undefined && task.end === undefined;
  return task.start !== undefined && task.end !== undefined && task.end > task.start;
}, 'Chọn đủ ngày, giờ bắt đầu và giờ kết thúc sau giờ bắt đầu.');
export const expenseSchema = object({
  ...metadata, date: dateSchema, text: title,
  amount: number().int().min(1).max(999999999),
  category: enumeration(categories), createdBy: enumeration(['manual', 'quick']),
}).strict();
export const noteSchema = object({
  ...metadata, title, body: string().max(50000),
}).strict();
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
