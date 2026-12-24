import { computed, inject, linkedSignal } from '@angular/core';
import { DataService } from './data.service';

// View preferences are per account and browser, independent of synced documents.
export function preference(name: string) {
  const data = inject(DataService);
  const key = computed(() => 'sidekick:' + data.scope() + ':' + name);
  const value = linkedSignal(() => {
    const id = key();
    try {
      const rows: unknown = JSON.parse(localStorage.getItem(id) ?? '{}');
      if (rows && typeof rows === 'object')
        return new Map(
          Object.entries(rows).filter((e): e is [string, string] => typeof e[1] === 'string'),
        );
    } catch {
      /* Storage may be disabled. */
    }
    return new Map<string, string>();
  });
  return {
    get: (id: string) => value().get(id),
    set(id: string, label: string) {
      const next = new Map(value());
      if (label) next.set(id, label);
      else next.delete(id);
      value.set(next);
      try {
        localStorage.setItem(key(), JSON.stringify(Object.fromEntries(next)));
      } catch {
        /* Keep the preference for this session. */
      }
    },
  };
}
