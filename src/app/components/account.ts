import { Component, inject, signal, effect, viewChild, ElementRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { JsonPipe } from '@angular/common';
import { DataService } from '../services/data.service';
import { Workspace } from '../workspace';
@Component({
  selector: 'app-account',
  imports: [FormsModule, JsonPipe],
  template: `
    @if (auth.error()) {
      <p role="alert">{{ auth.error() }}</p>
    }
    @if (auth.ready() && auth.config()?.enabled) {
      <button
        type="button"
        aria-label="Menu"
        [attr.aria-expanded]="menu()"
        (click)="menu.set(!menu())"
      >
        ☰
      </button>
      @if (menu()) {
        <nav aria-label="Menu tài khoản">
          @if (!auth.user()) {
            <button (click)="show('login')">Đăng nhập</button>
            @if (auth.config()?.registration === 'public') {
              <button (click)="show('signup')">Đăng ký</button>
            }
          } @else {
            <button (click)="openDetails()">Tài khoản</button>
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
            <button type="button" (click)="close()" aria-label="Đóng tài khoản">Đóng</button>
            <h2>
              {{ state.accountMode() === 'signup' ? 'Đăng ký SideKick' : 'Đăng nhập SideKick' }}
            </h2>
            @if (auth.confirmation()) {
              <button (click)="run('confirm')" [disabled]="busy()">Xác nhận liên kết email</button>
            }
            @if (auth.googleAvailable()) {
              <button (click)="run('google')" [disabled]="busy()">Tiếp tục với Google</button>
            }
            <form
              (ngSubmit)="run(state.accountMode() === 'signup' ? 'signup' : 'login')"
              aria-label="Đăng nhập bằng email"
            >
              <label
                >Email
                <input
                  name="email"
                  type="email"
                  autocomplete="username"
                  [(ngModel)]="email"
                  required
              /></label>
              <label
                >Mật khẩu
                <input
                  name="password"
                  type="password"
                  autocomplete="current-password"
                  [(ngModel)]="password"
                  minlength="8"
                  required
              /></label>
              <button [disabled]="busy()">
                {{ state.accountMode() === 'signup' ? 'Tạo tài khoản' : 'Đăng nhập' }}
              </button>
            </form>
            @if (auth.config()?.registration === 'public') {
              <button
                (click)="
                  state.accountMode.set(state.accountMode() === 'signup' ? 'login' : 'signup')
                "
                [disabled]="busy()"
              >
                {{ state.accountMode() === 'signup' ? 'Đăng nhập bằng email' : 'Đăng ký' }}
              </button>
              <button (click)="run('resend')" [disabled]="busy()">Gửi lại email xác minh</button>
            }
            <button (click)="run('reset')" [disabled]="busy()">Quên mật khẩu</button>
            <p>
              Dữ liệu tài khoản chỉ mở sau khi đăng nhập. Dữ liệu cục bộ cũ vẫn nằm trên thiết bị.
            </p>
            @if (message()) {
              <p role="status">{{ message() }}</p>
            }
            @if (error()) {
              <p role="alert">{{ error() }}</p>
            }
          </dialog>
        } @else {
          <details #details>
            <summary>Tài khoản {{ auth.user()?.email }}</summary>
            <p>Trạng thái: {{ labels[data.status()] }} · {{ data.pendingCount() }} lệnh chờ</p>
            <button (click)="run('sync')" [disabled]="busy()">Thử đồng bộ lại</button>
            <button (click)="run('logout')" [disabled]="busy()">Đăng xuất</button>
            <button (click)="state.export()">Xuất dữ liệu của tôi</button>
            <button (click)="state.resumeDraft()" [disabled]="!state.draft.pending()">
              Mở bản nháp đã giữ
            </button>
            <p>
              Dữ liệu đã đồng bộ nằm trên máy chủ; bản nháp và thay đổi chờ gửi còn trên trình duyệt
              này. Khi đăng xuất, dữ liệu trên máy được giữ cho lần đăng nhập lại.
            </p>
            <p>
              Bản sao tải xuống và bản sao lưu máy chủ có vòng đời riêng. Xem chính sách lưu giữ của
              môi trường trước khi xóa.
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
          <p aria-live="polite" aria-label="Trạng thái đồng bộ">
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
          @if (data.status() === 'conflict') {
            <section aria-label="Xử lý xung đột">
              <h2>Cần xử lý thay đổi từ thiết bị khác</h2>
              <p>
                Hai lựa chọn dưới đây áp dụng cho toàn bộ nhóm thay đổi đang chờ, kể cả bản sửa dựa
                trên dữ liệu đã bị xóa. Xuất bản sao trước khi chọn.
              </p>
              <details>
                <summary>Bản trên máy chủ</summary>
                <pre>{{ data.engine?.server | json }}</pre>
              </details>
              <details>
                <summary>Bản sửa trên thiết bị này</summary>
                <pre>{{ data.data() | json }}</pre>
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
  readonly data = inject(DataService);
  readonly menu = signal(false);
  readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  readonly details = viewChild<ElementRef<HTMLDetailsElement>>('details');
  constructor() {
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
    this.state.showAccount(mode);
  }
  close(): void {
    this.dialog()?.nativeElement.close();
    this.password = '';
    this.error.set('');
    this.message.set('');
    this.state.closeAccount();
  }
  openDetails(): void {
    this.menu.set(false);
    const el = this.details()?.nativeElement;
    if (el) {
      el.open = true;
      el.scrollIntoView({ block: 'nearest' });
    }
  }

  readonly auth = this.data.auth;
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
    error: 'Cần xử lý · thử lại hoặc xuất bản sao',
  };
  async run(action: string): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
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
      if (action === 'confirm') await this.auth.confirmEmailLink();
      if (action === 'login') await this.auth.signIn(this.email, this.password);
      if (action === 'signup') {
        await this.auth.signUp(this.email, this.password);
        this.message.set('Kiểm tra email để xác minh tài khoản.');
      }
      if (action === 'reset') {
        await this.auth.reset(this.email);
        this.message.set('Nếu địa chỉ hợp lệ, email khôi phục sẽ được gửi.');
      }
      if (action === 'resend') {
        await this.auth.resend(this.email);
        this.message.set('Kiểm tra hộp thư xác minh.');
      }
      if (action === 'password') {
        await this.auth.password(this.newPassword);
        this.newPassword = '';
        this.message.set('Đã đổi mật khẩu.');
      }
      if (action === 'sync') await this.data.sync();
      if (action === 'local' || action === 'server') {
        if (!window.confirm('Áp dụng lựa chọn cho toàn bộ thay đổi chờ gửi?')) return;
        await this.state.export();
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
