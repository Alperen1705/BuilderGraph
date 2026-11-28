import "server-only";

import { createClient as createSupabaseJsClient } from "@supabase/supabase-js";
import { getSupabaseConfig } from "./config";

/**
 * Server-only Supabase Service-Role client.
 * NEVER import this module in client components (`server-only` enforces build-time failure).
 * Used exclusively for server-verified GitHub sync and contributor verification.
 */
export function createAdminClient() {
  const config = getSupabaseConfig();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!config || !serviceKey) return null;
  return createSupabaseJsClient(config.url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
