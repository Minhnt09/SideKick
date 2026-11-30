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
