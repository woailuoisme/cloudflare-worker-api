/**
 * User Management Commands
 */

import { Command } from 'commander';
import inquirer from 'inquirer';

interface CreateOptions {
  email?: string;
  password?: string;
  name?: string;
  interactive?: boolean;
}

export async function userCreate(options: CreateOptions): Promise<void> {
  const email = options.email || (options.interactive ? (await prompt()).email : undefined);
  const password = options.password || (options.interactive ? (await prompt()).password : undefined);
  const name = options.name || (options.interactive ? (await prompt()).name : undefined);

  if (!email || !password) {
    console.error('错误: 必须提供 email 和 password，或使用 --interactive');
    process.exit(1);
  }

  console.log('user:create 暂时只显示输入值，实现需要连接 D1:');
  console.log(`  Email: ${email}`);
  console.log(`  Name: ${name || '(未提供)'}`);
  console.log('需要调用 auth.service.signup 并存储到数据库');
}

async function prompt() {
  const answers = await inquirer.prompt([
    { type: 'input', name: 'email', message: 'Email address:' },
    { type: 'password', name: 'password', message: 'Password:' },
    { type: 'input', name: 'name', message: 'Display name (optional):' },
  ]);
  return answers;
}
