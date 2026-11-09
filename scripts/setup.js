import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

if (existsSync('.env')) {
  console.log('.env already exists. It has not been changed.');
} else {
  let env = readFileSync('.env.example', 'utf8');
  env = env.replace('replace-with-a-long-random-password', randomBytes(24).toString('hex'));
  env = env.replace('replace-with-another-long-random-password', randomBytes(24).toString('hex'));
  env = env.replace('replace-with-at-least-32-random-characters', randomBytes(32).toString('hex'));
  writeFileSync('.env', env, { mode: 0o600 });
  console.log('Created .env with separate database passwords and a session secret.');
}
