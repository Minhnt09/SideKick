import { Directive, DestroyRef, ElementRef, inject, output } from '@angular/core';

// Ignore hand jitter on a click. A finger needs more room than a mouse.
export const DRAG_DISTANCE = 8;
export const TOUCH_DRAG_DISTANCE = 10;

export type PointerGesture = {
  copy?: boolean;
  phase: 'start' | 'move' | 'drop' | 'cancel';
  mode: 'move' | 'resize';
  x: number;
  y: number;
  startX: number;
  startY: number;
};
@Directive({
  selector: '[appPointerDrag]',
  host: {
    '(pointerdown)': 'down($event)',
    '(pointermove)': 'move($event)',
    '(pointerup)': 'up($event)',
    '(pointercancel)': 'cancel()',
    '(lostpointercapture)': 'lost($event)',
    '(window:blur)': 'cancel()',
    '(document:keydown.escape)': 'cancel()',
    '(window:resize)': 'cancel()',
  },
})
export class PointerDrag {
  readonly gesture = output<PointerGesture>();
  private pointer?: {
    id: number;
    node: HTMLElement;
    capture: HTMLElement;
    x: number;
    y: number;
    lastX: number;
    lastY: number;
    mode: 'move' | 'resize';
    threshold: number;
    active: boolean;
    copy: boolean;
  };
  private suppressClick = false;
  constructor() {
    const node = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const blocker = (event: MouseEvent) => this.click(event);
    node.addEventListener('click', blocker, true);
    inject(DestroyRef).onDestroy(() => {
      this.cancel();
      node.removeEventListener('click', blocker, true);
    });
  }
  down(event: PointerEvent): void {
    if (this.pointer || event.button !== 0 || !event.isPrimary) return;
    this.suppressClick = false;
    const target = event.target as HTMLElement;
    const node = event.currentTarget as HTMLElement;
    const handle = target.closest<HTMLElement>('[data-drag-mode]');
    if (!handle && (event.pointerType !== 'mouse' || !target.closest('.task-open,.side-job')))
      return;
    const mode = handle?.dataset['dragMode'] === 'resize' ? 'resize' : 'move';
    this.pointer = {
      id: event.pointerId,
      node,
      capture: target.closest<HTMLElement>('button') ?? node,
      x: event.clientX,
      y: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      mode,
      threshold: event.pointerType === 'mouse' ? DRAG_DISTANCE : TOUCH_DRAG_DISTANCE,
      active: false,
      copy: event.altKey && mode === 'move',
    };
    this.pointer.capture.setPointerCapture(event.pointerId);
    if (handle) event.preventDefault();
  }
  move(event: PointerEvent): void {
    const pointer = this.pointer;
    if (!pointer || pointer.id !== event.pointerId) return;
    pointer.lastX = event.clientX;
    pointer.lastY = event.clientY;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    const distance = pointer.mode === 'resize' ? Math.abs(dy) : Math.hypot(dx, dy);
    if (!pointer.active && distance < pointer.threshold) return;
    event.preventDefault();
    if (!pointer.active) {
      pointer.node.setPointerCapture(event.pointerId);
      pointer.capture = pointer.node;
      pointer.active = true;
      this.emit('start');
    }
    this.emit('move');
  }
  up(event: PointerEvent): void {
    if (!this.pointer || this.pointer.id !== event.pointerId) return;
    this.pointer.lastX = event.clientX;
    this.pointer.lastY = event.clientY;
    this.finish('drop');
  }
  lost(event: PointerEvent): void {
    const pointer = this.pointer;
    if (pointer?.id === event.pointerId && !pointer.capture.hasPointerCapture(event.pointerId))
      this.cancel();
  }
  cancel(): void {
    this.finish('cancel');
  }
  private emit(phase: PointerGesture['phase']): void {
    const p = this.pointer;
    if (p)
      this.gesture.emit({
        phase,
        copy: p.copy,
        mode: p.mode,
        x: p.lastX,
        y: p.lastY,
        startX: p.x,
        startY: p.y,
      });
  }
  private finish(phase: 'drop' | 'cancel'): void {
    const p = this.pointer;
    if (!p) return;
    if (p.active) {
      this.suppressClick = true;
      this.emit(phase);
    }
    this.pointer = undefined;
    if (p.capture.hasPointerCapture(p.id)) p.capture.releasePointerCapture(p.id);
  }
  click(event: MouseEvent): void {
    if (event.detail === 0) {
      this.suppressClick = false;
      return;
    }
    if (this.suppressClick) {
      event.preventDefault();
      event.stopImmediatePropagation();
      this.suppressClick = false;
    }
  }
}
