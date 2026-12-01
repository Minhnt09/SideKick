import { Injectable, DestroyRef, inject, signal } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';
@Injectable({ providedIn: 'root' })
export class PwaService {
  readonly ready = signal(false);
  readonly updating = signal(false);
  readonly error = signal('');
  private readonly updates = inject(SwUpdate, { optional: true });
  constructor() {
    const subscription = this.updates?.versionUpdates.subscribe((event) => {
      if (event.type === 'VERSION_READY') this.ready.set(true);
    });
    const check = () => {
      if (this.updates?.isEnabled && navigator.onLine)
        void this.updates.checkForUpdate().catch(() => false);
    };
    window.addEventListener('focus', check);
    const interval = setInterval(check, 60 * 60 * 1000);
    inject(DestroyRef).onDestroy(() => {
      subscription?.unsubscribe();
      window.removeEventListener('focus', check);
      clearInterval(interval);
    });
  }
  async reload(blocked: boolean): Promise<void> {
    if (blocked || this.updating()) return;
    this.updating.set(true);
    this.error.set('');
    try {
      if (this.updates?.isEnabled) await this.updates.activateUpdate();
      location.reload();
    } catch {
      this.error.set('Chưa cập nhật được. Kiểm tra mạng rồi thử lại.');
      this.updating.set(false);
    }
  }
}
