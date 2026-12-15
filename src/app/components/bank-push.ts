import { PushDiagnostics } from './push-diagnostics';
import { viewChild, Component, DestroyRef, inject, signal } from '@angular/core';
import { Workspace } from '../workspace';

const serverKey =
  'BNsLMXztRwF-UmnHf1WFUQj4hA7XadG2WmYjeHjJD9cCdT5MWr0xDH_aKFoHp-j7xn7xZK0ullqarbOfjosScO0';

@Component({
  selector: 'app-bank-push',
  imports: [PushDiagnostics],
  template: `
    <section class="bank-push" aria-label="Thông báo trên thiết bị">
      <div>
        <strong>Nhắc duyệt khi đóng ứng dụng</strong>
        <p role="status">{{ hint() }}</p>
      </div>
      @if (enabled()) {
        <div class="push-test">
          <button
            type="button"
            class="primary"
            (click)="schedule()"
            [disabled]="busy() || waiting()"
          >
            Gửi thông báo thử
          </button>
          <p role="status">{{ testHint() }}</p>
        </div>
      }
      @if (supported) {
        <button type="button" [disabled]="busy()" [class.primary]="!enabled()" (click)="toggle()">
          {{ busy() ? 'Đang xử lý…' : enabled() ? 'Tắt thông báo' : 'Bật thông báo' }}
        </button>
      }
      <app-push-diagnostics />
    </section>
  `,
})
export class BankPush {
  private readonly auth = inject(Workspace).service.auth;
  private readonly owner = this.auth.user()?.id;
  private readonly ios =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  readonly install =
    this.ios &&
    !matchMedia('(display-mode: standalone)').matches &&
    !(navigator as Navigator & { standalone?: boolean }).standalone;
  readonly supported =
    !this.install &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window;
  readonly busy = signal(false);
  readonly enabled = signal(false);
  readonly hint = signal(
    this.install
      ? 'Trên iPhone, dùng Safari → Chia sẻ → Thêm vào Màn hình chính. Mở SideKick từ biểu tượng đó để bật thông báo (iOS 16.4 trở lên).'
      : this.supported
        ? 'Đang kiểm tra…'
        : 'Trình duyệt này chưa hỗ trợ thông báo đẩy.',
  );
  private registration?: ServiceWorkerRegistration;
  private async device(action: string, sub: PushSubscription) {
    if (!this.owner || this.owner !== this.auth.user()?.id) throw Error();
    const { data, error } = await this.auth.client!.rpc('bank_push_device', {
      action,
      device: sub.toJSON(),
    });
    if (error) throw Error();
    return data === true;
  }
  private describe() {
    this.hint.set(
      this.enabled()
        ? 'Đã bật trên thiết bị này. Chỉ hiện lời nhắc, không hiện chi tiết giao dịch.'
        : Notification.permission === 'denied'
          ? 'Quyền bị chặn. Cho phép thông báo trong cài đặt thiết bị hoặc trình duyệt rồi thử lại.'
          : 'Chỉ hiện lời nhắc, không hiện số tiền, ngân hàng hay tài khoản.',
    );
  }
  async ngOnInit() {
    if (!this.supported) return;
    this.busy.set(true);
    try {
      this.registration = await navigator.serviceWorker.getRegistration();
      const sub = await this.registration?.pushManager.getSubscription();
      this.enabled.set(!!sub && (await this.device('status', sub)));
      this.describe();
    } catch {
      this.hint.set('Chưa kiểm tra được. Kiểm tra mạng rồi mở lại Hộp thư.');
    } finally {
      this.busy.set(false);
    }
  }
  readonly waiting = signal(false);
  readonly testHint = signal('Gửi sau 30 giây, chỉ tới thiết bị này.');
  private readonly diagnostics = viewChild(PushDiagnostics);
  private timer?: number;
  private readonly destroy = inject(DestroyRef);
  constructor() {
    this.destroy.onDestroy(() => clearTimeout(this.timer));
  }
  async schedule() {
    if (this.busy() || this.waiting() || !this.enabled()) return;
    this.busy.set(true);
    this.testHint.set('Đang đặt lịch…');
    try {
      const sub = await this.registration?.pushManager.getSubscription();
      if (!sub || this.owner !== this.auth.user()?.id || Notification.permission === 'denied')
        throw Error();
      const { data, error } = await this.auth.client!.rpc('schedule_push_test', {
        endpoint_url: sub.endpoint,
      });
      if (error) throw Error();
      if (!data) {
        this.testHint.set(
          'Chưa đặt được lịch. Mỗi tài khoản có thể thử 1 lần/phút. Hãy kiểm tra thiết bị và thử lại.',
        );
        return;
      }
      if (this.destroy.destroyed) return;
      this.waiting.set(true);
      void this.diagnostics()?.refresh();
      this.testHint.set('Đã hẹn gửi sau 30 giây. Bạn có thể đóng SideKick ngay bây giờ.');
      this.timer = window.setTimeout(() => {
        this.waiting.set(false);
        this.testHint.set(
          'Bạn có thể thử lại. Nếu chưa nhận được, hãy kiểm tra quyền thông báo và chế độ Tập trung.',
        );
      }, 60000);
    } catch {
      this.testHint.set('Không thể xác nhận lịch gửi. Kiểm tra kết nối và quyền thông báo.');
    } finally {
      this.busy.set(false);
    }
  }
  async toggle() {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      if (!this.enabled() && (await Notification.requestPermission()) !== 'granted') {
        this.describe();
        return;
      }
      const reg = (this.registration ??= await navigator.serviceWorker.getRegistration());
      if (!reg?.active) throw Error();
      const existing = await reg.pushManager.getSubscription();
      if (this.enabled()) {
        if (existing) {
          if (!(await this.device('disable', existing))) throw Error();
          await existing.unsubscribe().catch(() => false);
        }
        clearTimeout(this.timer);
        this.waiting.set(false);
        this.testHint.set('Gửi sau 30 giây, chỉ tới thiết bị này.');
        this.enabled.set(false);
      } else {
        // Never reuse another login's endpoint on a shared browser.
        if (existing && !(await this.device('status', existing))) {
          if (!(await existing.unsubscribe())) throw Error();
        }
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: serverKey,
        });
        if (!(await this.device('enable', sub))) throw Error();
        this.enabled.set(true);
      }
      this.describe();
      void this.diagnostics()?.refresh();
    } catch {
      this.hint.set('Không thể đổi thông báo. Kiểm tra mạng và quyền thông báo rồi thử lại.');
    } finally {
      this.busy.set(false);
    }
  }
}
