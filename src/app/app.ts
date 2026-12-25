import { Finder } from './components/finder';
import { CapturePanel } from './components/capture-panel';
import { PwaDiagnostics } from './components/pwa-diagnostics';
import { Unscheduled } from './components/unscheduled';
import { Account } from './components/account';
import { PwaService } from './services/pwa.service';
import { ElementRef, viewChild, computed, effect, signal, afterEveryRender, DestroyRef } from '@angular/core';
import { Calendar } from './components/calendar';
import { RecordList } from './components/record-list';
import { RecordForm } from './components/record-form';
import { TaskDetails } from './components/task-details';
import { QuickEntry } from './components/quick-entry';
import { Autofocus } from './components/autofocus';
import { Component, inject, HostListener } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { DateField } from './components/date-field';
import { Workspace } from './workspace';
@Component({
  selector: 'app-root',
  imports: [
    Account,
    Finder,
    CapturePanel,
    PwaDiagnostics,
    Unscheduled,
    Calendar,
    RecordList,
    RecordForm,
    TaskDetails,
    Autofocus,
    RouterOutlet,
    DateField,
    QuickEntry,
  ],
  templateUrl: './app.html',
})
export class App {
  @HostListener('click', ['$event'])
  dismissBackdrop(event: MouseEvent) {
    const dialog = event.target;
    if (!(dialog instanceof HTMLDialogElement) || !dialog.open || !event.detail) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) {
      // Reuse the panel's own close action, including disabled and busy states.
      dialog.querySelector<HTMLButtonElement>('.popup-x, .finder-top .close, header > button')?.click();
    }
  }

  reloadPage(): void {
    location.reload();
  }
  readonly plannerDialog = viewChild<ElementRef<HTMLDialogElement>>('plannerDialog');
  readonly finderRequested = signal(false);
  @HostListener('document:keydown', ['$event'])
  shortcutKey(event: KeyboardEvent) {
    if (this.plannerDialog()?.nativeElement.open && (event.ctrlKey || event.metaKey) &&
        !event.altKey && !event.isComposing && !event.defaultPrevented && event.key === 'Enter') {
      event.preventDefault();
      if (!event.repeat) void this.state.save();
      return;
    }
    if (
      !this.state.guest() &&
      (event.metaKey || event.ctrlKey) &&
      event.key.toLowerCase() === 'k' &&
      !event.altKey &&
      !event.isComposing &&
      !document.querySelector('dialog[open], [role="dialog"]')
    ) {
      event.preventDefault();
      this.settingsOpen.set(false);
      this.finderRequested.set(true);
    }
  }
  openBank(mode: 'inbox' | 'setup'): void {
    this.settingsOpen.set(false);
    this.state.bankRequest.set(mode);
  }
  readonly settingsOpen = signal(false);
  @HostListener('document:click', ['$event'])
  closeSettings(event: MouseEvent): void {
    if (!(event.target instanceof Element) || !event.target.closest('.settings-control'))
      this.settingsOpen.set(false);
  }
  readonly theme = signal(document.documentElement.dataset['themePreference'] ?? 'light');
  selectTheme(value: 'light' | 'dark') {
    this.theme.set(value);
    window.dispatchEvent(new CustomEvent('sidekick-theme', { detail: value }));
  }
  readonly state = inject(Workspace);
  readonly pwa = inject(PwaService);
  readonly updateBottom = signal(16);
  constructor() {
    let trigger: HTMLElement | undefined;
    afterEveryRender(() => {
      const dialog = this.plannerDialog()?.nativeElement;
      if (!dialog && trigger) {
        trigger.focus({ preventScroll: true });
        trigger = undefined;
      }
      if (this.state.leaveFor() || this.state.noteAction()) {
        dialog?.close();
        return;
      }
      if (dialog && !dialog.open && dialog.querySelector('form')) {
        if (document.activeElement instanceof HTMLElement) trigger ??= document.activeElement;
        dialog.showModal();
        const field = dialog.querySelector<HTMLInputElement>(this.state.focusTime ? '[name=start]' : '[name=title]');
        field?.focus({ preventScroll: true });
        if (this.state.focusTime) field?.select();
      }
    });
    effect(() => {
      const auth = this.state.service.auth;
      if (auth.user() && (auth.confirmation() || auth.recovery())) this.settingsOpen.set(true);
    });
    const measure = () => {
      if (!this.pwa.ready()) return;
      const notice = document.querySelector<HTMLElement>('.notice');
      const base = this.state.screen() === 'Note' ? 16 : this.state.noticeInset() + 16;
      this.updateBottom.set(
        notice ? window.innerHeight - notice.getBoundingClientRect().top + 12 : base,
      );
    };
    afterEveryRender({ read: measure });
    window.addEventListener('resize', measure);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('resize', measure));
  }
  readonly reloadBlocked = computed(
    () =>
      this.state.busy() ||
      this.state.hasChanges() ||
      !!this.state.quickText().trim() ||
      !!this.state.quickUnscheduled().trim() ||
      !!this.state.pending(),
  );
}
