import 'server-only';
import { parseEnv, webEnvSchema, type WebEnv } from '@desk/core';

let cached: WebEnv | undefined;

export function serverEnv(): WebEnv {
  cached ??= parseEnv(webEnvSchema, process.env);
  return cached;
}
