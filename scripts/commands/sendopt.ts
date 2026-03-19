/**
 * Email / OTP Commands (Resend integration)
 */

import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendOpt(options: { to: string; type: 'email_verify' | 'password_reset' }): Promise<void> {
  const { to, type } = options;

  if (!process.env.RESEND_API_KEY) {
    console.error('错误: RESEND_API_KEY 环境变量未设置');
    console.error('请使用: wrangler secret put RESEND_API_KEY 或设置 .dev.vars');
    process.exit(1);
  }

  // 生成 6 位 OTP（实际应存储在 OTP 表）
  const otp = Math.floor(100000 + Math.random() * 900000).toString();

  try {
    const result = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || 'noreply@localhost',
      to,
      subject: type === 'password_reset' ? '密码重置 OTP' : '邮箱验证 OTP',
      html: `
        <h1>验证码</h1>
        <p>您的验证码是: <strong>${otp}</strong></p>
        <p>类型: ${type === 'password_reset' ? '密码重置' : '邮箱验证'}</p>
        <p>10 分钟内有效</p>
      `,
      text: `验证码: ${otp}\n类型: ${type}\n10分钟内有效`,
    });

    console.log(`✅ 邮件已发送至 ${to}`);
    console.log(`   Message ID: ${result.data?.id || 'N/A'}`);
    console.log(`   OTP (开发环境): ${otp}`);
  } catch (error: any) {
    console.error('邮件发送失败:', error.message);
    if (error.response) {
      console.error('Resend response:', error.response.data);
    }
    process.exit(1);
  }
}

export async function sendOptBatch(options: { file: string }): Promise<void> {
  console.log('sendopt:batch 暂未实现 - 需要解析 CSV 并循环调用 sendOpt');
}

export async function processEmailQueue(): Promise<void> {
  console.log('sendopt:process 暂未实现 - 需要邮件队列存储结构');
}
