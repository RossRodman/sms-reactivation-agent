import { createClient } from '@supabase/supabase-js';

export type AuthAdmin = {
  createUser(email: string, password: string): Promise<string>;
  deleteUser(userId: string): Promise<void>;
};

export class AuthAdminError extends Error {
  override readonly name = 'AuthAdminError';

  constructor(
    message: string,
    readonly code: string | undefined,
  ) {
    super(message);
  }
}

export function createAuthAdmin(supabaseUrl: string, secretKey: string): AuthAdmin {
  const client = createClient(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  return {
    async createUser(email, password) {
      const { data, error } = await client.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      if (error !== null) throw new AuthAdminError(error.message, error.code);
      return data.user.id;
    },
    async deleteUser(userId) {
      const { error } = await client.auth.admin.deleteUser(userId);
      if (error !== null) throw new AuthAdminError(error.message, error.code);
    },
  };
}
