import { Component, DestroyRef, HostListener, inject, signal } from '@angular/core';
import { Workspace } from '../workspace';

const messages = {
  queued: 'Máy chủ đã nhận yêu cầu, đang chờ kết quả gửi.',
  accepted: 'Máy chủ đã gửi. Dịch vụ đẩy đã chấp nhận.',
  expired: 'Đăng ký đã hết hạn. Bật lại thông báo trên thiết bị này.',
  auth: 'Dịch vụ đẩy từ chối xác thực máy chủ. Báo lỗi cho SideKick.',
  limited: 'Dịch vụ đẩy giới hạn số lần gửi. Hãy thử lại sau.',
  provider: 'Dịch vụ đẩy tạm thời gặp lỗi. Hãy thử lại sau.',
  network: 'Máy chủ chưa nhận được phản hồi qua mạng. Chưa xác nhận đã gửi.',
  invalid: 'Không thể tạo thông báo. Tắt rồi bật lại thông báo và thử lại.',
  rejected: 'Dịch vụ đẩy từ chối yêu cầu. Bật lại thông báo và thử lại.',
  skipped: 'Không gửi vì không còn thiết bị hoặc yêu cầu phù hợp khi đến giờ.',
  unknown: 'Quá 90 giây chưa có kết quả. Không thể xác nhận đã gửi. Hãy thử lại.',
};
type Entry = {
  kind: 'test' | 'review';
  provider: string;
  stage: keyof typeof messages;
  updated: string;
  sent?: string | null;
  received?: string | null;
  confirmed?: string | null;
  latencyMs?: number | null;
};

@Component({
  selector: 'app-push-diagnostics',
  template: ` <details class="push-check" (toggle)="toggle($event)">
    <summary>Chẩn đoán thông báo đẩy</summary>
    <div class="push-check-body">
      <div class="buttons">
        <strong>{{ connection() }}</strong>
        <button type="button" [disabled]="loading()" (click)="refresh()">
          {{ loading() ? 'Đang kiểm tra…' : 'Kiểm tra lại' }}
        </button>
      </div>
      <p>{{ permission() }}</p>
      <p>{{ registration() }}</p>
      <div aria-live="polite">
        @if (error()) {
          <p>Chưa đọc được kết quả từ máy chủ. Kiểm tra mạng rồi thử lại.</p>
        } @else {
          @for (row of rows(); track row.kind) {
            <div class="push-result" [attr.data-state]="row.stage">
              <strong
                >{{ row.kind === 'test' ? 'Gửi thử' : 'Nhắc duyệt' }} · {{ row.provider }}</strong
              >
              <time [attr.datetime]="row.sent || row.updated"
                >{{ row.sent ? 'Bắt đầu gửi' : 'Cập nhật' }} ·
                {{ format(row.sent || row.updated) }}</time
              >
              <p>{{ messages[row.stage] }}</p>
              @if (row.confirmed && row.received) {
                <div class="push-received">
                  <strong>✓ Thiết bị đã nhận</strong>
                  <time [attr.datetime]="row.received">{{ format(row.received) }}</time>
                  @if (row.latencyMs != null) {
                    <span>Độ trễ ước tính · {{ latency(row.latencyMs) }}</span>
                  } @else {
                    <span>Không đo được độ trễ do lệch đồng hồ. Hãy bật ngày giờ tự động.</span>
                  }
                </div>
              } @else if (row.stage === 'accepted' || row.stage === 'network' || row.stage === 'unknown') {
                <p>
                  Chưa có xác nhận từ thiết bị. Có thể máy đang ngoại tuyến hoặc chưa cập nhật
                  SideKick.
                </p>
              }
            </div>
          } @empty {
            @if (!loading()) {
              <p>Chưa có lượt gửi được ghi nhận trong phiên này. Hãy bật thông báo và gửi thử.</p>
            }
          }
        }
      </div>
      <p>
        Hiển thị lần gần nhất của từng loại. Apple hoặc Google chấp nhận chưa có nghĩa là điện thoại
        đã hiển thị thông báo.
      </p>
      <p>
        Thiết bị xác nhận khi nhận dữ liệu đẩy, trước khi bạn mở thông báo. Độ trễ tính từ lúc bắt
        đầu gửi, không gồm 30 giây hẹn giờ.
      </p>
      <p>{{ advice }}</p>
    </div>
  </details>`,
})
export class PushDiagnostics {
  private readonly auth = inject(Workspace).service.auth;
  private readonly owner = this.auth.user()?.id;
  private timer?: number;
  private visible = false;
  private version = 0;
  readonly messages = messages;
  readonly rows = signal<Entry[]>([]);
  readonly loading = signal(false);
  readonly error = signal(false);
  readonly connection = signal('');
  readonly permission = signal('');
  readonly registration = signal('');
  readonly advice =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
      ? 'iPhone · Mở từ Màn hình chính. Kiểm tra Cài đặt → Thông báo → SideKick, Màn hình khóa và chế độ Tập trung.'
      : /Android/.test(navigator.userAgent)
        ? 'Android · Kiểm tra quyền thông báo của SideKick và Chrome, quyền trang web, Không làm phiền và giới hạn pin chạy nền.'
        : 'Kiểm tra quyền thông báo của trang web và trình duyệt trong hệ điều hành, cùng chế độ Không làm phiền.';
  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }
  latency(ms: number) {
    return ms < 1000
      ? ms + ' ms'
      : (ms / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 2 }) + ' giây';
  }
  format(iso: string) {
    return new Date(iso).toLocaleString('vi-VN');
  }
  private stop() {
    clearTimeout(this.timer);
    this.version++;
    this.visible = false;
  }
  toggle(event: Event) {
    this.stop();
    this.visible = (event.target as HTMLDetailsElement).open;
    if (this.visible) void this.refresh();
  }
  @HostListener('window:online')
  @HostListener('window:offline')
  @HostListener('document:visibilitychange')
  async refresh() {
    clearTimeout(this.timer);
    const id = ++this.version;
    if (!this.visible || document.hidden || !this.owner || this.auth.user()?.id !== this.owner)
      return;
    this.loading.set(true);
    this.connection.set(navigator.onLine ? 'Có kết nối mạng' : 'Đang ngoại tuyến');
    this.permission.set(
      !('Notification' in window)
        ? 'Thiết bị chưa hỗ trợ thông báo trong trình duyệt này.'
        : Notification.permission === 'granted'
          ? 'Quyền thông báo · Đã cho phép'
          : Notification.permission === 'denied'
            ? 'Quyền thông báo · Đang bị chặn. Cho phép lại trong cài đặt.'
            : 'Quyền thông báo · Chưa cấp',
    );
    this.registration.set('');
    try {
      const reg = await navigator.serviceWorker?.getRegistration().catch(() => undefined);
      const sub = await reg?.pushManager?.getSubscription().catch(() => undefined);
      if (id !== this.version) return;
      this.registration.set(
        !reg?.active
          ? 'Dịch vụ chạy nền chưa sẵn sàng. Mở lại ứng dụng.'
          : !sub
            ? 'Chưa có đăng ký đẩy trên trình duyệt. Bật thông báo để tiếp tục.'
            : 'Trình duyệt đã đăng ký. Đang kiểm tra máy chủ…',
      );
      if (!navigator.onLine) throw Error();
      const [history, status] = await Promise.all([
        this.auth.client!.rpc('push_diagnostics'),
        sub
          ? this.auth.client!.rpc('bank_push_device', { action: 'status', device: sub.toJSON() })
          : null,
      ]);
      if (id !== this.version || this.owner !== this.auth.user()?.id) return;
      if (status)
        this.registration.set(
          status.error
            ? 'Không xác nhận được đăng ký trên máy chủ.'
            : status.data === true
              ? 'Máy chủ đã liên kết thiết bị với phiên này.'
              : 'Thiết bị chưa liên kết với phiên này. Hãy bật lại thông báo.',
        );
      if (history.error || !Array.isArray(history.data)) throw Error();
      this.rows.set(history.data);
      this.error.set(false);
      if (
        this.rows().some(
          (x) =>
            x.stage === 'queued' ||
            (!!x.sent &&
              !x.confirmed &&
              ['accepted', 'network'].includes(x.stage) &&
              Date.now() - Date.parse(x.sent) < 90000),
        )
      )
        this.timer = window.setTimeout(() => void this.refresh(), 5000);
    } catch {
      if (id === this.version) {
        this.error.set(true);
        if (this.registration().includes('Đang kiểm tra'))
          this.registration.set('Chưa xác nhận được đăng ký trên máy chủ.');
      }
    } finally {
      if (id === this.version) this.loading.set(false);
    }
  }
}
