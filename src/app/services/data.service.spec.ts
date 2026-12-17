import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';
import { DataService } from './data.service';

describe('DataService session lifecycle', () => {
  it('discards a pending local database when the session becomes a guest', async () => {
    const config = signal({ enabled: false });
    TestBed.configureTestingModule({
      providers: [
        {
          provide: AuthService,
          useValue: { ready: signal(true), user: signal(null), config },
        },
      ],
    });
    const service = TestBed.inject(DataService);
    const app = TestBed.inject(ApplicationRef);
    TestBed.tick();
    expect(service.scope()).toBe('local');
    expect(service.ready()).toBe(false);
    config.set({ enabled: true });
    TestBed.tick();
    await app.whenStable();
    expect(service.scope()).toBe('signed-out');
    expect(service.ready()).toBe(true);
    expect(service.loadFailed()).toBe(false);
    expect(() => service.db).toThrow();

    config.set({ enabled: false });
    TestBed.tick();
    await app.whenStable();
    const db = service.db;
    expect(db.name).toBe('lich-ai');
    config.set({ enabled: true });
    TestBed.tick();
    expect(db.writable).toBe(false);
    expect(() => service.operations).toThrow();
  });
  it('keeps the public device workspace isolated from restricted guest sessions', async () => {
    const config = signal({ enabled: true, deviceWorkspace: true, registration: 'public' });
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { ready: signal(true), user: signal(null), config } },
      ],
    });
    const service = TestBed.inject(DataService);
    const app = TestBed.inject(ApplicationRef);
    TestBed.tick();
    await app.whenStable();
    const db = service.db;
    expect(db.name).toBe('sidekick-device');
    expect(db.accountId).toBeUndefined();
    expect(service.engine).toBeUndefined();
    config.update((current) => ({ ...current, registration: 'invite' }));
    TestBed.tick();
    await app.whenStable();
    expect(service.scope()).toBe('signed-out');
    expect(db.writable).toBe(false);
    expect(() => service.db).toThrow();
  });
});
