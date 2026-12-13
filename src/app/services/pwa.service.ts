import { Injectable, DestroyRef, inject, signal } from '@angular/core';
import {
  CACHE_STALL_MS,
  type CacheProgress,
  cacheProbeDelay,
  inspectCache,
  warmCache,
} from './offline-cache';
import { SwUpdate } from '@angular/service-worker';
@Injectable({ providedIn: 'root' })
export class PwaService {
  readonly ready = signal(false);
  readonly updating = signal(false);
  readonly error = signal('');
  private readonly updates = inject(SwUpdate, { optional: true });
  readonly offline = signal<'loading' | 'ready' | 'paused' | 'failed' | 'unsupported'>('loading');
  readonly online = signal(navigator.onLine);
  readonly resources = signal<CacheProgress | null>(null);
  readonly firstReadyMs = signal<number | null>(null);
  private timer?: number;
  private generation = 0;
  private destroyed = false;
  private readonly warmed = new WeakSet<ServiceWorker>();
  private readonly prefetch = (worker: ServiceWorker, paths: string[]) => {
    if (this.destroyed || !navigator.onLine || this.warmed.has(worker)) return;
    this.warmed.add(worker);
    void warmCache(worker, paths).then(() => {
      if (navigator.serviceWorker.controller === worker && this.offline() === 'loading') {
        void this.refresh();
      }
    });
  };
  private readonly monitor = () => {
    this.online.set(navigator.onLine);
    void this.refresh();
  };

  retry(): void {
    this.offline.set('loading');
    void this.refresh(true);
  }

  private async refresh(repair = false, started = performance.now()): Promise<void> {
    if (this.destroyed) return;
    const id = ++this.generation;
    window.clearTimeout(this.timer);
    try {
      let snapshot: CacheProgress | null = null;
      const state = await inspectCache((value) => (snapshot = value), this.prefetch);
      if (id !== this.generation) return;
      this.resources.set(snapshot);
      if (state === 'ready') {
        if (this.firstReadyMs() === null) this.firstReadyMs.set(Math.round(performance.now()));
        const controller = navigator.serviceWorker.controller;
        if (controller) this.warmed.add(controller);
        this.offline.set('ready');
        return;
      }
      if (!navigator.onLine) {
        this.offline.set('paused');
        return;
      }
      if (repair && (state === 'degraded' || !navigator.serviceWorker.controller)) {
        // A failed first prefetch can leave Angular serving existing tabs only.
        // Restart the same worker without unregistering it or clearing user data.
        const url = navigator.serviceWorker.controller?.scriptURL;
        await navigator.serviceWorker.register(
          url?.endsWith('?retry') ? '/ngsw-worker.js' : '/ngsw-worker.js?retry',
        );
        if (id !== this.generation) return;
      } else if (state !== 'loading') {
        this.offline.set('failed');
        return;
      }
      // Keep checking slow installs even after offering a manual retry.
      const elapsed = performance.now() - started;
      const stalled = elapsed >= CACHE_STALL_MS;
      const waiting = !!navigator.serviceWorker.controller && !snapshot;
      this.offline.set(stalled ? 'failed' : 'loading');
      this.timer = window.setTimeout(
        () => void this.refresh(false, started),
        cacheProbeDelay(elapsed, waiting),
      );
    } catch {
      if (id !== this.generation) return;
      this.resources.set(null);
      this.offline.set(navigator.onLine ? 'failed' : 'paused');
    }
  }

  constructor() {
    const destroy = inject(DestroyRef);
    if (this.updates?.isEnabled && navigator.serviceWorker && 'caches' in window) {
      const reconnect = () => {
        this.online.set(true);
        void this.refresh(true);
      };
      this.monitor();
      const onVisible = () => {
        if (!document.hidden) this.monitor();
      };
      window.addEventListener('online', reconnect);
      window.addEventListener('offline', this.monitor);
      document.addEventListener('visibilitychange', onVisible);
      window.addEventListener('focus', this.monitor);
      navigator.serviceWorker.addEventListener('controllerchange', this.monitor);
      destroy.onDestroy(() => {
        this.destroyed = true;
        ++this.generation;
        window.clearTimeout(this.timer);
        window.removeEventListener('online', reconnect);
        window.removeEventListener('offline', this.monitor);
        document.removeEventListener('visibilitychange', onVisible);
        window.removeEventListener('focus', this.monitor);
        navigator.serviceWorker.removeEventListener('controllerchange', this.monitor);
      });
    } else this.offline.set('unsupported');
    const subscription = this.updates?.versionUpdates.subscribe((event) => {
      if (event.type === 'VERSION_READY') {
        this.ready.set(true);
        if (this.offline() !== 'unsupported') this.monitor();
      }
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
