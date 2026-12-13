import { Component, computed, inject, signal, HostListener } from '@angular/core';
import { probeCdn, probePath } from '../services/cdn-probe';
import config from '../../../ngsw-config.json';
import { PwaService } from '../services/pwa.service';

@Component({
  selector: 'app-pwa-diagnostics',
  template: `
    <button type="button" class="open" aria-haspopup="dialog" (click)="open(panel)">
      Chẩn đoán PWA <span aria-hidden="true">›</span>
    </button>
    <dialog
      #panel
      (close)="stopProbe()"
      aria-labelledby="diag-title"
      (keydown.escape)="$event.stopPropagation()"
    >
      <header>
        <h2 id="diag-title">Chẩn đoán PWA</h2>
        <button type="button" aria-label="Đóng chẩn đoán" (click)="panel.close()">×</button>
      </header>
      <section>
        <strong>{{ status() }}</strong>
        <div class="pair">
          <span>Tài nguyên đã lưu</span><b>{{ count() }}</b>
        </div>
        @if (pwa.resources(); as cache) {
          <progress
            aria-label="Tài nguyên đã lưu"
            [value]="cache.loaded"
            [max]="cache.total"
          ></progress>
        }
      </section>
      <dl>
        @for (row of rows().slice(0, 2); track row[0]) {
          <div class="pair">
            <dt>{{ row[0] }}</dt>
            <dd>{{ row[1] }}</dd>
          </div>
        }
      </dl>
      <div class="cdn-panel">
        <div class="pair">
          <h3>CDN Vercel</h3>
          <button type="button" class="retest" (click)="measure()" [disabled]="probing()">
            Đo lại
          </button>
        </div>
        <div class="cdn-result" aria-live="polite">
          @if (sample(); as result) {
            <span
              >Vùng <em>{{ result.region }}</em></span
            >
            <span
              >Cache <em [class.hit]="result.cache === 'HIT'">{{ result.cache }}</em></span
            >
          } @else {
            {{ message() }}
          }
        </div>
        <label class="pair"
          >Mạng đang thử
          <select #network (change)="measure(network.value)" [value]="label()">
            <option value="Chưa chọn">Chưa chọn</option>
            <option>Wi-Fi</option>
            <option>4G</option>
            <option>5G</option>
            <option>Khác</option>
          </select>
        </label>
        <small
          >{{ probePath }} ·
          {{ sample()?.at?.toLocaleTimeString('vi-VN') ?? 'Chưa có kết quả' }}</small
        >
      </div>
      <details>
        <summary>Chi tiết ứng dụng</summary>
        <dl>
          @for (row of rows().slice(2); track row[0]) {
            <div class="pair">
              <dt>{{ row[0] }}</dt>
              <dd>{{ row[1] }}</dd>
            </div>
          }
        </dl>
        <p>
          Thời gian tính từ khi mở trang đến lần đầu sẵn sàng ngoại tuyến. Mở lại từ nền không đặt
          lại bộ đếm.
        </p>
      </details>
      <button type="button" class="copy" [disabled]="busy() || probing()" (click)="copy(panel)">
        Sao chép báo cáo
      </button>
      <div aria-live="polite">{{ feedback() }}</div>
      @if (fallback()) {
        <textarea
          readonly
          aria-label="Báo cáo chẩn đoán"
          rows="6"
          [value]="fallback()"
          (focus)="text.select()"
          #text
        ></textarea>
      }
    </dialog>
  `,
})
export class PwaDiagnostics {
  readonly pwa = inject(PwaService);
  readonly busy = signal(false);
  readonly probePath = probePath;
  readonly sample = signal<Awaited<ReturnType<typeof probeCdn>> | null>(null);
  readonly probing = signal(false);
  readonly label = signal('Chưa chọn');
  readonly message = signal('');
  private pending?: AbortController;

  stopProbe() {
    this.pending?.abort();
    this.pending = undefined;
    this.probing.set(false);
  }

  @HostListener('window:offline')
  disconnected() {
    this.stopProbe();
    this.sample.set(null);
    this.message.set('Ngoại tuyến · Kết nối lại để đo CDN.');
    this.feedback.set('');
    this.fallback.set('');
  }

  async measure(label = this.label()) {
    this.stopProbe();
    this.label.set(label);
    this.feedback.set('');
    this.fallback.set('');
    this.sample.set(null);
    if (!navigator.onLine) return this.disconnected();
    const request = new AbortController();
    this.pending = request;
    this.probing.set(true);
    this.message.set('Đang đo CDN…');
    const timer = window.setTimeout(() => request.abort(), 5000);
    try {
      const result = await probeCdn(request.signal);
      if (this.pending === request) this.sample.set(result);
    } catch {
      if (this.pending === request)
        this.message.set('Không đo được CDN. Kiểm tra mạng rồi đo lại.');
    } finally {
      window.clearTimeout(timer);
      if (this.pending === request) this.stopProbe();
    }
  }
  readonly feedback = signal('');
  readonly fallback = signal('');
  private readonly build = document
    .querySelector<HTMLScriptElement>('script[src*="main-"]')
    ?.src.match(/main-([\w-]+)\.js/)?.[1];
  private readonly standalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    Reflect.get(navigator, 'standalone') === true;
  readonly status = computed(
    () =>
      ({
        loading: 'Đang chuẩn bị',
        ready: 'Sẵn sàng ngoại tuyến',
        paused: 'Chờ kết nối',
        failed: 'Chưa sẵn sàng',
        unsupported: 'Chỉ trực tuyến',
      })[this.pwa.offline()],
  );
  readonly count = computed(() => {
    const data = this.pwa.resources();
    return data ? data.loaded + ' / ' + data.total : 'Chưa xác định';
  });
  readonly rows = computed(() => {
    const time = this.pwa.firstReadyMs();
    return [
      [
        'Thời gian sẵn sàng',
        time === null
          ? 'Chưa ghi nhận'
          : (time / 1000).toLocaleString('vi-VN', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 3,
            }) + ' giây',
      ],
      ['Phiên bản', config.appData.release + (this.build ? ' · ' + this.build : '')],
      ['Mã bộ nhớ đệm', this.pwa.resources()?.hash.slice(0, 8) ?? 'Chưa xác định'],
      ['Chế độ', this.standalone ? 'Ứng dụng' : 'Trình duyệt'],
      ['Trình duyệt báo', this.pwa.online() ? 'Có mạng' : 'Ngoại tuyến'],
      ['Bản cập nhật', this.pwa.ready() ? 'Đã tải về' : 'Chưa phát hiện'],
    ];
  });
  open(panel: HTMLDialogElement) {
    this.feedback.set('');
    this.fallback.set('');
    panel.showModal();
    panel.scrollTop = 0;
    void this.measure('Chưa chọn');
  }
  async copy(panel: HTMLDialogElement) {
    this.busy.set(true);
    this.fallback.set('');
    this.feedback.set('');
    const sample = this.sample();
    const report = [
      'SideKick PWA · ' + new Date().toISOString(),
      this.status(),
      'Tài nguyên đã lưu · ' + this.count(),
      ...this.rows().map((row) => row.join(' · ')),
      'Mạng tự chọn · ' + this.label(),
      'CDN Vercel · HEAD ' + probePath,
      ...(sample
        ? [
            'Vùng CDN · ' + sample.region,
            'Cache CDN · ' + sample.cache,
            'Đo lúc · ' + sample.at.toISOString(),
          ]
        : [this.message()]),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(report);
      this.feedback.set('Đã sao chép báo cáo.');
    } catch {
      this.fallback.set(report);
      this.feedback.set('Không thể sao chép tự động. Chạm vào báo cáo để chọn và sao chép.');
    } finally {
      this.busy.set(false);
      requestAnimationFrame(() => {
        if (panel.open) panel.scrollTop = panel.scrollHeight;
      });
    }
  }
}
