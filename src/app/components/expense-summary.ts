import { Component, inject } from '@angular/core';
import { Workspace } from '../workspace';
@Component({
  selector: 'app-expense-summary',
  template: `<section class="expense-summary" aria-label="Tổng chi theo nhóm">
    <h3>
      Chi theo nhóm tháng {{ state.selectedDate().slice(5, 7) }}/{{
        state.selectedDate().slice(0, 4)
      }}
    </h3>
    <table>
      <caption>
        Tổng chi theo 7 nhóm
      </caption>
      <thead>
        <tr>
          <th scope="col">Nhóm</th>
          <th scope="col">Số tiền</th>
        </tr>
      </thead>
      <tbody>
        @for (row of state.expenseTotals().groups; track row.category; let i = $index) {
          <tr [attr.data-category]="row.category">
            <th scope="row">
              {{ state.categoryLabels[i] }}
              @if (row.amount && state.monthTotal()) {
                <span
                  aria-hidden="true"
                  class="expense-share"
                  [style.width.%]="(100 * row.amount) / state.monthTotal()"
                ></span>
              }
            </th>
            <td>{{ state.money(row.amount) }}</td>
          </tr>
        }
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">Tổng tháng</th>
          <td>{{ state.money(state.monthTotal()) }}</td>
        </tr>
      </tfoot>
    </table>
  </section>`,
})
export class ExpenseSummary {
  readonly state = inject(Workspace);
}
