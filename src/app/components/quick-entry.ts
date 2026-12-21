import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Workspace } from '../workspace';
import { needsTaskLookup, parseCommand, MAX_COMMAND_LENGTH, type ParseResult } from '../../core/parser/rule-parser';
import { formatTime } from '../../core/lib/time';
import { formatDate } from '../../core/lib/date';
@Component({ selector: 'app-quick-entry', templateUrl: './quick-entry.html' })
export class QuickEntry {
  readonly inline = input(false);
  readonly state = inject(Workspace);
  readonly open = signal(false);
  readonly visible = computed(
    () =>
      !this.state.guest() &&
      (this.inline() || this.state.calendar.wide() || this.open() || this.state.quickRequested()),
  );
  readonly result = signal<ParseResult | undefined>(undefined);
  readonly input = viewChild<ElementRef<HTMLInputElement>>('command');
  readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  readonly keyboardOffset = signal(0);
  readonly date = formatDate;
  readonly time = formatTime;
  constructor() {
    effect(() => {
      this.state.service.scope();
      this.open.set(false);
      this.result.set(undefined);
    });
    effect(() => {
      const input = this.input()?.nativeElement;
      if (input && !this.state.calendar.wide() && (!this.inline() || this.state.quickRequested()))
        setTimeout(() => input.focus({ preventScroll: !this.inline() }));
    });
    effect((onCleanup) => {
      if (this.inline()) return;
      const panel = this.panel()?.nativeElement;
      const resize = () => {
        const view = window.visualViewport,
          offset = view ? Math.max(0, window.innerHeight - view.height - view.offsetTop) : 0;
        this.keyboardOffset.set(offset);
        this.state.noticeInset.set(
          panel && !this.state.calendar.wide()
            ? panel.getBoundingClientRect().height +
                (this.state.calendar.wide() ? 0 : Math.max(56, offset)) +
                8
            : this.state.calendar.wide() ? 16 : 128,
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
  readonly maxLength = MAX_COMMAND_LENGTH;
  private tooLong(): void {
    this.result.set({
      kind: 'error',
      code: 'INPUT',
      message: 'Tối đa 500 ký tự. Rút ngắn câu rồi thử lại.',
      suggestions: [],
    });
  }
  paste(event: ClipboardEvent): void {
    const field = this.input()?.nativeElement;
    const text = event.clipboardData?.getData('text') ?? '';
    const selected = (field?.selectionEnd ?? 0) - (field?.selectionStart ?? 0);
    if (this.state.quickText().length - selected + text.length > this.maxLength) {
      event.preventDefault();
      this.tooLong();
    }
  }
  change(value: string): void {
    if (value.length > this.maxLength) {
      this.tooLong();
      const field = this.input()?.nativeElement;
      if (field) field.value = this.state.quickText();
      return;
    }
    this.state.quickText.set(value);
    this.result.set(undefined);
  }
  toggle(): void {
    if (
      !this.state.requireAccount(() => this.state.quickRequested.set(true), {
        kind: 'quick',
        screen: this.state.screen(),
        date: this.state.selectedDate(),
      })
    )
      return;
    const wasVisible = this.visible();
    this.state.quickRequested.set(false);
    this.open.set(!wasVisible);
  }
  suggest(value: string): void {
    this.change(value);
    this.input()?.nativeElement.focus({ preventScroll: true });
  }
  async submit(intent?: 'task' | 'expense', taskId?: string): Promise<void> {
    if (this.state.busy()) return;
    const command = this.state.quickText();
    await this.state.perform(async () => {
      const operations = this.state.service.operations;
      // A second commit may precede the liveQuery notification for the first.
      // Resolve duplicate names against committed records, never a stale view.
      const tasks = needsTaskLookup(command) ? await operations.db.tasks.toArray() : [];
      if (this.state.service.operations !== operations || this.state.quickText() !== command) return;
      const result = parseCommand(command, {
        today: this.state.calendar.today(),
        tasks,
        intent,
        taskId,
      });
      this.result.set(result);
      if (result.kind !== 'ready') return;
      const entry = await operations.applyBatch(result.changes);
      if (this.state.service.operations !== operations) return;
      this.state.success(result.summary, entry);
      if (this.state.quickText() === command) {
        this.state.quickText.set('');
        this.result.set(undefined);
      }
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
