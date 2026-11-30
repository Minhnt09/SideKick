import { categories, type Expense } from '../db/schemas';
export function expenseSummary(
  rows: ReadonlyArray<Pick<Expense, 'date' | 'amount' | 'category'>>,
  selectedDate: string,
) {
  const totals = new Map<Expense['category'], number>();
  let day = 0,
    month = 0;
  for (const row of rows) {
    if (row.date === selectedDate) day += row.amount;
    if (row.date.slice(0, 7) !== selectedDate.slice(0, 7)) continue;
    month += row.amount;
    totals.set(row.category, (totals.get(row.category) ?? 0) + row.amount);
  }
  return {
    day,
    month,
    groups: categories.map((category) => ({ category, amount: totals.get(category) ?? 0 })),
  };
}
