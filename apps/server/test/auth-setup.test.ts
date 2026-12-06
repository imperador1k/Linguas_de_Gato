import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readEnvValue, upsertEnv } from '../src/cli/env-file.js';

describe('auth:setup .env handling', () => {
  it('replaces existing keys and keeps every other line and the line endings', () => {
    const before = 'GROQ_API_KEY=gsk_x\r\nOWNER_PASSWORD_HASH=old\r\nPORT=3001\r\n';
    expect(upsertEnv(before, { OWNER_PASSWORD_HASH: 'new' })).toBe('GROQ_API_KEY=gsk_x\r\nOWNER_PASSWORD_HASH=new\r\nPORT=3001\r\n');
  });

  it('appends missing keys, also to an empty or unterminated file', () => {
    expect(upsertEnv('', { A: '1', B: '2' })).toBe('A=1\nB=2\n');
    expect(upsertEnv('X=0', { A: '1' })).toBe('X=0\nA=1\n');
    expect(upsertEnv('X=0\n', { A: '1' })).toBe('X=0\nA=1\n');
  });

  it('does not confuse keys that share a prefix', () => {
    expect(upsertEnv('SESSION_SECRET_OLD=a\n', { SESSION_SECRET: 'b' })).toBe('SESSION_SECRET_OLD=a\nSESSION_SECRET=b\n');
    expect(readEnvValue('SESSION_SECRET_OLD=a\nSESSION_SECRET=\n', 'SESSION_SECRET')).toBeNull();
    expect(readEnvValue('SESSION_SECRET= abc \n', 'SESSION_SECRET')).toBe('abc');
  });
});

describe('auth:setup command', () => {
  it('refuses to read the password from a pipe, and writes nothing', () => {
    const serverRoot = resolve(import.meta.dirname, '..');
    const result = spawnSync(process.execPath, ['--import', 'tsx', 'src/cli/auth-setup.ts'], {
      cwd: serverRoot,
      input: 'a password typed into a pipe\n',
      encoding: 'utf8',
      timeout: 30_000,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('interactive terminal');
    expect(result.stdout + result.stderr).not.toContain('a password typed into a pipe');
  });
});
