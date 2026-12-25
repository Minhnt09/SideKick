import { Component, input, output, signal } from '@angular/core';
import type { Photo } from '../../core/lib/note-content';

@Component({
  selector: 'app-note-photo',
  template: ` <div class="photo-frame" #frame [style.width.%]="size()">
      <button
        type="button"
        class="photo-open"
        aria-label="Xem ảnh lớn"
        (click)="zoom.set(false); viewing.set(true); viewer.showModal()"
      >
        <img [src]="photo().src" alt="Ảnh trong ghi chú" draggable="false" />
      </button>
      @if (editable()) {
        <div
          role="slider"
          tabindex="0"
          class="size-grip"
          aria-label="Độ rộng ảnh"
          aria-valuemin="15"
          aria-valuemax="100"
          [attr.aria-valuenow]="size()"
          [attr.aria-valuetext]="size() + '%'"
          (pointerdown)="start($event, frame)"
          (pointermove)="move($event)"
          (pointerup)="end($event)"
          (pointercancel)="drag = undefined; preview.set(undefined)"
          (keydown.arrowleft)="$event.preventDefault(); resized.emit(Math.max(15, size() - 5))"
          (keydown.arrowright)="$event.preventDefault(); resized.emit(Math.min(100, size() + 5))"
        ></div>
      }
    </div>
    <dialog
      #viewer
      class="photo-viewer"
      aria-label="Xem ảnh"
      (keydown.escape)="$event.stopPropagation()"
      (close)="viewing.set(false)"
      (click)="viewer.close()"
    >
      <button class="photo-close" aria-label="Đóng ảnh" type="button" autofocus>×</button>
      @if (viewing()) {
        <button
          type="button"
          class="photo-zoom"
          [class.zoomed]="zoom()"
          [attr.aria-label]="zoom() ? 'Thu nhỏ ảnh' : 'Phóng to ảnh'"
          (click)="$event.stopPropagation(); zoom.set(!zoom())"
        >
          <img [src]="photo().src" alt="Ảnh phóng lớn" />
        </button>
      }
    </dialog>`,
})
export class NotePhoto {
  readonly Math = Math;
  readonly photo = input.required<Photo>();
  readonly editable = input(false);
  readonly resized = output<number>();
  readonly viewing = signal(false);
  readonly zoom = signal(false);
  readonly preview = signal<number | undefined>(undefined);
  drag?: { pointer: number; x: number; initial: number; container: number };
  size() {
    return this.preview() ?? this.photo().width ?? 75;
  }
  start(event: PointerEvent, frame: HTMLElement) {
    if (event.button !== 0) return;
    event.preventDefault();
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.drag = {
      pointer: event.pointerId,
      x: event.clientX,
      initial: this.size(),
      container: frame.parentElement!.clientWidth,
    };
  }
  move(event: PointerEvent) {
    if (!this.drag || this.drag.pointer !== event.pointerId) return;
    const { x, initial, container } = this.drag;
    this.preview.set(
      Math.max(15, Math.min(100, Math.round(initial + (100 * (event.clientX - x)) / container))),
    );
  }
  end(event: PointerEvent) {
    if (this.drag?.pointer !== event.pointerId) return;
    this.move(event);
    if (this.size() !== this.drag.initial) this.resized.emit(this.size());
    this.drag = undefined;
    this.preview.set(undefined);
  }
}
