import { noteText } from '../../core/lib/note-content';
import { decode } from '../../core/sync/transport';
import {
  Component,
  computed,
  ElementRef,
  afterRenderEffect,
  input,
  output,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Workspace } from '../workspace';
import { normalize, formatTime } from '../../core/lib/time';
import type { TableName, RecordValue } from '../../core/db/schemas';
import type { UndoEntry } from '../../core/operations/operations';

const kinds = {
  tasks: 'Công việc',
  notes: 'Ghi chú',
  expenses: 'Khoản chi',
  incomes: 'Khoản thu',
  monthlyBudgets: 'Ngân sách',
};
const sources = {
  salary: 'Lương',
  bonus: 'Thưởng',
  business: 'Kinh doanh',
  gift: 'Quà tặng',
  other: 'Khác',
};
const stamp = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
type Mode = 'find' | 'history' | 'trash';
type TrashItem = {
  token: string;
  kind: TableName;
  row: RecordValue;
  at: string;
  deleted: string;
  expiry: string;
};
type Filter = TableName | 'all';
function fold(value: string) {
  return normalize(value)
    .replace(/(\d)[., ](?=\d{3}(?:\D|$))/g, '$1')
    .replace(/\b(\d+)k\b/g, '$1000')
    .replace(/\s+/g, ' ')
    .trim();
}

@Component({
  selector: 'app-finder',
  templateUrl: './finder.html',
})
export class Finder {
  readonly state = inject(Workspace);
  private readonly owner = this.state.service.scope();
  private readonly modal = viewChild.required<ElementRef<HTMLDialogElement>>('box');
  private readonly input = viewChild<ElementRef<HTMLInputElement>>('search');
  readonly mode = signal<Mode>('find');
  readonly visible = signal(false);
  readonly query = signal('');
  readonly filter = signal<Filter>('all');
  readonly limit = signal(20);
  readonly loading = signal(false);
  readonly failure = signal('');
  readonly entries = signal<UndoEntry[]>([]);
  readonly selection = signal<UndoEntry | undefined>(undefined);
  readonly kinds = kinds;
  readonly types = Object.keys(kinds) as TableName[];
  readonly shortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';
  readonly labels = { all: 'Tất cả', ...kinds };
  readonly filters: Filter[] = ['all', ...this.types];
  private request = 0;
  private get active() {
    return this.state.service.scope() === this.owner && !this.state.guest();
  }
  readonly requested = input(false);
  readonly opened = output<void>();
  readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  constructor() {
    afterRenderEffect(() => {
      if (this.requested()) {
        this.show('find');
        this.opened.emit();
      }
    });
  }
  escape(event: Event) {
    event.preventDefault();
    event.stopPropagation();
    if (this.selection() || this.preview()) this.back(event);
    else this.close();
  }
  show(mode: Mode) {
    if (!this.active) return;
    this.visible.set(true);
    this.modal().nativeElement.showModal();
    this.switchTo(mode);
  }
  switchTo(mode: Mode) {
    if (this.restoring()) return;
    this.request++;
    this.loading.set(false);
    this.preview.set(undefined);
    this.trash.set([]);
    this.notice.set('');
    this.mode.set(mode);
    this.failure.set('');
    this.selection.set(undefined);
    this.limit.set(20);
    if (mode === 'history') void this.load();
    else if (mode === 'trash') void this.loadTrash();
    else requestAnimationFrame(() => this.input()?.nativeElement.focus());
  }
  reset() {
    this.request++;
    this.visible.set(false);
    this.preview.set(undefined);
    this.trash.set([]);
    this.entries.set([]);
    this.selection.set(undefined);
    this.query.set('');
    this.filter.set('all');
    this.loading.set(false);
    this.failure.set('');
  }
  close() {
    this.modal().nativeElement.close();
    this.trigger().nativeElement.focus();
  }
  back(event: Event) {
    if (this.preview()) {
      event.preventDefault();
      this.preview.set(undefined);
      this.failure.set('');
    }
    if (this.selection()) {
      event.preventDefault();
      this.selection.set(undefined);
      this.failure.set('');
    }
  }
  readonly trash = signal<TrashItem[]>([]);
  readonly preview = signal<TrashItem | undefined>(undefined);
  readonly more = signal(false);
  readonly restoring = signal(false);
  readonly notice = signal('');

  get connected() {
    return !!this.state.service.db.accountId;
  }
  async loadTrash(append = false) {
    const request = ++this.request;
    const service = this.state.service;
    const cursor = append ? this.trash().at(-1) : undefined;
    this.loading.set(true);
    this.failure.set('');
    if (!append) {
      this.trash.set([]);
      this.more.set(false);
    }
    try {
      if (!navigator.onLine || !this.active || !service.auth.client) throw Error();
      const { data, error } = await service.auth.client.rpc(
        'trash_list',
        cursor ? { before_time: cursor.at, before_token: cursor.token } : {},
      );
      if (!this.active || request !== this.request) return;
      if (error || !Array.isArray(data)) throw Error();
      const rows = data.map((item) => ({
        ...item,
        row: decode(item.kind, item.row),
        expiry: stamp.format(new Date(item.expires)),
        deleted: stamp.format(new Date(item.at)),
      }));
      this.trash.update((old) => [...old, ...rows]);
      this.more.set(rows.length === 25);
    } catch {
      if (request === this.request)
        this.failure.set('Không tải được thùng rác. Kiểm tra kết nối rồi thử lại.');
    } finally {
      if (request === this.request) this.loading.set(false);
    }
  }
  async restore(item: TrashItem) {
    const service = this.state.service;
    if (
      !this.active ||
      this.restoring() ||
      !service.auth.client ||
      this.state.busy() ||
      !service.db.writable
    )
      return;
    this.restoring.set(true);
    this.failure.set('');
    this.notice.set('');
    try {
      await service.sync();
      if (!this.active) return;
      if (!navigator.onLine || service.status() !== 'synced' || (await service.db.outbox.count())) {
        this.failure.set('Cần kết nối và đồng bộ xong trước khi khôi phục.');
        return;
      }
      if (!this.active) return;
      const { data, error } = await service.auth.client.rpc('trash_restore', { item: item.token });
      if (!this.active) return;
      if (error) throw Error();
      this.preview.set(undefined);
      this.trash.update((rows) => rows.filter((row) => row.token !== item.token));
      if (data === true) {
        this.notice.set('Đã khôi phục trên máy chủ.');
        await service.sync();
        if (this.active && service.status() !== 'synced')
          this.notice.set('Đã khôi phục trên máy chủ. Thiết bị sẽ cập nhật khi đồng bộ.');
      } else this.notice.set('Mục này đã hết hạn hoặc đã được khôi phục trên thiết bị khác.');
    } catch {
      if (this.active)
        this.failure.set('Chưa xác nhận được kết quả. Hãy tải lại thùng rác để kiểm tra.');
    } finally {
      this.restoring.set(false);
    }
  }
  private async load() {
    const request = ++this.request;
    this.loading.set(true);
    this.failure.set('');
    try {
      const entries = await this.state.service.db.undoEntries
        .orderBy('dataRev')
        .reverse()
        .limit(20)
        .toArray();
      if (this.active && request === this.request)
        this.entries.set(entries.filter((e) => e.images.length));
    } catch {
      if (request === this.request)
        this.failure.set('Không đọc được lịch sử trên thiết bị. Hãy mở lại.');
    } finally {
      if (request === this.request) this.loading.set(false);
    }
  }
  title(row: RecordValue) {
    if ('cap' in row) return 'Ngân sách tháng ' + row.id.split('-').reverse().join('/');
    return 'text' in row ? row.text : row.title;
  }
  description(row: RecordValue) {
    if ('body' in row) return noteText(row.body);
    if ('cap' in row) return row.cap ? this.state.money(row.cap) : 'Đã tắt ngân sách';
    if ('amount' in row)
      return (
        ('category' in row
          ? this.state.categoryLabels[this.state.categories.indexOf(row.category)]
          : sources[row.source]) +
        ' · ' +
        this.state.money(row.amount)
      );
    return [
      row.start != null && row.end != null
        ? formatTime(row.start) + '–' + formatTime(row.end)
        : 'Chưa xếp lịch',
      row.date ? 'Kế hoạch' : row.status === 'done' ? 'Đã xong' : ['Cần làm', 'Đang làm', 'Đang chờ'][row.stage ?? 0],
      row.description,
    ]
      .filter(Boolean)
      .join(' · ');
  }
  date(row: RecordValue) {
    return 'date' in row && row.date ? this.state.formattedDate(row.date) : '';
  }
  readonly index = computed(() => {
    if (!this.visible() || this.mode() !== 'find') return [];
    const data = this.state.service.data();
    return this.types
      .flatMap((table) =>
        (data[table] as RecordValue[])
          .filter((row) => !('cap' in row) || row.cap > 0)
          .map((row) => {
            const title = this.title(row),
              date = this.date(row),
              description = this.description(row);
            const amount = 'amount' in row ? row.amount : 'cap' in row ? row.cap : 0;
            const digits = amount && !this.state.finance.hidden() ? amount : '';
            const stampDate =
              'date' in row && row.date
                ? row.date
                : 'cap' in row
                  ? row.id
                  : row.updatedAt.slice(0, 10);
            return {
              table,
              row,
              title,
              date,
              description,
              key: table + ':' + row.id,
              name: fold(title),
              haystack: fold(
                [
                  title,
                  kinds[table],
                  description,
                  date,
                  stampDate,
                  stampDate.split('-').reverse().join('/'),
                  digits,
                ].join(' '),
              ),
            };
          }),
      )
      .sort((a, b) => b.row.updatedAt.localeCompare(a.row.updatedAt));
  });
  readonly results = computed(() => {
    const q = fold(this.query()),
      parts = q.split(' '),
      filter = this.filter();
    const matches = this.index().filter(
      (x) =>
        (filter === 'all' || x.table === filter) &&
        parts.every((part) => x.haystack.includes(part)),
    );
    if (!q) return matches;
    return matches.sort((a, b) => Number(b.name.startsWith(q)) - Number(a.name.startsWith(q)));
  });
  choose(type: Filter) {
    this.filter.set(type);
    this.limit.set(20);
  }
  updateQuery(value: string) {
    this.query.set(value);
    this.limit.set(20);
  }
  first() {
    const hit = this.results()[0];
    if (hit) this.open(hit.table, hit.row.id);
  }
  open(table: TableName, id: string) {
    if (!this.active || this.state.busy()) return;
    if (this.state.draft.pending() && !this.state.editing()) {
      this.failure.set(
        'Bạn còn bản nháp đang giữ. Mở và lưu hoặc bỏ bản nháp trước khi mở kết quả.',
      );
      return;
    }
    this.close();
    void this.state.openResult(table, id);
  }
  action(entry: UndoEntry) {
    if (entry.images.every((x) => !x.after)) return 'Đã xóa';
    if (entry.images.every((x) => !x.before)) return 'Đã thêm';
    return 'Đã sửa';
  }
  time(entry: UndoEntry) {
    const at = entry.at ?? entry.images[0]?.after?.updatedAt;
    return at ? stamp.format(new Date(at)) : 'Thao tác cũ';
  }
  rowOf(image: UndoEntry['images'][number]) {
    return (image.after ?? image.before)!;
  }
  locked(entry: UndoEntry) {
    if (!this.state.canUndo(entry)) return 'Bản ghi đã thay đổi hoặc dữ liệu đã được khôi phục.';
    if (this.state.hasChanges()) return 'Lưu hoặc bỏ thay đổi đang nhập trước khi hoàn tác.';
    if (!this.state.service.db.writable) return 'Dữ liệu đang ở chế độ chỉ đọc.';
    return '';
  }
  async undo(entry: UndoEntry) {
    if (!this.active || this.locked(entry) || this.state.busy()) return;
    await this.state.undo(entry);
    if (!this.active) return;
    if (this.state.error()) this.failure.set(this.state.error());
    else this.close();
  }
}
