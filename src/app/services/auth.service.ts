import { Injectable, signal, computed, inject, DestroyRef } from '@angular/core';
import { Router } from '@angular/router';
import type { SupabaseClient, User, AuthChangeEvent } from '@supabase/supabase-js';
export type AccountConfig = {
  enabled: boolean;
  deviceWorkspace?: boolean;
  reviewAuto?: boolean;
  supabaseUrl: string;
  publishableKey: string;
  registration: 'private' | 'invite' | 'public';
  environment: 'local' | 'staging' | 'production';
  readOnly: boolean;
  googleEnabled?: boolean;
  googlePrivateVerified?: boolean;
  emailConfirmationRequired?: boolean;
  apiProxy?: boolean;
};
type ConfigStart = { controller: AbortController; response: Promise<Response | null> };

async function readConfig(start?: ConfigStart): Promise<AccountConfig> {
  const controller = start?.controller ?? new AbortController();
  // Keep the deadline through body consumption, including a stalled JSON stream.
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await (start?.response ??
      fetch('/account-config.json', { cache: 'no-store', signal: controller.signal }));
    if (!response?.ok) throw new Error('config');
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly router = inject(Router);
  private async cleanCallback(): Promise<void> {
    await this.router.navigateByUrl(location.pathname, { replaceUrl: true });
  }
  readonly feedback = signal('');
  private feedbackTimer?: ReturnType<typeof setTimeout>;
  announce(message: string): void {
    clearTimeout(this.feedbackTimer);
    this.feedback.set(message);
    this.feedbackTimer = setTimeout(() => this.feedback.set(''), 10000);
  }
  readonly ready = signal(false);
  readonly user = signal<User | null>(null);
  readonly config = signal<AccountConfig | null>(null);
  readonly recovery = signal(false);
  readonly needsEmailConfirmation = signal(false);
  readonly oauthCancelled = signal(false);
  readonly googleReauthenticated = signal(false);
  readonly googleOnly = computed(
    () =>
      !!this.user()?.identities?.some((i) => i.provider === 'google') &&
      !this.user()?.identities?.some((i) => i.provider === 'email'),
  );
  async reauthenticateGoogle(): Promise<void> {
    const id = this.user()?.id;
    if (!id) throw new Error('Cần đăng nhập lại.');
    sessionStorage.setItem('sidekick-google-reauth', JSON.stringify({ id, at: Date.now() }));
    await this.google();
  }
  readonly confirmation = signal<{ hash: string; type: 'email' | 'recovery' | 'invite' } | null>(
    null,
  );
  readonly error = signal('');
  readonly googleAvailable = computed(
    () =>
      this.config()?.googleEnabled === true &&
      (this.config()?.registration === 'public' || this.config()?.googlePrivateVerified === true),
  );
  async google(): Promise<void> {
    if (!this.googleAvailable()) throw new Error('Google chưa được cấu hình cho môi trường này.');
    const { error } = await this.client!.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: location.origin + '/',
        queryParams: { prompt: 'select_account' },
      },
    });
    if (error) throw new Error('Chưa đăng nhập được với Google. Thử lại bằng email.');
  }
  client?: SupabaseClient;
  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.feedbackTimer));
    void this.initialize();
  }
  private async initialize(): Promise<void> {
    try {
      let config: AccountConfig;
      try {
        const startup = window as Window & { sidekickConfigStart?: ConfigStart };
        const pending = startup.sidekickConfigStart;
        delete startup.sidekickConfigStart;
        config = await readConfig(pending);
      } catch {
        let cached: string | null = null;
        try {
          cached = localStorage.getItem('sidekick-account-config');
        } catch {
          // Private browsing may deny storage even while online.
        }
        if (cached) config = JSON.parse(cached);
        else {
          if (!navigator.onLine) throw new Error('offline');
          // Cold start: one fresh request only. Never guess a data scope.
          config = await readConfig();
        }
      }
      if (
        typeof config.enabled !== 'boolean' ||
        !['private', 'invite', 'public'].includes(config.registration)
      )
        throw new Error('config');
      this.config.set(config);
      if (config.enabled) {
        const url = new URL(config.supabaseUrl);
        if (
          (url.protocol !== 'https:' &&
            !(
              config.environment === 'local' && ['127.0.0.1', 'localhost'].includes(url.hostname)
            )) ||
          !config.publishableKey
        )
          throw new Error('config');
        if (!config.publishableKey.startsWith('sb_publishable_')) throw new Error('config');
        const { createClient } = await import('@supabase/supabase-js');
        this.client = createClient(config.supabaseUrl, config.publishableKey, {
          global: config.apiProxy
            ? {
                fetch: async (input, init) => {
                  const requestUrl = new URL(
                    typeof input === 'string'
                      ? input
                      : input instanceof URL
                        ? input.href
                        : input.url,
                  );
                  if (requestUrl.origin !== url.origin) throw new Error('Unexpected API origin');
                  const target =
                    location.origin + '/api/supabase' + requestUrl.pathname + requestUrl.search;
                  return fetch(
                    input instanceof Request ? new Request(target, input) : target,
                    init,
                  );
                },
              }
            : {},
          auth: { flowType: 'pkce', storageKey: 'sidekick-auth-' + url.host },
        });
        this.client.auth.onAuthStateChange((event: AuthChangeEvent, session) => {
          if (event === 'PASSWORD_RECOVERY') this.recovery.set(true);
          this.googleReauthenticated.set(false);
          if (event === 'SIGNED_OUT') this.recovery.set(false);
          this.user.set(session?.user ?? null);
        });
        const { data, error } = await this.client.auth.getSession();
        if (error) throw error;
        this.user.set(data.session?.user ?? null);
        const reauth = sessionStorage.getItem('sidekick-google-reauth');
        sessionStorage.removeItem('sidekick-google-reauth');
        if (reauth && new URL(location.href).searchParams.has('code')) {
          try {
            const expected = JSON.parse(reauth);
            this.googleReauthenticated.set(
              expected.id === data.session?.user.id && Date.now() - expected.at < 300000,
            );
          } catch {
            /* Reauthentication never accepts invalid metadata. */
          }
        }
        const callback = new URL(location.href);
        const params = callback.searchParams;
        const fragment = new URLSearchParams(callback.hash.slice(1));
        if (params.has('error') || fragment.has('error')) {
          this.error.set('Đăng nhập Google đã hủy hoặc không thành công. Bạn có thể thử lại.');
          this.oauthCancelled.set(true);
          await this.cleanCallback();
        } else if (params.has('code')) await this.cleanCallback();
        const hash = params.get('token_hash'),
          type = params.get('type');
        if (hash && (type === 'email' || type === 'recovery' || type === 'invite')) {
          this.confirmation.set({ hash, type });
        }
      }
      try {
        localStorage.setItem('sidekick-account-config', JSON.stringify(config));
      } catch {
        // Storage is optional for online startup.
      }
      this.ready.set(true);
    } catch {
      this.error.set('Không tải được cấu hình tài khoản. Tải lại khi có mạng.');
      // Fail closed: never expose another data scope on configuration failure.
    }
  }
  async confirmEmailLink(): Promise<void> {
    const confirmation = this.confirmation();
    if (!confirmation) return;
    const { error } = await this.client!.auth.verifyOtp({
      token_hash: confirmation.hash,
      type: confirmation.type,
    });
    if (error) throw new Error('Liên kết đã hết hạn hoặc đã dùng. Hãy yêu cầu email mới.');
    if (confirmation.type === 'recovery' || confirmation.type === 'invite') this.recovery.set(true);
    this.confirmation.set(null);
    await this.cleanCallback();
  }
  async signIn(email: string, password: string): Promise<void> {
    this.needsEmailConfirmation.set(false);
    const result = await this.client!.auth.signInWithPassword({ email: email.trim(), password });
    if (result.error?.code === 'email_not_confirmed') {
      this.needsEmailConfirmation.set(true);
      throw new Error('Tài khoản cũ đang chờ xác minh. Bấm Gửi lại email xác minh để kích hoạt.');
    }
    if (result.error)
      throw new Error('Đăng nhập thất bại. Kiểm tra email và mật khẩu hoặc chọn Quên mật khẩu.');
  }
  async signUp(email: string, password: string): Promise<void> {
    if (this.config()?.registration !== 'public') throw new Error('Đăng ký chưa mở.');
    const { data, error } = await this.client!.auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: location.origin + '/' },
    });
    if (error) {
      const messages: Record<string, string> = {
        weak_password: 'Mật khẩu chưa đủ mạnh. Dùng ít nhất 8 ký tự và tránh mật khẩu dễ đoán.',
        email_address_invalid: 'Địa chỉ email chưa hợp lệ. Hãy kiểm tra lại.',
        email_exists: 'Email đã có tài khoản. Chọn Đăng nhập hoặc Quên mật khẩu.',
        user_already_exists: 'Email đã có tài khoản. Chọn Đăng nhập hoặc Quên mật khẩu.',
        signup_disabled: 'Đăng ký đang tạm đóng. Hãy thử lại sau.',
        over_email_send_rate_limit:
          'Đã đạt giới hạn gửi email. Hãy chờ rồi thử lại; không cần bấm liên tục.',
        over_request_rate_limit: 'Bạn thao tác hơi nhanh. Hãy thử lại sau một phút.',
        request_timeout: 'Kết nối bị gián đoạn. Kiểm tra mạng rồi thử lại.',
      };
      throw new Error(
        messages[error.code ?? ''] ??
          (error.status === 429
            ? 'Bạn thao tác hơi nhanh. Hãy thử lại sau một phút.'
            : error.status === 0
              ? 'Không kết nối được. Kiểm tra mạng rồi thử lại.'
              : error.status && error.status >= 500
                ? 'Kết nối dịch vụ đăng ký đang gặp lỗi (HTTP ' +
                  error.status +
                  '). Hãy thử lại sau.'
                : 'Chưa đăng ký được. Hãy thử lại. Nếu đã có tài khoản, chọn Đăng nhập hoặc Quên mật khẩu.'),
      );
    }
    if (data.session?.user) this.user.set(data.session.user);
    else if (this.config()?.emailConfirmationRequired === false)
      throw new Error('Chưa đăng nhập được sau khi tạo tài khoản. Chọn Đăng nhập để thử lại.');
  }
  async reset(email: string): Promise<void> {
    const { error } = await this.client!.auth.resetPasswordForEmail(email, {
      redirectTo: location.origin + '/',
    });
    if (error?.status === 429) throw new Error('Bạn thao tác hơi nhanh. Hãy thử lại sau một phút.');
    if (error) throw new Error('Chưa gửi được email. Hãy thử lại sau.');
  }
  async resend(email: string): Promise<void> {
    const { error } = await this.client!.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: location.origin + '/' },
    });
    if (error?.status === 429) throw new Error('Bạn thao tác hơi nhanh. Hãy thử lại sau một phút.');
    if (error) throw new Error('Chưa gửi lại được email. Hãy thử lại sau.');
  }
  async password(password: string): Promise<void> {
    const { error } = await this.client!.auth.updateUser({ password });
    if (error) throw new Error('Không đổi được mật khẩu. Mở lại liên kết khôi phục hoặc thử lại.');
    this.recovery.set(false);
  }
}
