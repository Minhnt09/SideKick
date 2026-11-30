import { Component, computed, effect, ElementRef, input, output, signal, viewChild } from '@angular/core';
import type {Task} from '../../core/db/schemas';
import {shiftDate,weekStart} from '../../core/lib/date';
import {formatTime,today} from '../../core/lib/time';
import {layoutTasks} from '../../core/calendar/layout';
@Component({
 selector:'app-calendar',standalone:true,
 template:`
 <section aria-label="Lịch kế hoạch">
 <div class="actions"><button (click)="changeWeek(-7)">Tuần trước</button><strong>{{ week() }} đến {{ days()[6] }}</strong><button (click)="changeWeek(7)">Tuần sau</button><button (click)="goToday()">Hôm nay</button></div>
 <p>Tiến độ tuần đang xem: {{ done() }}/{{ weekTasks().length }} xong</p>
 @if (weekTasks().length && done() === weekTasks().length) {<p>Đã xong mọi việc trong tuần này</p>}
 <div class="calendar-scroll" #scroll>
 <div class="calendar-days"><div class="hour-gutter"></div>
 @for (day of days();track day) {<button [class.selected]="day===selected()" [class.sunday]="isSunday(day)" [class.today]="day===today" (click)="select.emit(day)">{{ weekday(day) }}<br>{{ day.slice(8) }}</button>}
 </div>
 <div class="calendar-grid">
 <div class="hour-gutter hours">@for (hour of hours;track hour) {<span>{{ hour.toString().padStart(2,'0') }}:00</span>}</div>
 @for (day of days();track day) {
 <div class="calendar-lane" [class.day-hidden]="day!==selected()" [attr.data-date]="day" (dblclick)="createAt($event,day)">
 @for (hour of hours;track hour) {<div class="hour-line"></div>}
 @for (row of layout(day);track row.task.id) {
 @if (!row.hidden) {
 <div class="calendar-task" [attr.data-color]="row.task.color" [class.completed]="row.task.status==='done'"
 [style.top.px]="row.top" [style.height.px]="row.height" [style.left.%]="row.column*100/row.columns" [style.width.%]="100/row.columns">
 <button class="task-open" (click)="edit.emit(row.task)" [attr.aria-label]="row.task.title">
 <strong>{{ row.task.status==='done'?'✓ ':'' }}{{ row.task.title }}</strong><span>{{ time(row.task.start ?? 0) }}–{{ time(row.task.end ?? 0) }}</span>
 </button>
 @if (row.height>=44) {<button class="task-check" (click)="toggle.emit(row.task)" [attr.aria-label]="'Tích xong ' + row.task.title">✓</button>}
 </div>
 @if (row.hiddenCount>0 && row.column===0) {<button class="overflow" [style.top.px]="row.top" (click)="select.emit(day); showList.set(true)">+{{ row.hiddenCount }} việc</button>}
 }
 }
 </div>
 }
 </div></div>
 <button (click)="showList.set(!showList())">Xem danh sách việc</button>
 <div class="daily-list" [class.expanded]="showList()">
 @for (task of selectedTasks();track task.id) {<button (click)="edit.emit(task)">{{ task.status==='done'?'✓ ':'' }}{{ task.title }} {{ time(task.start ?? 0) }}–{{ time(task.end ?? 0) }}</button>}
 @empty {<p>Nhấp ô trống hoặc thêm việc cho ngày này.</p>}
 </div>
 </section>`
})
export class Calendar {
 readonly tasks=input<Task[]>([]);
 readonly selected=input(today());
 readonly select=output<string>();
 readonly edit=output<Task>();
 readonly toggle=output<Task>();
 readonly create=output<{date:string;start:number}>();
 readonly today=today();
 readonly week=signal(weekStart(today()));
 readonly showList=signal(false);
 readonly wide=signal(typeof window!=='undefined' && window.innerWidth>=1024);
 readonly scroll=viewChild<ElementRef<HTMLElement>>('scroll');
 readonly days=computed(()=>Array.from({length:7},(_,i)=>shiftDate(this.week(),i)));
 readonly weekTasks=computed(()=>this.tasks().filter(task=>!!task.date && this.days().includes(task.date)));
 readonly selectedTasks=computed(()=>this.tasks().filter(task=>task.date===this.selected()));
 readonly done=computed(()=>this.weekTasks().filter(task=>task.status==='done').length);
 readonly hours=Array.from({length:24},(_,i)=>i);
 readonly time=formatTime;
 constructor(){
  effect(()=>{const day=this.selected(); if(day && !this.days().includes(day)) this.week.set(weekStart(day));});
  effect(()=>{const element=this.scroll()?.nativeElement;if(element) element.scrollTop=288;});
  const media=window.matchMedia('(min-width:1024px)');
  media.addEventListener('change',()=>this.wide.set(media.matches));
 }
 layout(day:string){return layoutTasks(this.tasks().filter(task=>task.date===day),this.wide()?3:2);}
 isSunday(day:string){return new Date(day+'T12:00:00Z').getUTCDay()===0;}
 weekday(day:string){return ['CN','T2','T3','T4','T5','T6','T7'][new Date(day+'T12:00:00Z').getUTCDay()];}
 changeWeek(days:number){this.week.set(shiftDate(this.week(),days));this.select.emit(this.days().includes(this.today)?this.today:this.week());}
 goToday(){this.week.set(weekStart(this.today));this.select.emit(this.today);}
 createAt(event:MouseEvent,day:string){
  if((event.target as HTMLElement).closest('.calendar-task,button'))return;
  const rect=(event.currentTarget as HTMLElement).getBoundingClientRect();
  this.create.emit({date:day,start:Math.min(1439,Math.floor((event.clientY-rect.top)/.8))});
 }
}
