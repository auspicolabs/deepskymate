import { getServiceSupabase } from "./supabase-admin";

export async function writeAdminAudit(input: {
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  meta?: Record<string, unknown>;
}): Promise<void> {
  const supabase = getServiceSupabase();
  if (!supabase) return;
  await supabase.from("admin_audit_log").insert({
    action: input.action,
    entity_type: input.entityType ?? null,
    entity_id: input.entityId ?? null,
    meta: input.meta ?? {},
  });
}
