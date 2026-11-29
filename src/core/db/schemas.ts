import { z } from 'zod';

export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Ngày không tồn tại.');
const metadata = {
  id: z.string().min(1),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  rev: z.number().int().positive(),
};
const title = z.string().trim().min(1).max(120);
export const colors = ['blue', 'green', 'orange', 'purple', 'cyan', 'slate'] as const;
export const categories = ['food', 'transport', 'shopping', 'bills', 'fun', 'health', 'other'] as const;
export const taskSchema = z.object({
  ...metadata, title, date: dateSchema.optional(),
  start: z.number().int().min(0).max(1439).optional(),
  end: z.number().int().min(1).max(1440).optional(),
  status: z.enum(['todo', 'done']), color: z.enum(colors),
  description: z.string().max(2000).optional(),
  createdBy: z.enum(['manual', 'quick']),
}).strict().refine(task => {
  if (task.date === undefined) return task.start === undefined && task.end === undefined;
  return task.start !== undefined && task.end !== undefined && task.end > task.start;
}, 'Chọn đủ ngày, giờ bắt đầu và giờ kết thúc sau giờ bắt đầu.');
export const expenseSchema = z.object({
  ...metadata, date: dateSchema, text: title,
  amount: z.number().int().min(1).max(999999999),
  category: z.enum(categories), createdBy: z.enum(['manual', 'quick']),
}).strict();
export const noteSchema = z.object({
  ...metadata, title, body: z.string().max(50000),
}).strict();
export type Task = z.infer<typeof taskSchema>;
export type Expense = z.infer<typeof expenseSchema>;
export type Note = z.infer<typeof noteSchema>;
export type RecordValue = Task | Expense | Note;
export type TableName = 'tasks' | 'expenses' | 'notes';
export function validate(table: TableName, value: unknown): RecordValue {
  if (table === 'tasks') return taskSchema.parse(value);
  if (table === 'expenses') return expenseSchema.parse(value);
  return noteSchema.parse(value);
}
