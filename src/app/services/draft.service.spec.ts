import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DraftService } from './draft.service';

@Component({ standalone: true, template: '' })
class DraftConsumer {
  readonly draft = inject(DraftService);
}

describe('DraftService', () => {
  it('giữ bản nháp khi component tiêu thụ được tạo lại', () => {
    TestBed.configureTestingModule({ imports: [DraftConsumer] });
    const first = TestBed.createComponent(DraftConsumer);
    first.componentInstance.draft.set('title', 'Bản nháp chưa lưu');
    first.componentInstance.draft.set('date', '2026-12-03');
    first.componentInstance.draft.set('end', '24:00');
    first.destroy();
    const second = TestBed.createComponent(DraftConsumer);
    expect(second.componentInstance.draft.value()).toMatchObject({
      title: 'Bản nháp chưa lưu',
      date: '2026-12-03',
      end: '24:00',
    });
  });
});

it('tách bản nháp theo tài khoản, giữ qua tải lại và bỏ bản đã lưu', () => {
  const service = TestBed.inject(DraftService);
  const a = 'draft-fixture-a',
    b = 'draft-fixture-b';
  try {
    service.switchScope(a);
    service.set('title', 'Nháp riêng A');
    service.set('expectedRev', 7);
    service.set('screen', 'Note');
    service.switchScope(b);
    expect(service.value().title).toBe('');
    expect(service.pending()).toBe(false);
    service.set('title', 'Nháp riêng B');
    const reloaded = TestBed.runInInjectionContext(() => new DraftService());
    reloaded.switchScope(a);
    expect(reloaded.value()).toMatchObject({
      title: 'Nháp riêng A',
      expectedRev: 7,
      screen: 'Note',
    });
    expect(reloaded.pending()).toBe(true);
    reloaded.markSaved();
    reloaded.switchScope(a);
    expect(reloaded.value().title).toBe('');
    reloaded.switchScope(b);
    expect(reloaded.value().title).toBe('Nháp riêng B');
  } finally {
    localStorage.removeItem('sidekick-draft-' + a);
    localStorage.removeItem('sidekick-draft-' + b);
  }
});
