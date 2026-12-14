import { computed, linkedSignal, type Signal } from '@angular/core';
import { categories, type Expense } from '../../core/db/schemas';

type Options = { hidden: boolean; monthly: boolean; byDay: boolean; category: Expense['category'] };
const key = (scope: string) => 'sidekick-finance-v1-' + scope;
function read(scope: string): Options {
  let data: Partial<Options> = {};
  try {
    data = JSON.parse(localStorage.getItem(key(scope)) ?? '{}') ?? {};
  } catch {
    /* Storage may be blocked. */
  }
  return {
    hidden: data.hidden === true,
    monthly: data.monthly === true,
    byDay: data.byDay === true,
    category: data.category && categories.includes(data.category) ? data.category : 'other',
  };
}
export class FinancePreferences {
  private readonly options;
  readonly hidden = computed(() => this.options().hidden);
  readonly monthly = computed(() => this.options().monthly);
  readonly byDay = computed(() => this.options().byDay);
  readonly category = computed(() => this.options().category);
  constructor(private readonly scope: Signal<string>) {
    this.options = linkedSignal(() => read(scope()));
  }
  set(change: Partial<Options>) {
    const scope = this.scope();
    if (!scope) return;
    const options = { ...this.options(), ...change };
    this.options.set(options);
    try {
      localStorage.setItem(key(scope), JSON.stringify(options));
    } catch {
      /* Keep in memory. */
    }
  }
}
