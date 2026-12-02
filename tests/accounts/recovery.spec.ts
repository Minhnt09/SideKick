import { test, expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
const local = JSON.parse(execFileSync('npx', ['supabase','status','-o','json'], {encoding:'utf8',stdio:['ignore','pipe','pipe']}));
if(new URL(local.API_URL).hostname !== '127.0.0.1') throw Error('Local only');
const config = {enabled:true,supabaseUrl:local.API_URL,publishableKey:local.PUBLISHABLE_KEY,registration:'public',environment:'local',readOnly:false,emailConfirmationRequired:false};
for (const existing of ['same', 'different', 'guest'] as const) {
 test(`recovery link survives reload and verifies before changing password: ${existing}`, async ({page,context}) => {
  const admin=createClient(local.API_URL,local.SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
  const ids: string[] = [];
  const password='Recovery-Fixture-934!';
  const client=()=>createClient(local.API_URL,local.PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
  async function user() {
   const email='recovery-'+randomUUID()+'@example.test';
   const result=await admin.auth.admin.createUser({email,password,email_confirm:true});
   if(result.error) throw result.error;
   ids.push(result.data.user.id);
   return email;
  }
  try {
   const email=await user();
   await context.route('**/account-config.json',r=>r.fulfill({json:config}));
   await page.goto('/');
   if(existing !== 'guest') {
    const login=await client().auth.signInWithPassword({email:existing==='same'?email:await user(),password});
    if(login.error) throw login.error;
    await page.evaluate(({key,session})=>localStorage.setItem(key,JSON.stringify(session)), {key:'sidekick-auth-'+new URL(local.API_URL).host,session:login.data.session});
   }
   const link=await admin.auth.admin.generateLink({type:'recovery',email});
   if(link.error) throw link.error;
   await page.goto('/?type=recovery&token_hash='+link.data.properties.hashed_token);
   await expect(page.getByRole('button',{name:'Xác nhận liên kết email',exact:true})).toBeVisible();
   await expect(page.getByLabel('Mật khẩu mới',{exact:true})).toHaveCount(0);
   await page.reload();
   await page.getByRole('button',{name:'Xác nhận liên kết email',exact:true}).click();
   await expect(page.getByLabel('Mật khẩu mới',{exact:true})).toBeVisible();
   await expect(page).toHaveURL('http://127.0.0.1:43179/');
   await page.getByLabel('Mật khẩu mới',{exact:true}).fill('Recovery-Changed-395!');
   await page.getByRole('button',{name:'Đặt mật khẩu mới',exact:true}).click();
   await expect(page.getByLabel('Mật khẩu mới',{exact:true})).toHaveCount(0);
   const login=await client().auth.signInWithPassword({email,password:'Recovery-Changed-395!'});
   expect(login.error).toBeNull();
   expect(login.data.user?.email).toBe(email);
  } finally { for(const id of ids) await admin.auth.admin.deleteUser(id); }
 });
}
test('expired recovery link cannot open password form', async ({page,context}) => {
 await context.route('**/account-config.json',r=>r.fulfill({json:config}));
 await page.goto('/?type=recovery&token_hash=expired-fixture');
 await page.getByRole('button',{name:'Xác nhận liên kết email',exact:true}).click();
 await expect(page.getByRole('alert')).toContainText('hết hạn');
 await expect(page.getByLabel('Mật khẩu mới',{exact:true})).toHaveCount(0);
});
