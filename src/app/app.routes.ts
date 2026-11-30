import { inject } from '@angular/core';
import { Workspace } from './workspace';
import type { CanDeactivateFn, Routes } from '@angular/router';
import { TaskPage } from './pages/tasks';
const canLeave: CanDeactivateFn<unknown> = (_component, _route, _state, next) =>
  inject(Workspace).canLeave(next.url);
export const routes: Routes = [
  { path: '', component: TaskPage, canDeactivate: [canLeave], pathMatch: 'full' },
  { path: 'chua-xep-lich', component: TaskPage, canDeactivate: [canLeave] },
  {
    path: 'note',
    canDeactivate: [canLeave],
    loadComponent: () => import('./pages/notes').then((m) => m.NotesPage),
  },
  {
    path: 'chi-tieu',
    canDeactivate: [canLeave],
    loadComponent: () => import('./pages/expenses').then((m) => m.ExpensesPage),
  },
  {
    path: 'sao-luu',
    canDeactivate: [canLeave],
    loadComponent: () => import('./pages/backup').then((m) => m.BackupPage),
  },
  { path: '**', redirectTo: '' },
];
