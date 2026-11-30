import { Injectable } from '@angular/core';
import type { Clock } from '../../core/lib/time';
@Injectable({ providedIn: 'root' })
export class ClockService {
  readonly now: Clock = () => new Date();
}
