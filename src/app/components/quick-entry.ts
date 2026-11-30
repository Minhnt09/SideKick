import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Workspace } from '../workspace';
import { parseCommand, type ParseResult } from '../../core/parser/rule-parser';
import { today, formatTime } from '../../core/lib/time';
import { formatDate } from '../../core/lib/date';
@Component({ selector: 'app-quick-entry', templateUrl: './quick-entry.html' })
export class QuickEntry {
  readonly state = inject(Workspace);
  readonly open = signal(false);
  readonly visible = computed(() => this.state.calendar.wide() || this.open());
  readonly result = signal<ParseResult | undefined>(undefined);
  readonly input = viewChild<ElementRef<HTMLInputElement>>('command');
  readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  readonly keyboardOffset = signal(0);
  readonly date = formatDate;
  readonly time = formatTime;
  constructor() {
    effect(() => {
      const input = this.input()?.nativeElement;
      if (input && !this.state.calendar.wide())
        setTimeout(() => input.focus({ preventScroll: true }));
    });
    effect((onCleanup) => {
      const panel = this.panel()?.nativeElement;
      const resize = () => {
        const view = window.visualViewport,
          offset = view ? Math.max(0, window.innerHeight - view.height - view.offsetTop) : 0;
        this.keyboardOffset.set(offset);
        this.state.noticeInset.set(
          panel
            ? panel.getBoundingClientRect().height +
                (this.state.calendar.wide() ? 0 : Math.max(56, offset)) +
                8
            : 128,
        );
      };
      resize();
      const observer =
        panel && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : undefined;
      if (panel) observer?.observe(panel);
      window.visualViewport?.addEventListener('resize', resize);
      window.visualViewport?.addEventListener('scroll', resize);
      window.addEventListener('resize', resize);
      onCleanup(() => {
        observer?.disconnect();
        window.visualViewport?.removeEventListener('resize', resize);
        window.visualViewport?.removeEventListener('scroll', resize);
        window.removeEventListener('resize', resize);
      });
    });
    inject(DestroyRef).onDestroy(() => this.state.noticeInset.set(16));
  }
  change(value: string): void {
    this.state.quickText.set(value);
    this.result.set(undefined);
  }
  toggle(): void {
    this.open.update((value) => !value);
  }
  suggest(value: string): void {
    this.change(value);
    this.input()?.nativeElement.focus({ preventScroll: true });
  }
  async submit(intent?: 'task' | 'expense', taskId?: string): Promise<void> {
    if (this.state.busy()) return;
    const result = parseCommand(this.state.quickText(), {
      today: today(),
      tasks: this.state.service.data().tasks,
      intent,
      taskId,
    });
    this.result.set(result);
    if (result.kind !== 'ready') return;
    await this.state.perform(async () => {
      const entry = await this.state.service.operations.applyBatch(result.changes);
      this.state.success(result.summary, entry);
      this.state.quickText.set('');
      this.result.set(undefined);
    });
    if (this.state.error()) {
      this.result.set({
        kind: 'error',
        code: 'SAVE',
        message: this.state.error(),
        suggestions: ['Thêm việc gửi báo giá', '7h mai đi học', 'ăn cơm 40k'],
      });
      this.state.error.set('');
    }
  }
}
