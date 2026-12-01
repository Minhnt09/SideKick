import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { AuthService, type AccountConfig } from './auth.service';
import type { SupabaseClient } from '@supabase/supabase-js';
describe('Google authentication policy', () => {
  let auth: AuthService;
  const base: AccountConfig = {
    enabled: false,
    supabaseUrl: '',
    publishableKey: '',
    environment: 'local',
    registration: 'private',
    readOnly: false,
  };
  beforeEach(async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => base }));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    auth = TestBed.inject(AuthService);
    await vi.waitFor(() => expect(auth.ready()).toBe(true));
    sessionStorage.clear();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    sessionStorage.clear();
  });
  it('requires explicit provider configuration, plus private outsider verification for closed signup', () => {
    auth.config.set({ ...base, googleEnabled: true });
    expect(auth.googleAvailable()).toBe(false);
    auth.config.set({ ...base, registration: 'invite', googleEnabled: true });
    expect(auth.googleAvailable()).toBe(false);
    auth.config.set({ ...base, googleEnabled: true, googlePrivateVerified: true });
    expect(auth.googleAvailable()).toBe(true);
    auth.config.set({ ...base, registration: 'public', googleEnabled: true });
    expect(auth.googleAvailable()).toBe(true);
    auth.config.set({ ...base, registration: 'public' });
    expect(auth.googleAvailable()).toBe(false);
  });
  it('uses Supabase Google PKCE client and uses the allowlisted root without user content', async () => {
    const signInWithOAuth = vi.fn().mockResolvedValue({ error: null });
    auth.client = { auth: { signInWithOAuth } } as unknown as SupabaseClient;
    auth.config.set({ ...base, googleEnabled: true, googlePrivateVerified: true });
    await auth.google();
    expect(signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: {
        redirectTo: location.origin + '/',
        queryParams: { prompt: 'select_account' },
      },
    });
    auth.config.set(base);
    await expect(auth.google()).rejects.toThrow('chưa được cấu hình');
    expect(signInWithOAuth).toHaveBeenCalledTimes(1);
  });
  it('keeps success feedback through view changes and replaces its expiry safely', () => {
    vi.useFakeTimers();
    auth.announce('Đăng nhập thành công.');
    vi.advanceTimersByTime(9000);
    expect(auth.feedback()).toBe('Đăng nhập thành công.');
    auth.announce('Đã đăng xuất.');
    vi.advanceTimersByTime(2000);
    expect(auth.feedback()).toBe('Đã đăng xuất.');
    vi.advanceTimersByTime(8001);
    expect(auth.feedback()).toBe('');
  });
  it('explains signup throttling instead of reporting generic signup failure', async () => {
    auth.config.set({ ...base, registration: 'public' });
    auth.client = {
      auth: { signUp: vi.fn().mockResolvedValue({ error: { status: 429 } }) },
    } as unknown as SupabaseClient;
    await expect(auth.signUp('fixture@example.test', 'Fixture-only-123!')).rejects.toThrow(
      'một phút',
    );
  });
  it.each([
    ['weak_password', 422, 'Mật khẩu chưa đủ mạnh'],
    ['user_already_exists', 422, 'Email đã có tài khoản'],
    ['over_email_send_rate_limit', 429, 'giới hạn gửi email'],
    ['unexpected_failure', 500, 'Dịch vụ đăng ký hoặc gửi email'],
    ['', 0, 'Kiểm tra mạng'],
  ])(
    'explains signup failure %s without pretending it succeeded',
    async (code, status, message) => {
      auth.config.set({ ...base, registration: 'public' });
      auth.client = {
        auth: { signUp: vi.fn().mockResolvedValue({ error: { code, status } }) },
      } as unknown as SupabaseClient;
      await expect(auth.signUp('fixture@example.test', 'Fixture-only-123!')).rejects.toThrow(
        message,
      );
      expect(auth.user()).toBeNull();
      expect(auth.feedback()).toBe('');
    },
  );
  it('publishes the signup session without waiting for email', async () => {
    auth.config.set({ ...base, registration: 'public', emailConfirmationRequired: false });
    const user = { id: 'instant-user', email: 'instant@example.test' };
    auth.client = {
      auth: { signUp: vi.fn().mockResolvedValue({ data: { session: { user } }, error: null }) },
    } as unknown as SupabaseClient;
    await auth.signUp('instant@example.test', 'Fixture-only-123!');
    expect(auth.user()?.id).toBe('instant-user');
  });
  it('does not claim instant signup success without a session', async () => {
    auth.config.set({ ...base, registration: 'public', emailConfirmationRequired: false });
    auth.client = {
      auth: { signUp: vi.fn().mockResolvedValue({ data: { session: null }, error: null }) },
    } as unknown as SupabaseClient;
    await expect(auth.signUp('instant@example.test', 'Fixture-only-123!')).rejects.toThrow(
      'Chọn Đăng nhập',
    );
    expect(auth.user()).toBeNull();
  });
});
