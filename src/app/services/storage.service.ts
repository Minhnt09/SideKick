import { Injectable, signal } from '@angular/core';
@Injectable({ providedIn: 'root' })
export class StorageService {
  readonly persistent = signal(false);
  private attempted = false;
  constructor() {
    void this.refresh();
  }
  async refresh(): Promise<void> {
    try {
      this.persistent.set((await navigator.storage?.persisted?.()) ?? false);
    } catch {
      this.persistent.set(false);
    }
  }
  async afterWrite(): Promise<void> {
    if (this.attempted) return;
    this.attempted = true;
    try {
      const already = (await navigator.storage?.persisted?.()) ?? false;
      this.persistent.set(already || (await navigator.storage?.persist?.()) || false);
    } catch {
      this.persistent.set(false);
    }
  }
}
