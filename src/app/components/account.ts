import {
  Component,
  output,
  inject,
  signal,
  effect,
  viewChild,
  ElementRef,
  computed,
  DestroyRef,
  HostListener,
} from '@angular/core';
import { RecordSummary } from './record-summary';
import { FormsModule } from '@angular/forms';
import { JsonPipe } from '@angular/common';
import { DataService } from '../services/data.service';
import { Workspace } from '../workspace';
import { PwaService } from '../services/pwa.service';
@Component({
  selector: 'app-account',
  imports: [FormsModule, JsonPipe, RecordSummary],
  template: `
    @if (auth.ready() && auth.config()?.enabled) {
      <button
        type="button"
        aria-label="Tài khoản"
        class="account-menu-toggle"
        [attr.title]="
          auth.user() ? 'Đã đăng nhập · ' + auth.user()?.email : 'Menu · Chưa đăng nhập'
        "
        [attr.aria-expanded]="menu()"
        (click)="menu.set(!menu())"
      >
        <span
          class="account-avatar"
          [class.signed-in]="!!auth.user()"
          role="img"
          [attr.aria-label]="auth.user() ? 'Đã đăng nhập: ' + auth.user()?.email : 'Chưa đăng nhập'"
        >
          @if (auth.user()) {
            {{ initials() }}
          } @else {
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
            >
              <circle cx="12" cy="8" r="3.5" />
              <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
            </svg>
          }
        </span>
        <span>Tài khoản</span>
      </button>
      @if (menu()) {
        <nav aria-label="Menu tài khoản" class="account-menu">
          <div class="account-menu-identity">
            <strong>{{ auth.user() ? 'Đã đăng nhập' : data.scope() === 'device' ? 'Chỉ lưu trên thiết bị' : 'Bạn đang xem với tư cách khách' }}</strong>
            @if (auth.user()) {
              <span>{{ auth.user()?.email }}</span>
            }
          </div>
          @if (!auth.user()) {
            @if (data.scope() === 'device') {
              <p>Người dùng chung trình duyệt có thể xem dữ liệu này. Đăng nhập rồi vào Sao lưu để chọn dữ liệu muốn nhập.</p>
              <button (click)="menu.set(false); state.changeScreen('Sao lưu')">Sao lưu dữ liệu</button>
            }
            <button (click)="show('login')">Đăng nhập</button>
            @if (auth.config()?.registration === 'public') {
              <button (click)="show('signup')">Đăng ký</button>
            }
          } @else {
            <button (click)="openDetails()">Tài khoản</button>
            <button (click)="menu.set(false); state.changeScreen('Sao lưu')">
              Sao lưu dữ liệu
            </button>
            <button (click)="menu.set(false); run('logout')">Đăng xuất</button>
          }
        </nav>
      }
      <section class="account-panel" aria-label="Tài khoản">
        @if (!auth.user()) {
          <dialog
            #dialog
            aria-label="Tài khoản SideKick"
            (cancel)="$event.preventDefault(); close()"
          >
            <div class="popup-heading"><h2>Tài khoản</h2><button type="button" class="popup-x" aria-label="Đóng tài khoản" (click)="close()">×</button></div>
            @if (pwa.ready()) {
              <section class="account-update" aria-label="Cập nhật SideKick">
                <p>Có phiên bản SideKick mới. Cập nhật để dùng giao diện tài khoản mới nhất.</p>
                <p class="muted">Bạn sẽ cần nhập lại mật khẩu sau khi tải lại.</p>
                <button
                  type="button"
                  (click)="pwa.reload(updateBlocked())"
                  [disabled]="updateBlocked() || pwa.updating()"
                >
                  {{ pwa.updating() ? 'Đang cập nhật…' : 'Cập nhật SideKick' }}
                </button>
                @if (updateBlocked()) {
                  <p>Lưu hoặc bỏ thay đổi đang nhập trước khi cập nhật.</p>
                }
                @if (pwa.error()) {
                  <p role="alert">{{ pwa.error() }}</p>
                }
              </section>
            }
            @if (sent()) {
              <section
                class="account-result"
                #result
                tabindex="-1"
                aria-label="Hướng dẫn kiểm tra email"
              >
                <span class="account-result-icon" aria-hidden="true">✉</span>
                <h2>
                  {{
                    sent() === 'signup' ? 'Kiểm tra email để xác minh' : 'Kiểm tra email khôi phục'
                  }}
                </h2>
                <p class="account-email">{{ email }}</p>
                <p>
                  {{
                    sent() === 'signup'
                      ? 'Mở email SideKick và bấm xác minh để hoàn tất đăng ký.'
                      : 'Nếu địa chỉ hợp lệ, mở email SideKick để đặt mật khẩu mới.'
                  }}
                </p>
                <p class="muted">Chưa thấy thư? Kiểm tra mục Spam hoặc Thư rác.</p>
                @if (sent() === 'signup') {
                  <button
                    type="button"
                    (click)="run('resend')"
                    [disabled]="busy() || cooldown() > 0"
                  >
                    {{
                      cooldown() > 0
                        ? 'Gửi lại sau ' + cooldown() + ' giây'
                        : 'Gửi lại email xác minh'
                    }}
                  </button>
                }
                <button type="button" (click)="emailLogin()">
                  {{ sent() === 'signup' ? 'Tôi đã xác minh · Đăng nhập' : 'Quay lại đăng nhập' }}
                </button>
                <button type="button" (click)="sent.set(null)">Dùng email khác</button>
              </section>
            } @else {
              <h2>
                {{ state.accountMode() === 'signup' ? 'Đăng ký SideKick' : 'Đăng nhập SideKick' }}
              </h2>
              @if (auth.confirmation()) {
                <button (click)="run('confirm')" [disabled]="busy()">
                  Xác nhận liên kết email
                </button>
              }
              @if (auth.googleAvailable()) {
                <button (click)="run('google')" [disabled]="busy()">Tiếp tục với Google</button>
              }
              <form
                #credentials="ngForm"
                (ngSubmit)="
                  credentials.valid
                    ? run(state.accountMode() === 'signup' ? 'signup' : 'login')
                    : error.set('Nhập email hợp lệ và mật khẩu ít nhất 8 ký tự.')
                "
                aria-label="Đăng nhập bằng email"
              >
                <label
                  >Email
                  <input
                    name="email"
                    type="email"
                    email
                    autocomplete="username"
                    [(ngModel)]="email"
                    (ngModelChange)="error.set('')"
                    required
                /></label>
                <label
                  >Mật khẩu
                  <input
                    name="password"
                    [type]="passwordVisible() ? 'text' : 'password'"
                    [autocomplete]="
                      state.accountMode() === 'signup' ? 'new-password' : 'current-password'
                    "
                    [(ngModel)]="password"
                    (ngModelChange)="error.set('')"
                    aria-describedby="account-password-help"
                    minlength="8"
                    required
                /></label>
                <p id="account-password-help" class="muted">Mật khẩu tối thiểu 8 ký tự.</p>
                <button
                  type="button"
                  class="password-visibility"
                  [attr.aria-pressed]="passwordVisible()"
                  (click)="passwordVisible.set(!passwordVisible())"
                >
                  {{ passwordVisible() ? 'Ẩn mật khẩu' : 'Hiện mật khẩu' }}
                </button>
                <button class="primary-action" [disabled]="busy()">
                  {{
                    busy() && (activeAction() === 'login' || activeAction() === 'signup')
                      ? 'Đang xử lý…'
                      : state.accountMode() === 'signup'
                        ? 'Tạo tài khoản'
                        : 'Đăng nhập'
                  }}
                </button>
              </form>
              @if (auth.config()?.registration === 'public') {
                <button (click)="switchMode()" [disabled]="busy()">
                  {{ state.accountMode() === 'signup' ? 'Đăng nhập bằng email' : 'Đăng ký' }}
                </button>
                @if (
                  auth.needsEmailConfirmation()
                ) {
                  <button (click)="run('resend')" [disabled]="busy() || cooldown() > 0">
                    {{
                      cooldown() > 0
                        ? 'Gửi lại sau ' + cooldown() + ' giây'
                        : 'Gửi lại email xác minh'
                    }}
                  </button>
                }
              }
              @if (
                state.accountMode() === 'signup' &&
                auth.config()?.emailConfirmationRequired === false
              ) {
                <p>
                  Đăng ký xong là dùng ngay, không cần chờ email xác minh. Nhập đúng email để có thể
                  khôi phục mật khẩu.
                </p>
              }
              <button (click)="run('reset')" [disabled]="busy()">Quên mật khẩu</button>
              <p>
                Dữ liệu tài khoản chỉ mở sau khi đăng nhập. Dữ liệu cục bộ cũ vẫn nằm trên thiết bị.
              </p>
            }
            @if (message()) {
              <p role="status">{{ message() }}</p>
            }
            @if (error()) {
              <p role="alert">{{ error() }}</p>
            }
          </dialog>
        } @else {
          <details #details class="account-details">
            <summary hidden>Tài khoản</summary>
            <div class="popup-heading">
              <h2>Tài khoản</h2>
              <button type="button" class="popup-x" aria-label="Đóng tài khoản" (click)="closeDetails()">×</button>
            </div>
            <p class="account-menu-identity">{{ auth.user()?.email }}</p>
            <p>Trạng thái: {{ labels[data.status()] }} · {{ data.pendingCount() }} lệnh chờ</p>
            <button (click)="run('sync')" [disabled]="busy()">Thử đồng bộ lại</button>
            <button (click)="run('logout')" [disabled]="busy()">Đăng xuất</button>
            <button (click)="state.export()">Xuất dữ liệu của tôi</button>
            <button (click)="dismissSettings.emit(); state.resumeDraft()" [disabled]="!state.draft.pending()">
              Mở bản nháp đã giữ
            </button>
            <p>
              Dữ liệu đã đồng bộ nằm trên máy chủ; bản nháp và thay đổi chờ gửi còn trên trình duyệt
              này. Khi đăng xuất, dữ liệu trên máy được giữ cho lần đăng nhập lại.
            </p>
            <p>
              Bản sao tải xuống và bản sao lưu máy chủ có vòng đời riêng.
              <a href="/data-policy.html" target="_blank" rel="noopener noreferrer"
                >Cách lưu, xuất và xóa dữ liệu</a
              >.
            </p>
            <details>
              <summary>Xóa tài khoản</summary>
              <p>
                Xóa dữ liệu trên máy chủ và bộ nhớ tài khoản trên trình duyệt này. Các thiết bị khác
                phải đăng xuất để đóng bộ nhớ cục bộ. Bản sao bạn đã tải về không bị xóa.
              </p>
              @if (auth.googleOnly()) {
                <button
                  (click)="run('google-reauth')"
                  [disabled]="busy() || !auth.googleAvailable()"
                >
                  Xác nhận lại với Google
                </button>
                <p>
                  Sau khi quay lại, mở Xóa tài khoản và xác nhận lần nữa. Chọn đúng tài khoản Google
                  đang dùng.
                </p>
                @if (auth.googleReauthenticated()) {
                  <p role="status">Đã xác nhận lại Google. Bạn có thể xác nhận xóa.</p>
                }
              } @else {
                <label
                  >Mật khẩu để xác nhận
                  <input
                    type="password"
                    autocomplete="current-password"
                    [(ngModel)]="deletePassword"
                /></label>
              }
              <label
                ><input type="checkbox" [(ngModel)]="confirmDelete" /> Tôi xác nhận xóa tài khoản và
                dữ liệu</label
              >
              <button
                (click)="run('delete')"
                [disabled]="
                  busy() ||
                  !confirmDelete ||
                  (auth.googleOnly() ? !auth.googleReauthenticated() : !deletePassword)
                "
              >
                Xóa vĩnh viễn tài khoản
              </button>
            </details>
          </details>
          <p
            class="sync-status"
            [class.sr-only]="data.status() === 'synced' && !data.pendingCount()"
            aria-live="polite"
            aria-label="Trạng thái đồng bộ"
          >
            {{ labels[data.status()] }}
            @if (data.pendingCount()) {
              · {{ data.pendingCount() }} lệnh chờ
            }
          </p>
          @if (data.status() === 'auth') {
            <p role="alert">
              Phiên đã hết hạn. Bản sửa vẫn ở trên máy; đăng xuất rồi đăng nhập lại để gửi tiếp.
            </p>
          }
          @if (data.status() === 'conflict' || data.status() === 'invalid') {
            <section aria-label="Xử lý xung đột">
              <h2>
                {{
                  data.status() === 'invalid'
                    ? 'Dữ liệu chờ gửi bị máy chủ từ chối'
                    : 'Cần xử lý thay đổi từ thiết bị khác'
                }}
              </h2>
              @if (data.status() === 'invalid') {
                <p>
                  Thay đổi vẫn còn trên thiết bị. Xuất bản sao trước, sửa dữ liệu không hợp lệ rồi
                  thử giữ bản trên máy; hoặc dùng bản máy chủ và nhập lại bản sao đã sửa. Không có
                  lệnh nào bị tự động bỏ.
                </p>
              }
              <p>
                Hai lựa chọn dưới đây áp dụng cho toàn bộ nhóm thay đổi đang chờ, kể cả bản sửa dựa
                trên dữ liệu đã bị xóa. Xuất bản sao trước khi chọn.
              </p>
              <details>
                <summary>Bản trên máy chủ</summary>
                @if (data.engine?.server; as server) {
                  <h3>Việc</h3>
                  <app-record-summary [masked]="state.finance.hidden()" [rows]="server.tasks" [compare]="data.data().tasks" />
                  <h3>Chi tiêu</h3>
                  <app-record-summary [masked]="state.finance.hidden()" [rows]="server.expenses" [compare]="data.data().expenses" />
                  <h3>Ghi chú</h3>
                  <app-record-summary [masked]="state.finance.hidden()" [rows]="server.notes" [compare]="data.data().notes" />
                  <details>
                    <summary>Chi tiết kỹ thuật</summary>
                    <pre>{{ server | json }}</pre>
                  </details>
                }
              </details>
              <details>
                <summary>Bản sửa trên thiết bị này</summary>
                <h3>Việc</h3>
                <app-record-summary [masked]="state.finance.hidden()"
                  [rows]="data.data().tasks"
                  [compare]="data.engine?.server?.tasks"
                />
                <h3>Chi tiêu</h3>
                <app-record-summary [masked]="state.finance.hidden()"
                  [rows]="data.data().expenses"
                  [compare]="data.engine?.server?.expenses"
                />
                <h3>Ghi chú</h3>
                <app-record-summary [masked]="state.finance.hidden()"
                  [rows]="data.data().notes"
                  [compare]="data.engine?.server?.notes"
                />
                <details>
                  <summary>Chi tiết kỹ thuật</summary>
                  <pre>{{ data.data() | json }}</pre>
                </details>
              </details>
              <button (click)="run('local')" [disabled]="busy()">
                Giữ toàn bộ bản sửa trên máy, tạo lại nếu đã xóa
              </button>
              <button (click)="run('server')" [disabled]="busy()">
                Dùng máy chủ cho toàn bộ lệnh chờ
              </button>
            </section>
          }
        }
        @if (auth.user() && auth.confirmation()) {
          <section aria-label="Xác nhận liên kết email">
            <h2>Xác nhận liên kết email</h2>
            <p>
              Liên kết sẽ đăng nhập tài khoản nhận email. Bản nháp của tài khoản hiện tại được giữ
              riêng trên thiết bị.
            </p>
            <button (click)="run('confirm')" [disabled]="busy()">Xác nhận liên kết email</button>
          </section>
        }
        @if (auth.recovery()) {
          <label
            >Mật khẩu mới
            <input
              type="password"
              autocomplete="new-password"
              [(ngModel)]="newPassword"
              minlength="8"
          /></label>
          <button (click)="run('password')" [disabled]="busy() || newPassword.length < 8">
            Đặt mật khẩu mới
          </button>
        }
        @if (auth.user()) {
          @if (message()) {
            <p role="status">{{ message() }}</p>
          }
          @if (error()) {
            <p role="alert">{{ error() }}</p>
          }
        }
      </section>
    }
  `,
})
export class Account {
  readonly dismissSettings = output<void>();
  readonly data = inject(DataService);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  readonly sent = signal<'signup' | 'reset' | null>(null);
  readonly cooldown = signal(0);
  readonly passwordVisible = signal(false);
  readonly activeAction = signal('');
  readonly result = viewChild<ElementRef<HTMLElement>>('result');
  readonly initials = computed(() => {
    const user = this.auth.user();
    const name = user?.user_metadata?.['full_name'] || user?.email?.split('@')[0] || '';
    const parts = String(name)
      .trim()
      .split(/[\s._-]+/)
      .filter(Boolean);
    return parts
      .slice(0, 2)
      .map((part) => Array.from(part)[0])
      .join('')
      .toLocaleUpperCase('vi-VN');
  });
  private cooldownTimer?: ReturnType<typeof setInterval>;
  private startCooldown(): void {
    clearInterval(this.cooldownTimer);
    const until = Date.now() + 60000;
    this.cooldown.set(60);
    this.cooldownTimer = setInterval(() => {
      this.cooldown.set(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
      if (!this.cooldown()) clearInterval(this.cooldownTimer);
    }, 1000);
  }
  emailLogin(): void {
    this.sent.set(null);
    this.password = '';
    this.passwordVisible.set(false);
    this.message.set('');
    this.error.set('');
    this.state.accountMode.set('login');
  }
  switchMode(): void {
    this.state.accountMode.set(this.state.accountMode() === 'signup' ? 'login' : 'signup');
    this.password = '';
    this.passwordVisible.set(false);
    this.message.set('');
    this.error.set('');
  }
  closeDetails(): void {
    const element = this.details()?.nativeElement;
    if (element) element.open = false;
    this.focusMenu();
  }
  private focusMenu(): void {
    this.host.nativeElement.querySelector<HTMLButtonElement>('.account-menu-toggle')?.focus();
  }
  @HostListener('document:click', ['$event']) outside(event: MouseEvent): void {
    if (this.menu() && !event.composedPath().includes(this.host.nativeElement))
      this.menu.set(false);
  }
  @HostListener('keydown.escape', ['$event']) escapeMenu(event: Event): void {
    if (this.menu()) {
      event.stopPropagation();
      this.menu.set(false);
      this.focusMenu();
    }
  }

  readonly menu = signal(false);
  readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  readonly details = viewChild<ElementRef<HTMLDetailsElement>>('details');
  constructor() {
    inject(DestroyRef).onDestroy(() => clearInterval(this.cooldownTimer));
    effect(() => {
      this.result()?.nativeElement.focus({ preventScroll: true });
    });
    effect(() => {
      this.data.scope();
      this.email = '';
      this.password = '';
      this.deletePassword = '';
      this.newPassword = '';
      this.confirmDelete = false;
      this.error.set('');
      this.message.set('');
      this.menu.set(false);
      this.sent.set(null);
      this.passwordVisible.set(false);
    });
    effect(() => {
      const element = this.dialog()?.nativeElement;
      if (!element) return;
      if (this.state.accountOpen() || this.auth.confirmation()) {
        if (!element.open) element.showModal();
      } else element.close();
    });
  }
  show(mode: 'login' | 'signup'): void {
    this.menu.set(false);
    this.sent.set(null);
    this.message.set('');
    this.error.set('');
    this.auth.feedback.set('');
    this.state.showAccount(mode);
  }
  close(): void {
    this.dialog()?.nativeElement.close();
    this.password = '';
    this.passwordVisible.set(false);
    this.sent.set(null);
    this.error.set('');
    this.message.set('');
    this.state.closeAccount();
  }
  openDetails(): void {
    this.menu.set(false);
    const el = this.details()?.nativeElement;
    if (el) {
      el.open = true;
      el.scrollIntoView({ block: 'start' });
      el.querySelector('button')?.focus({ preventScroll: true });
    }
  }

  readonly auth = this.data.auth;
  readonly pwa = inject(PwaService);
  readonly updateBlocked = computed(
    () =>
      this.busy() ||
      this.state.busy() ||
      this.state.hasChanges() ||
      !!this.state.quickText().trim() ||
      !!this.state.quickUnscheduled().trim() ||
      !!this.state.pending(),
  );
  readonly state = inject(Workspace);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly message = signal('');
  email = '';
  password = '';
  newPassword = '';
  deletePassword = '';
  confirmDelete = false;
  readonly labels = {
    local: 'Đã lưu trên máy',
    syncing: 'Đang đồng bộ',
    synced: 'Đã đồng bộ',
    conflict: 'Cần xử lý',
    auth: 'Cần đăng nhập lại',
    readonly: 'Chỉ đọc · có thể xem và xuất',
    invalid: 'Dữ liệu chờ gửi không hợp lệ',
    error: 'Cần xử lý · thử lại hoặc xuất bản sao',
  };
  async run(action: string): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.activeAction.set(action);
    this.auth.feedback.set('');
    this.auth.error.set('');
    this.error.set('');
    this.message.set('');
    try {
      if (action === 'google-reauth') {
        this.state.rememberAccountIntent();
        await this.auth.reauthenticateGoogle();
      }
      if (action === 'google') {
        this.state.rememberAccountIntent();
        await this.auth.google();
      }
      if (action === 'confirm') {
        await this.auth.confirmEmailLink();
        this.auth.announce(
          this.auth.recovery()
            ? 'Đã xác nhận email. Hãy đặt mật khẩu mới.'
            : 'Xác minh email thành công. Bạn đã đăng nhập.',
        );
      }
      if (action === 'login') {
        await this.auth.signIn(this.email, this.password);
        this.dismissSettings.emit();
        this.auth.announce('Đăng nhập thành công.');
      }
      if (action === 'signup') {
        await this.auth.signUp(this.email, this.password);
        if (this.auth.user()) this.auth.announce('Tạo tài khoản thành công. Bạn đã đăng nhập.');
        else {
          this.sent.set('signup');
          this.startCooldown();
          this.message.set('Kiểm tra email để xác minh tài khoản.');
        }
      }
      if (action === 'reset') {
        await this.auth.reset(this.email);
        this.sent.set('reset');
        this.message.set('Nếu địa chỉ hợp lệ, email khôi phục sẽ được gửi.');
      }
      if (action === 'resend') {
        await this.auth.resend(this.email);
        this.startCooldown();
        this.message.set('Kiểm tra hộp thư xác minh.');
      }
      if (action === 'password') {
        await this.auth.password(this.newPassword);
        this.newPassword = '';
        this.auth.announce('Đã đổi mật khẩu thành công.');
      }
      if (action === 'sync') await this.data.sync();
      if (action === 'local' || action === 'server') {
        const scope = this.data.scope();
        if (!window.confirm('Áp dụng lựa chọn cho toàn bộ thay đổi chờ gửi?')) return;
        if (!(await this.state.export()) || scope !== this.data.scope())
          throw new Error('Chưa xuất được bản sao. Giữ nguyên dữ liệu để thử lại.');
        await this.data.resolve(action);
      }
      if (action === 'logout') {
        if (
          this.data.pendingCount() &&
          !window.confirm(
            'Giữ thay đổi chưa gửi trên thiết bị để gửi khi đăng nhập lại? Bạn có thể hủy và xuất bản sao trước.',
          )
        )
          return;
        this.data.engine?.stop();
        const { error } = await this.auth.client!.auth.signOut({ scope: 'local' });
        if (error) throw new Error('Chưa đăng xuất được. Thử lại.');
        this.auth.announce('Đã đăng xuất.');
        this.dismissSettings.emit();
      }
      if (action === 'delete') {
        if (
          !this.confirmDelete ||
          (this.auth.googleOnly() ? !this.auth.googleReauthenticated() : !this.deletePassword) ||
          !window.confirm('Xóa vĩnh viễn tài khoản và toàn bộ dữ liệu trên máy chủ?')
        )
          return;
        const id = this.auth.user()!.id;
        const accountDb = this.data.db;
        if (!this.auth.googleOnly())
          await this.auth.signIn(this.auth.user()!.email!, this.deletePassword);
        const { error } = await this.auth.client!.rpc('delete_my_account');
        if (error) throw new Error('Chưa xóa được tài khoản. Đăng nhập lại và thử lại.');
        this.data.engine?.stop();
        await this.auth.client!.auth.signOut({ scope: 'local' });
        await accountDb.delete();
        localStorage.removeItem('sidekick-draft-' + id);
        localStorage.removeItem('sidekick-quick-' + id);
        localStorage.removeItem('sidekick-finance-v1-' + id);
        localStorage.removeItem('sidekick-capture-rules-' + id);
      }
      this.password = '';
      this.deletePassword = '';
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Không thực hiện được. Thử lại sau.');
    } finally {
      this.busy.set(false);
    }
  }
}
