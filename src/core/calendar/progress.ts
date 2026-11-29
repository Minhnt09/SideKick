import { shiftDate } from '../lib/date';
export function weekProgress(tasks: readonly { date?: string; status: string }[], week: string) {
  const end = shiftDate(week, 6);
  const scheduled = tasks.filter(
    (task) => task.date !== undefined && task.date >= week && task.date <= end,
  );
  const done = scheduled.filter((task) => task.status === 'done').length;
  return {
    done,
    total: scheduled.length,
    complete: scheduled.length > 0 && done === scheduled.length,
  };
}
