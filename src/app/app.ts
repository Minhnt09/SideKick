import { Component } from '@angular/core';

@Component({
  selector: 'app-root',
  standalone: true,
  templateUrl: './app.html',
})
export class App {
  private readonly today = new Date();

  protected readonly day = new Intl.DateTimeFormat('vi-VN', { day: '2-digit' }).format(this.today);
  protected readonly weekday = new Intl.DateTimeFormat('vi-VN', { weekday: 'long' }).format(
    this.today,
  );
  protected readonly monthAndYear = new Intl.DateTimeFormat('vi-VN', {
    month: 'long',
    year: 'numeric',
  }).format(this.today);
  protected readonly isSunday = this.today.getDay() === 0;
}
