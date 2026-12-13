import { Directive, ElementRef, afterNextRender, inject } from '@angular/core';
@Directive({ selector: '[appAutofocus]' })
export class Autofocus {
  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterNextRender(() => {
      element.focus({ preventScroll: true });
      const panel = element.closest<HTMLElement>(
        '.planner-tools .record-editor, .planner-tools .task-details, .shell:has(.planner-content app-unscheduled) .record-editor',
      );
      if (panel) {
        const bounds = element.getBoundingClientRect();
        if (bounds.top < 0 || bounds.bottom > window.innerHeight)
          panel.scrollIntoView({ block: 'nearest' });
      }
    });
  }
}
