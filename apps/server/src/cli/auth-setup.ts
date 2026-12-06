import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MAX_PASSWORD_LENGTH } from '@ldg/shared';
import { hashPassword } from '../modules/auth/password.js';
import { readEnvValue, upsertEnv } from './env-file.js';

/*
 * Sets up the owner credential:  npm run auth:setup [-- --print]
 *
 * Asks for the password twice in the terminal (nothing is echoed), then
 * - by default writes OWNER_PASSWORD_HASH (and SESSION_SECRET, if missing) to
 *   apps/server/.env for local use;
 * - with --print, prints both lines (with a fresh secret) to copy into the
 *   Vercel project's environment variables, and writes nothing.
 *
 * The password itself is never written, printed or logged; only its scrypt
 * hash is. Never put the password in code, a .env file or a chat.
 */

const MIN_PASSWORD_LENGTH = 12;
const envFile = resolve(import.meta.dirname, '../../.env');

function promptHidden(question: string): Promise<string> {
  const { stdin, stdout } = process;
  if (!stdin.isTTY) {
    return Promise.reject(new Error('Run this in an interactive terminal: the password is read without echo and never from a pipe or argument.'));
  }
  return new Promise((resolvePrompt, reject) => {
    let value = '';
    const cleanup = () => {
      stdin.off('data', onData);
      stdin.setRawMode(false);
      stdin.pause();
    };
    const onData = (chunk: string) => {
      for (const char of chunk) {
        if (char === '\r' || char === '\n') {
          cleanup();
          stdout.write('\n');
          resolvePrompt(value);
          return;
        }
        if (char === '\u0003') {
          cleanup();
          stdout.write('\n');
          reject(new Error('Cancelled.'));
          return;
        }
        if (char === '\u007f' || char === '\b') {
          value = Array.from(value).slice(0, -1).join('');
        } else if (char >= ' ') {
          value += char;
        }
      }
    };
    stdout.write(question);
    stdin.setEncoding('utf8');
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on('data', onData);
  });
}

async function main(): Promise<void> {
  const print = process.argv.includes('--print');

  console.log('Linguas de Gato: owner sign-in setup');
  console.log(`Choose a long passphrase (at least ${MIN_PASSWORD_LENGTH} characters; four or more random words is a good choice).`);
  const password = await promptHidden('Password: ');
  if (Array.from(password).length < MIN_PASSWORD_LENGTH) throw new Error(`The password must have at least ${MIN_PASSWORD_LENGTH} characters.`);
  if (password.length > MAX_PASSWORD_LENGTH) throw new Error(`The password must have at most ${MAX_PASSWORD_LENGTH} characters.`);
  if (password.trim() !== password) throw new Error('The password must not start or end with a space.');
  const confirmation = await promptHidden('Repeat the password: ');
  if (confirmation !== password) throw new Error('The passwords do not match. Nothing was changed.');

  console.log('Hashing (scrypt, about half a second)…');
  const hash = await hashPassword(password);
  const newSecret = randomBytes(32).toString('base64url');

  if (print) {
    console.log('\nAdd these to the Vercel project (Settings → Environment Variables), for Production and Preview.');
    console.log('Mark them Sensitive. They are not the password, but keep them private.\n');
    console.log(`OWNER_PASSWORD_HASH=${hash}`);
    console.log(`SESSION_SECRET=${newSecret}`);
    console.log('\nNothing was written to disk. Redeploy after changing them; existing sessions will end.');
    return;
  }

  const current = existsSync(envFile) ? readFileSync(envFile, 'utf8') : '';
  const keepSecret = readEnvValue(current, 'SESSION_SECRET');
  const values: Record<string, string> = { OWNER_PASSWORD_HASH: hash };
  if (!keepSecret || keepSecret.length < 32) values.SESSION_SECRET = newSecret;
  writeFileSync(envFile, upsertEnv(current, values), { mode: 0o600 });
  console.log(`\nSaved OWNER_PASSWORD_HASH${values.SESSION_SECRET ? ' and SESSION_SECRET' : ''} to apps/server/.env (git-ignored).`);
  console.log('Restart the server. Sessions signed with the previous password have ended.');
  console.log('For Vercel, run "npm run auth:setup -- --print" and copy the lines it prints into the project settings.');
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Setup failed.');
  process.exitCode = 1;
});
