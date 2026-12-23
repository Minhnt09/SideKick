import { DateField } from './date-field';
import { BankPush } from './bank-push';
import {
  Component,
  inject,
  input,
  signal,
  effect,
  untracked,
  DestroyRef,
  viewChild,
  ElementRef,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Workspace } from '../workspace';
import { capture, plain, type Candidate } from '../../core/parser/capture';
import { today } from '../../core/lib/time';
import { isISODate } from '../../core/lib/date';
import { Scanner } from './scan-image';
import { incomeSources } from '../../core/db/schemas';

type Item = {
  reason?: string;
  category?: (typeof import('../../core/db/schemas').categories)[number];
  label?: string;
  receipt?: string;
  similar?: boolean;
  id: string;
  amount: number;
  time: string;
  bank: string;
  state: string;
};
type Draft = Candidate & { origin: string; item?: Item; remember?: boolean; confirmed?: boolean };
@Component({
  selector: 'app-capture-panel',
  imports: [FormsModule, BankPush, DateField],
  templateUrl: './capture-panel.html',
})
export class CapturePanel {
  readonly hideNotice = input(false);
  readonly reviewDraft = signal<Draft | null>(null);
  readonly scanMode = signal<'photo' | 'text'>('photo');
  readonly noticeOnly = input(false);
  readonly state = inject(Workspace);
  readonly scope = this.state.service.scope();
  readonly auth = this.state.service.auth;
  readonly panel = viewChild.required<ElementRef<HTMLDialogElement>>('panel');
  readonly pattern = String.raw`[+-]\s*(?:\d{1,3}(?:[.,]\d{3})+|\d+)(?=\s*(?:VND|₫|đ))`;
  readonly banks = ['AUTO', 'SMART', 'MBSMART', 'BILL', 'VCB', 'TCB', 'MB', 'BIDV', 'ACB', 'OTHER'];
  readonly incomeSources = incomeSources;
  readonly incomeLabels = ['Lương', 'Thưởng', 'Kinh doanh', 'Quà tặng', 'Khác'];
  readonly queue = signal<Draft[]>([]);
  readonly pending = signal<Item[]>([]);
  readonly history = signal<Item[]>([]);
  readonly connected = signal<string[]>([]);
  readonly busy = signal(false);
  readonly alert = signal('');
  readonly info = signal('');
  readonly progress = signal('');
  readonly secret = signal('');
  readonly tab = signal<'scan' | 'inbox' | 'setup'>('scan');
  readonly status: Record<string, string> = {
    expenses: 'Đã ghi chi',
    incomes: 'Đã ghi thu',
    skip: 'Đã bỏ qua',
    internal: 'Chuyển nội bộ',
    undone: 'Đã hoàn tác',
  };
  readonly bankNames: Record<string, string> = {
    MBSMART: 'MB Bank · Gợi ý phân loại',
    SMART: 'Techcombank · Gợi ý phân loại',
    BILL: 'Biên lai · Chia sẻ ảnh',
    AUTO: 'SideKick Auto · Nhiều ngân hàng',
    VCB: 'Vietcombank',
    TCB: 'Techcombank',
    MB: 'MB Bank',
    BIDV: 'BIDV',
    ACB: 'ACB',
    OTHER: 'Khác · SMS',
  };
  readonly details = signal<
    Record<
      string,
      {
        expires: string | null;
        pending: string | null;
        received: string | null;
        run?: string;
        outcome?: string;
      }
    >
  >({});
  readonly inspectInput = signal(false);
  readonly inputStatus = signal('');
  toggleInput(open: boolean) {
    this.inspectInput.set(open);
    if (open) void this.refresh();
  }
  readonly code = signal('');
  readonly remaining = signal(0);
  readonly qr = signal('');
  readonly desktop = matchMedia('(min-width: 900px)').matches;
  private ticker?: number;
  setupReceipt() {
    this.bank = 'BILL';
    this.change('setup');
  }
  readonly reasons: Record<string, string> = {
    suggested: 'Đã gợi ý phân loại. Kiểm tra trước khi lưu.',
    unknown: 'Chưa xác định được mục đích chi',
    duplicate: 'Có khoản cùng số tiền, cần kiểm tra trùng',
    internal: 'Có thể là chuyển tiền nội bộ',
    income: 'Tiền vào cần xác nhận',
  };
  readonly outcomes: Record<string, string> = {
    received: 'Máy chủ đã nhận giao dịch. Xem trạng thái trong Hộp thư.',
    repeat: 'Đã nhận trước đó. Không tạo thêm bản ghi.',
    filtered: 'Đã lọc thông báo bảo mật, ngoại tệ hoặc giao dịch chưa xác định thành công.',
    multiple: 'Có nhiều số tiền. Kiểm tra thông báo gốc.',
    missing: 'Không nhận ra số tiền và chiều giao dịch. Kiểm tra đầu vào Nội dung (Body).',
  };
  get smart() {
    return this.bank === 'SMART' || this.bank === 'MBSMART';
  }
  get smartBank() {
    return this.bank === 'SMART' ? 'Techcombank' : 'MB Bank';
  }
  get shortcutName() {
    if (this.bank === 'MBSMART') return 'SideKick MB Smart';
    if (this.bank === 'SMART') return 'SideKick TCB Smart';
    if (this.bank === 'BILL') return 'SideKick Receipt';
    return this.bank === 'AUTO' ? 'SideKick Auto' : 'SideKick ' + this.bank;
  }
  get reviewAuto() {
    return this.bank === 'AUTO' && this.auth.config()?.reviewAuto === true;
  }
  readonly autoSamples = [
    { name: 'MB', text: 'App: MB Bank\nTitle: GD\nBody: GD: -5,000VND|SD: 123,456VND' },
    { name: 'VCB', text: 'App: VCB Digibank\nTitle: GD\nBody: +10.000 VND' },
    {
      name: 'Techcombank',
      text: 'App: Techcombank\nTitle: - VND 20,000\nBody: Số dư: VND 1,234,567',
    },
  ];
  testAuto() {
    if (this.reviewAuto && this.active)
      location.assign('shortcuts://run-shortcut?name=SideKick%20Auto&input=text&text=TEST');
  }
  get template() {
    if (this.reviewAuto) return '/SideKick-Auto.shortcut';
    if (this.bank === 'MBSMART') return '/SideKick-MB-Smart.shortcut';
    if (this.bank === 'SMART') return '/SideKick-TCB-Smart.shortcut';
    if (this.bank === 'BILL') return '/SideKick-Receipt.shortcut';
    if (!this.banks.includes(this.bank)) return '';
    const asset =
      this.bank === 'AUTO'
        ? 'ios-0.4.1-beta.2/SideKick-Auto'
        : 'ios-0.4.1-beta.1/SideKick-' + this.bank;
    return 'https://github.com/Minhnt09/SideKick/releases/download/' + asset + '.shortcut';
  }
  launchShortcut() {
    if (this.code() && this.active) location.assign(this.launch);
  }
  get launch() {
    return (
      'shortcuts://run-shortcut?name=' +
      encodeURIComponent(this.shortcutName) +
      '&input=text&text=' +
      encodeURIComponent(this.code())
    );
  }
  formatTime(date: string) {
    return new Date(date).toLocaleString('vi-VN', {
      dateStyle: 'short',
      timeStyle: 'short',
      timeZone: 'Asia/Ho_Chi_Minh',
    });
  }
  resetCode() {
    clearInterval(this.ticker);
    this.code.set('');
    this.remaining.set(0);
    this.info.set('');
  }
  async showQr() {
    try {
      const { default: make } = await import('qrcode-generator');
      const q = make(0, 'M');
      q.addData(location.origin + '/chi-tieu?shortcut=1');
      q.make();
      this.qr.set(q.createDataURL(4, 16));
    } catch {
      this.alert.set('Mở Chi tiêu → Hộp thư → Phím tắt trên iPhone.');
    }
  }
  async startPair(cancel = false) {
    if (!this.remote || !this.active || this.busy()) return;
    if (
      !cancel &&
      this.connected().includes(this.bank) &&
      !confirm('Sau khi iPhone xác nhận khóa mới, khóa cũ sẽ ngừng hoạt động. Tiếp tục?')
    )
      return;
    this.busy.set(true);
    this.alert.set('');
    this.resetCode();
    const deadline = Date.now() + 120000;
    try {
      const { data, error } = await this.auth.client!.rpc('capture_start', {
        bank_code: this.bank,
        cancel_only: cancel,
      });
      if (error) throw Error();
      if (!this.active || !this.panel().nativeElement.open || this.tab() !== 'setup') return;
      if (cancel) this.info.set('Đã hủy mã chờ. Khóa đang hoạt động vẫn được giữ.');
      else {
        if (!new RegExp('^SK-' + this.bank + '-[a-f0-9]{32}$').test(data)) throw Error();
        this.code.set(data);
        const tick = () => {
          const left = Math.ceil((deadline - Date.now()) / 1000);
          if (left <= 0) {
            this.resetCode();
            this.info.set('Đã hết thời gian ghép nối. Kiểm tra trạng thái trước khi tạo mã mới.');
            void this.refresh();
          } else this.remaining.set(left);
        };
        this.ticker = window.setInterval(tick, 1000);
        tick();
      }
      await this.refresh();
    } catch {
      this.alert.set('Không thể cập nhật mã. Kiểm tra mạng và thử lại.');
    } finally {
      this.busy.set(false);
    }
  }
  bank = 'AUTO';
  raw = '';
  private serial = 0;
  private scanner?: Scanner;
  private destroyed = false;
  private loadId = 0;
  private rules = 'sidekick-capture-rules-' + this.scope;
  get active() {
    return !this.destroyed && this.scope === this.state.service.scope();
  }
  get remote() {
    return !!this.auth.client && this.auth.user()?.id === this.scope;
  }
  get endpoint() {
    const config = this.auth.config();
    const base = config?.apiProxy ? location.origin + '/api/supabase' : config?.supabaseUrl;
    return base + '/rest/v1/rpc/capture_receive';
  }
  constructor() {
    effect(() => {
      const request = this.state.bankRequest();
      if (!request || !this.active || !this.remote) return;
      untracked(() => {
        this.state.bankRequest.set(null);
        this.open(request);
      });
    });
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.resetCode();
      this.cancel();
    });
    if (this.remote) {
      const refresh = () => {
        if (!document.hidden && navigator.onLine && this.active && !this.busy())
          void this.refresh();
      };
      const onPush = (event: MessageEvent) => {
        if (event.data?.type === 'SIDEKICK_INBOX_CHANGED') refresh();
      };
      navigator.serviceWorker?.addEventListener('message', onPush);
      const timer = window.setInterval(() => {
        if (this.connected().length || this.pending().length) refresh();
      }, 60000);
      document.addEventListener('visibilitychange', refresh);
      window.addEventListener('online', refresh);
      inject(DestroyRef).onDestroy(() => {
        navigator.serviceWorker?.removeEventListener('message', onPush);
        clearInterval(timer);
        document.removeEventListener('visibilitychange', refresh);
        window.removeEventListener('online', refresh);
      });
    }
  }
  private reviewId = '';
  ngOnInit() {
    if (this.scope === 'device' && !this.noticeOnly()) {
      const params = new URLSearchParams(location.search);
      const mode =
        params.get('inbox') === '1' ? 'inbox' : params.get('shortcut') === '1' ? 'setup' : null;
      if (mode) queueMicrotask(() => this.open(mode));
    }
    if (this.remote) {
      const params = new URLSearchParams(location.search);
      const inbox = params.get('inbox') === '1';
      if (!this.noticeOnly() && (inbox || params.get('shortcut') === '1')) {
        const url = new URL(location.href);
        if (inbox && /^#review=[0-9a-f-]{36}$/.test(url.hash)) {
          this.reviewId = url.hash.slice(8);
          url.hash = '';
        }
        url.searchParams.delete('shortcut');
        url.searchParams.delete('inbox');
        history.replaceState(history.state, '', url);
        queueMicrotask(() => {
          if (this.active) this.open(inbox ? 'inbox' : 'setup');
        });
      } else void this.refresh();
    }
  }
  open(mode: 'scan' | 'inbox' | 'setup' = 'scan') {
    if (!this.state.requireAccount(() => this.open(mode))) return;
    if (!this.active) return;
    this.change(mode);
    this.panel().nativeElement.showModal();
  }
  change(mode: 'scan' | 'inbox' | 'setup') {
    this.resetCode();
    this.reviewDraft.set(null);
    this.tab.set(mode);
    this.panel().nativeElement.scrollTop = 0;
    this.secret.set('');
    this.alert.set('');
    this.info.set('');
    if (mode !== 'scan') void this.refresh();
  }
  login() {
    this.panel().nativeElement.close();
    const url = new URL(location.href);
    url.searchParams.set(this.tab() === 'setup' ? 'shortcut' : 'inbox', '1');
    history.replaceState(history.state, '', url);
    this.state.showAccount();
  }
  close() {
    this.reviewId = '';
    this.reviewDraft.set(null);
    if (this.tab() === 'inbox') this.tab.set('scan');
    this.resetCode();
    this.cancel();
    this.raw = '';
    this.secret.set('');
    this.alert.set('');
    this.info.set('');
  }
  cancel() {
    this.serial++;
    this.scanner?.stop();
    this.scanner = undefined;
    this.progress.set('');
  }
  private readRules(): Record<string, string> {
    try {
      const r = JSON.parse(localStorage.getItem(this.rules) ?? '{}');
      return r && typeof r === 'object' && !Array.isArray(r) ? r : {};
    } catch {
      return {};
    }
  }
  private add(raw: string, origin: string) {
    if (this.queue().length >= 20) throw Error('Duyệt bớt giao dịch trước khi thêm.');
    const row = capture(
      raw,
      today(() => new Date()),
    );
    const rule = this.readRules()[plain(row.text)];
    if (row.direction === 'expense' && this.state.categories.some((x) => x === rule))
      row.group = rule;
    this.queue.update((q) => [...q, { ...row, origin }]);
  }
  parse() {
    this.alert.set('');
    this.info.set('');
    try {
      this.add(this.raw, 'Văn bản');
    } catch (e) {
      this.alert.set((e as Error).message);
    } finally {
      this.raw = '';
    }
  }
  async scan(input: FileList | null) {
    if (this.tab() !== 'scan' || !input?.length || this.progress() || this.busy()) return;
    const files = Array.from(input);
    if (files.length > 10 || files.length + this.queue().length > 20) {
      this.alert.set('Chọn tối đa 10 ảnh mỗi lần, hàng chờ tối đa 20 mục.');
      return;
    }
    const id = ++this.serial;
    this.scanner = new Scanner();
    this.alert.set('');
    this.info.set('');
    const errors: string[] = [];
    for (const [n, file] of files.entries()) {
      if (id !== this.serial || !this.active) return;
      this.progress.set('Đang đọc ảnh ' + (n + 1) + ' / ' + files.length);
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const text = await Promise.race([
          this.scanner.read(file),
          new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(Error()), 60000);
          }),
        ]);
        if (id !== this.serial || !this.active) return;
        try {
          this.add(text, 'Ảnh ' + (n + 1));
        } catch (e) {
          errors.push('Ảnh ' + (n + 1) + ' · ' + (e as Error).message);
        }
      } catch {
        if (id !== this.serial || !this.active) return;
        this.scanner.stop();
        this.scanner = new Scanner();
        errors.push(
          'Ảnh ' +
            (n + 1) +
            ' · Không đọc được. Thử ảnh rõ hơn, kiểm tra mạng hoặc dán chữ từ Ảnh.',
        );
      } finally {
        clearTimeout(timer);
      }
    }
    if (id === this.serial) {
      this.cancel();
      this.alert.set(errors.join(' '));
    }
  }
  files(el: HTMLInputElement) {
    void this.scan(el.files);
    el.value = '';
  }
  readonly editingAmount = signal<string | null>(null);
  amountInput(row: Draft, text: string) {
    this.editingAmount.set(text);
    const value = text.trim();
    row.amount = /^(?:[0-9]{1,9}|[0-9]{1,3}(?:[.,][0-9]{3}){1,2})$/.test(value)
      ? Number(value.replace(/[.,]/g, ''))
      : null;
    row.confirmed = false;
  }
  duplicate(row: Draft) {
    const rows =
      row.direction === 'income'
        ? this.state.service.data().incomes
        : this.state.service.data().expenses;
    return rows.some((x) => x.amount === row.amount && x.date === row.date);
  }
  valid(row: Draft) {
    return (
      row.direction !== 'unknown' &&
      isISODate(row.date) &&
      row.amount &&
      Number.isInteger(row.amount) &&
      row.amount > 0 &&
      row.amount <= 999999999 &&
      row.text.trim().length > 0 &&
      (!this.duplicate(row) || row.confirmed)
    );
  }
  discard() {
    if (this.reviewDraft()) {
      this.change('inbox');
      return;
    }
    this.queue.update((q) => q.slice(1));
    this.alert.set('');
  }
  async save(row: Draft) {
    if (this.busy() || !this.active || !this.valid(row) || this.state.busy()) return;
    this.busy.set(true);
    this.alert.set('');
    this.info.set('');
    try {
      const income = row.direction === 'income';
      if (row.item) {
        await this.decide(row.item, 'save', {
          text: row.text.trim(),
          group: row.group,
          confirmed: String(!!row.confirmed),
        });
      } else {
        const entry = await this.state.service.operations.applyBatch([
          {
            table: income ? 'incomes' : 'expenses',
            patch: {
              amount: row.amount,
              text: row.text.trim(),
              date: row.date,
              createdBy: 'quick',
              ...(income ? { source: row.group } : { category: row.group }),
            },
          },
        ]);
        if (!this.active) return;
        this.state.success('Đã ghi giao dịch.', entry);
        if (!income && row.remember) {
          try {
            localStorage.setItem(
              this.rules,
              JSON.stringify({ ...this.readRules(), [plain(row.text)]: row.group }),
            );
          } catch {
            this.info.set('Đã lưu nhưng không thể nhớ nhóm trên máy.');
          }
        }
      }
      if (!this.active) return;
      if (row.item) {
        this.reviewDraft.set(null);
        return;
      }
      this.queue.update((q) => q.slice(1));
      if (!this.queue().length) {
        this.panel().nativeElement.close();
      } else this.info.set('Đã lưu. Kiểm tra giao dịch tiếp theo.');
    } catch (e) {
      if (e instanceof Error && e.message === 'confirm_duplicate') {
        this.alert.set(
          'Đã có giao dịch cùng ngày và số tiền. Kiểm tra sổ trước khi xác nhận đây là khoản khác.',
        );
        return;
      }
      this.alert.set(
        'Chưa xác minh được kết quả. Kiểm tra mạng và tải lại hộp thư trước khi thử lại.',
      );
    } finally {
      this.busy.set(false);
    }
  }
  async refresh() {
    if (!this.remote || !this.active) return;
    const load = ++this.loadId;
    this.inputStatus.set('');
    try {
      const { data, error } = await this.auth.client!.rpc('capture_list');
      if (!this.active || !this.remote || load !== this.loadId) return;
      if (error) throw Error();
      const rows = data.items as Item[];
      this.pending.set(rows.filter((i) => i.state === 'pending'));
      this.history.set(rows.filter((i) => i.state !== 'pending'));
      this.connected.set(data.banks);
      if (this.reviewId && this.tab() === 'inbox') {
        const target = this.pending().find((row) => row.id === this.reviewId);
        this.reviewId = '';
        if (target) {
          this.review(target);
          return;
        }
        this.info.set('Mục này đã được xử lý hoặc không có trong Hộp thư hiện tại.');
      }
      if (
        rows.some(
          (i) =>
            i.reason === 'auto' &&
            i.state === 'expenses' &&
            !this.state.service.data().expenses.some((e) => e.id === 'capture-' + i.id),
        ) &&
        this.tab() === 'inbox'
      ) {
        void this.state.service.sync().catch(() => {});
      }
      if (this.tab() === 'inbox' && this.inspectInput()) {
        this.inputStatus.set('Đang kiểm tra…');
        const result = await this.auth.client!.rpc('capture_status');
        if (!this.active || load !== this.loadId || this.tab() !== 'inbox') return;
        if (result.error) {
          this.inputStatus.set('Không kiểm tra được. Hãy tải lại.');
          return;
        }
        const times = Object.values(result.data as Record<string, { received?: string }>).map(
          (item) => (item.received ? Date.parse(item.received) : 0),
        );
        const latest = Math.max(0, ...times);
        this.inputStatus.set(
          latest
            ? 'Máy chủ nhận giao dịch gần nhất lúc ' +
                this.formatTime(new Date(latest).toISOString()) +
                ' (giờ Việt Nam).'
            : 'Chưa thấy giao dịch trong 30 ngày qua từ các kết nối hiện tại.',
        );
      }
      if (this.tab() === 'setup') {
        const result = await this.auth.client!.rpc('capture_status');
        if (!this.active || !this.remote || load !== this.loadId || this.tab() !== 'setup') return;
        if (result.error) throw Error();
        this.details.set(result.data);
        if (this.code() && !result.data[this.bank]?.pending) {
          this.resetCode();
          this.info.set(
            this.bank === 'BILL'
              ? 'Mã đã đóng. Kiểm tra hạn khóa trước khi chia sẻ ảnh.'
              : 'Mã đã đóng. Kiểm tra hạn khóa và bật Tự động hóa trên iPhone.',
          );
        }
      }
    } catch {
      if (load === this.loadId && this.tab() !== 'scan')
        this.alert.set('Không tải được hộp thư. Kiểm tra kết nối rồi thử lại.');
    }
  }
  transfer(i: Item) {
    return this.pending().some(
      (other) =>
        other.bank !== i.bank &&
        other.amount === -i.amount &&
        Math.abs(Date.parse(other.time + '+07:00') - Date.parse(i.time + '+07:00')) <= 300000,
    );
  }
  clearRules() {
    if (!confirm('Xóa các nhóm đã ghi nhớ khi quét trên trình duyệt này?')) return;
    try {
      localStorage.removeItem(this.rules);
      this.info.set('Đã xóa nhóm ghi nhớ khi quét.');
    } catch {
      this.alert.set('Không thể xóa. Kiểm tra quyền lưu trữ.');
    }
  }
  review(i: Item) {
    this.alert.set('');
    this.info.set('');
    this.panel().nativeElement.scrollTop = 0;
    this.reviewDraft.set({
      item: i,
      origin: i.bank + ' · ' + i.time.slice(11),
      amount: Math.abs(i.amount),
      date: i.time.slice(0, 10),
      text: i.receipt || i.label || 'Giao dịch ' + i.bank,
      direction: i.amount > 0 ? 'income' : 'expense',
      group: i.category || 'other',
      warning:
        (i.similar ? 'Có mục gần giờ và cùng số tiền. Đối chiếu trước khi lưu. ' : '') +
        (this.transfer(i) ? 'Có thể là chuyển nội bộ. ' : '') +
        'Nếu số tiền hoặc ngày chưa đúng, bỏ qua và nhập tay.',
    });
  }
  async decide(i: Item, decision: string, details: Record<string, string> = {}) {
    if (!this.active || !this.remote || !navigator.onLine || !this.state.service.db.writable)
      throw Error();
    const { data, error } = await this.auth.client!.rpc('capture_decide', {
      item_id: i.id,
      decision,
      details,
    });
    if (error?.message === 'confirm_duplicate') {
      await this.state.service.sync();
      throw new Error('confirm_duplicate');
    }
    if (error || !data) throw Error();
    if (!this.active) return;
    await this.refresh();
    if (decision === 'save' || decision === 'undo')
      await this.state.service
        .sync()
        .catch(() => this.alert.set('Đã cập nhật trên máy chủ. Đợi đồng bộ.'));
  }
  async action(i: Item, decision: string) {
    if (
      this.busy() ||
      !confirm(
        decision === 'undo'
          ? 'Hoàn tác giao dịch đã ghi?'
          : 'Loại khỏi hàng chờ, không ghi vào sổ?',
      )
    )
      return;
    this.busy.set(true);
    this.alert.set('');
    try {
      await this.decide(i, decision);
      if (this.reviewDraft()?.item?.id === i.id) this.reviewDraft.set(null);
    } catch {
      this.alert.set('Không thể cập nhật. Kiểm tra giao dịch và tải lại hộp thư.');
      await this.refresh();
    } finally {
      this.busy.set(false);
    }
  }
  async pair(disconnect: boolean) {
    if (!this.remote || !this.active || this.busy()) return;
    if (
      this.connected().includes(this.bank) &&
      !confirm('Khóa hiện tại sẽ ngừng hoạt động. Tiếp tục?')
    )
      return;
    this.busy.set(true);
    this.resetCode();
    this.secret.set('');
    this.alert.set('');
    try {
      const { data, error } = await this.auth.client!.rpc('capture_pair', {
        bank_code: this.bank,
        disconnect,
      });
      if (error) throw Error();
      if (!this.active) return;
      if (!disconnect && this.panel().nativeElement.open && this.tab() === 'setup')
        this.secret.set(data);
      await this.refresh();
    } catch {
      this.alert.set('Chưa cập nhật được kết nối. Thử lại khi có mạng.');
    } finally {
      this.busy.set(false);
    }
  }
  async copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      this.info.set('Đã sao chép. Chỉ dán vào Phím tắt riêng của bạn.');
    } catch {
      this.alert.set('Không thể sao chép. Kiểm tra quyền clipboard.');
    }
  }
}
