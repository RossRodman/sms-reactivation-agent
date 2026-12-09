import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { EnvError, bootstrapEnvSchema, parseEnv } from '@desk/core';
import { createAuthAdmin, createDb, findUserIdByEmail, grantOperator } from '@desk/adapters';

const email = z.email().safeParse(process.argv[2]?.trim().toLowerCase());
if (!email.success) {
  console.error('Usage: yarn create:operator <email>');
  process.exit(1);
}

let env: ReturnType<typeof parseEnv<typeof bootstrapEnvSchema>>;
try {
  env = parseEnv(bootstrapEnvSchema, process.env);
} catch (error) {
  if (!(error instanceof EnvError)) throw error;
  console.error(`[operator] ${error.message}`);
  process.exit(1);
}

const db = createDb(env.DATABASE_URL, { maxConnections: 1 });
try {
  const existing = await findUserIdByEmail(db, email.data);
  if (existing !== null) {
    await grantOperator(db, existing);
    console.log(`[operator] ${email.data} already has an account; operator role granted.`);
  } else {
    const admin = createAuthAdmin(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY);
    const password = randomBytes(18).toString('base64url');
    const userId = await admin.createUser(email.data, password);
    try {
      await grantOperator(db, userId);
    } catch (error) {
      await admin.deleteUser(userId);
      throw error;
    }
    console.log(`[operator] Created ${email.data} with temporary password: ${password}`);
    console.log('[operator] Sign in and change it under Account.');
  }
} finally {
  await db.destroy();
}
