#!/usr/bin/env node

/**
 * CLI Tool for Worker Auth API
 *
 * Commands:
 * - migrate:*    Database migration operations
 * - seed         Load test data
 * - user:create  Create a user
 * - sendopt      Send OTP emails via Resend
 */

import { Command } from 'commander';
import { migrateUp, migrateDown, migrateTo, migrateList } from './commands/migrate';
import { seed, seedReset } from './commands/seed';
import { userCreate } from './commands/user-create';
import { sendOpt, sendOptBatch, processEmailQueue } from './commands/sendopt';

const program = new Command();

program
  .name('cli')
  .description('CLI tool for Worker Auth API development and maintenance')
  .version('1.0.0');

// Migrate commands
program
  .command('migrate:list')
  .description('List all migration files')
  .action(() => {
    migrateList().catch(console.error);
  });

program
  .command('migrate:up')
  .description('Run all pending migrations')
  .option('--dry-run', 'Show what would be done without executing')
  .action(async (options) => {
    await migrateUp(options).catch(console.error);
  });

program
  .command('migrate:down')
  .description('Rollback the last migration')
  .action(() => {
    migrateDown().catch(console.error);
  });

program
  .command('migrate:to <version>')
  .description('Migrate to a specific version')
  .action((version) => {
    migrateTo(version).catch(console.error);
  });

// Seed commands
program
  .command('seed')
  .description('Load seed data into the database')
  .option('--count <n>', 'Number of fake records to generate', '20')
  .action(async (options) => {
    await seed(parseInt(options.count, 10)).catch(console.error);
  });

program
  .command('seed:reset')
  .description('Clear database and reload seed data')
  .action(async () => {
    await seedReset().catch(console.error);
  });

// User management
program
  .command('user:create')
  .description('Create a new user')
  .option('--email <email>', 'User email address')
  .option('--password <password>', 'User password')
  .option('--name <name>', 'User display name')
  .option('--interactive', 'Prompt for values interactively')
  .action(async (options) => {
    await userCreate(options).catch(console.error);
  });

// Email / OTP commands
program
  .command('sendopt')
  .description('Send OTP email (email_verify or password_reset)')
  .requiredOption('--to <email>', 'Recipient email address')
  .option('--type <type>', 'OTP type: email_verify or password_reset', 'email_verify')
  .action(async (options) => {
    await sendOpt(options).catch(console.error);
  });

program
  .command('sendopt:batch')
  .description('Batch send OTP emails from CSV file')
  .requiredOption('--file <path>', 'CSV file path with headers: email,type')
  .action(async (options) => {
    await sendOptBatch(options).catch(console.error);
  });

program
  .command('sendopt:process')
  .description('Process pending email queue (if queuing system implemented)')
  .action(async () => {
    await processEmailQueue().catch(console.error);
  });

// Parse arguments
program.parse();
