/**
 * Seed Commands
 */

export async function seed(count: number = 20): Promise<void> {
  console.log(`seed: 正在生成 ${count} 条测试数据...`);
  console.log('注意: 需要实现数据库连接逻辑');
  console.log('建议使用: npm run db:seed 执行 tests/helpers/seed.ts');
}

export async function seedReset(): Promise<void> {
  console.log('seed:reset: 清空数据库并重新生成...');
  console.log('注意: 需要实现数据库连接和事务逻辑');
}
