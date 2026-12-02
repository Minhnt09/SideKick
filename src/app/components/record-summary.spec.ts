import { TestBed } from '@angular/core/testing';
import { RecordSummary } from './record-summary';
import type { Task, Expense } from '../../core/db/schemas';

describe('record comparison', () => {
  it('shows times, colour and changed fields for schedule-only conflicts', async () => {
    const fixture = TestBed.createComponent(RecordSummary);
    const task: Task = { id: 'task', title: 'Họp', date: '2026-12-02', start: 540, end: 600, status: 'todo', color: 'blue', rev: 1, createdAt: '2026-12-02T00:00:00Z', updatedAt: '2026-12-02T00:00:00Z', createdBy: 'manual' };
    fixture.componentRef.setInput('rows', [task]);
    fixture.componentRef.setInput('compare', [{ ...task, start: 600, end: 660, color: 'green' }]);
    await fixture.whenStable();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('09:00–10:00');
    expect(text).toContain('Xanh dương');
    expect(text).toContain('Khác nhau: Giờ bắt đầu, Giờ kết thúc, Màu');
  });
  it('shows expense categories so category-only conflicts can be compared', async () => {
    const fixture = TestBed.createComponent(RecordSummary);
    const expense: Expense = { id: 'expense', text: 'Chi tiêu', amount: 10000, category: 'food', date: '2026-12-02', rev: 1, createdAt: '2026-12-02T00:00:00Z', updatedAt: '2026-12-02T00:00:00Z', createdBy: 'manual' };
    fixture.componentRef.setInput('rows', [expense]);
    fixture.componentRef.setInput('compare', [{ ...expense, category: 'other' }]);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Ăn uống');
    expect(fixture.nativeElement.textContent).toContain('Khác nhau: Nhóm chi');
  });

});
