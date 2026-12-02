import { cleanEnv, makeValidator, num, port, str, url } from 'envalid';

const longSecret = makeValidator((value: string) => {
  if (value.length < 32) throw new Error('must have at least 32 characters');
  return value;
});

const secretEncryptionKey = makeValidator((value: string) => {
  if (!/^[0-9a-f]{64}$/i.test(value)) {
    throw new Error('must have 64 hexadecimal characters (32 bytes)');
  }
  return Buffer.from(value, 'hex');
});

export const env = cleanEnv(process.env, {
  NODE_ENV: str({
    choices: ['development', 'test', 'production'],
    default: 'development',
  }),
  PORT: port({ default: 3000 }),
  LOG_LEVEL: str({
    choices: ['fatal', 'error', 'warn', 'log', 'debug', 'verbose'],
    default: 'log',
  }),
  DATABASE_URL: url(),
  REDIS_URL: url(),
  ADMIN_TOKEN: longSecret(),
  JWT_SECRET: longSecret(),
  SECRET_ENCRYPTION_KEY: secretEncryptionKey(),
  TOOL_WEBHOOK_TIMEOUT_MS: num({ default: 10000 }),
  EVENT_WEBHOOK_TIMEOUT_MS: num({ default: 10000 }),
  OPENROUTER_BASE_URL: url({ default: 'https://openrouter.ai/api/v1' }),
  S3_ENDPOINT: url(),
  S3_REGION: str({ default: 'us-east-1' }),
  S3_BUCKET: str({ default: 'attachments' }),
  S3_ACCESS_KEY_ID: str(),
  S3_SECRET_ACCESS_KEY: str(),
});
