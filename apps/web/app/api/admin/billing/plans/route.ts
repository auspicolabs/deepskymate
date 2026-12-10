import {
  parseBillingInterval,
  slugifyPlanKey,
  type BillingInterval,
} from "@dss/core";
import { requirePermission } from "@/lib/admin-auth";
import { writeAdminAudit } from "@/lib/admin-audit";
import { getServiceSupabase } from "@/lib/supabase-admin";
import type { SupabaseClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SYSTEM_KEYS = new Set(["free", "pro"]);
const EXTRAS_KEY = "plan_catalog_extras";

type PlanRecord = {
  plan_key: string;
  title: string;
  description: string;
  price_inr_paise: number;
  price_usd_cents: number;
  billing_interval: BillingInterval;
  features: Record<string, unknown>;
  active: boolean;
  updated_at: string;
  storage?: "catalog" | "extras";
};

function defaultFeatures(planKey: string, billingInterval: BillingInterval): Record<string, unknown> {
  const base =
    planKey === "free"
      ? {
          lists: true,
          equipment: true,
          locations: true,
          catalogue: true,
          advancedPlanners: false,
          imagingPlans: false,
          adMode: "standard",
        }
      : {
          lists: true,
          equipment: true,
          locations: true,
          catalogue: true,
          advancedPlanners: true,
          imagingPlans: true,
          adMode: "minimal",
        };
  return { ...base, billingInterval };
}

function normalizeKey(raw: string | undefined, title: string): string | null {
  const key = (raw?.trim() || slugifyPlanKey(title)).toLowerCase();
  if (!/^[a-z][a-z0-9_]{0,31}$/.test(key)) return null;
  return key;
}

function isPlanKeyCheckError(message: string): boolean {
  return /plan_key/i.test(message) && /check|violat/i.test(message);
}

function isMissingIntervalError(message: string): boolean {
  return /billing_interval/i.test(message);
}

async function loadExtras(supabase: SupabaseClient): Promise<PlanRecord[]> {
  const { data, error } = await supabase.from("app_content").select("body").eq("key", EXTRAS_KEY).maybeSingle();
  if (error || !data?.body) return [];
  try {
    const parsed = JSON.parse(data.body) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((row): row is PlanRecord => Boolean(row && typeof row === "object" && typeof (row as PlanRecord).plan_key === "string"))
      .map((row) => ({
        ...row,
        billing_interval: parseBillingInterval(row.billing_interval),
        storage: "extras" as const,
      }));
  } catch {
    return [];
  }
}

async function saveExtras(supabase: SupabaseClient, plans: PlanRecord[]): Promise<{ error?: string }> {
  const cleaned = plans.map(({ storage: _storage, ...row }) => row);
  const { error } = await supabase.from("app_content").upsert({
    key: EXTRAS_KEY,
    title: "Plan catalog extras",
    body: JSON.stringify(cleaned),
    enabled: true,
    updated_at: new Date().toISOString(),
  });
  return error ? { error: error.message } : {};
}

async function insertCatalog(
  supabase: SupabaseClient,
  row: Record<string, unknown>,
): Promise<{ data: PlanRecord | null; error: { message: string; code?: string } | null }> {
  let result = await supabase.from("plan_catalog").insert(row).select("*").maybeSingle();
  if (result.error && isMissingIntervalError(result.error.message)) {
    const { billing_interval: _ignored, ...withoutInterval } = row;
    result = await supabase.from("plan_catalog").insert(withoutInterval).select("*").maybeSingle();
  }
  return {
    data: (result.data as PlanRecord | null) ?? null,
    error: result.error ? { message: result.error.message, code: result.error.code } : null,
  };
}

async function updateCatalog(
  supabase: SupabaseClient,
  planKey: string,
  patch: Record<string, unknown>,
): Promise<{ data: PlanRecord | null; error: { message: string } | null }> {
  let result = await supabase.from("plan_catalog").update(patch).eq("plan_key", planKey).select("*").maybeSingle();
  if (result.error && isMissingIntervalError(result.error.message)) {
    const { billing_interval: _ignored, ...withoutInterval } = patch;
    result = await supabase
      .from("plan_catalog")
      .update(withoutInterval)
      .eq("plan_key", planKey)
      .select("*")
      .maybeSingle();
  }
  return {
    data: (result.data as PlanRecord | null) ?? null,
    error: result.error ? { message: result.error.message } : null,
  };
}

export async function GET(request: Request): Promise<Response> {
  const denied = await requirePermission(request, "admin.billing");
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });

  const [{ data, error }, extras] = await Promise.all([
    supabase.from("plan_catalog").select("*").order("plan_key"),
    loadExtras(supabase),
  ]);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const catalogKeys = new Set((data ?? []).map((row) => row.plan_key));
  const merged = [
    ...(data ?? []).map((row) => ({
      ...row,
      billing_interval: parseBillingInterval(
        row.billing_interval ?? (row.features as { billingInterval?: string } | null)?.billingInterval,
      ),
      storage: "catalog" as const,
    })),
    ...extras.filter((row) => !catalogKeys.has(row.plan_key)),
  ];

  return Response.json({
    plans: merged,
    extras_fallback: extras.length > 0,
  });
}

export async function POST(request: Request): Promise<Response> {
  const denied = await requirePermission(request, "admin.billing");
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });

  const body = (await request.json()) as {
    plan_key?: string;
    title?: string;
    description?: string;
    price_inr_paise?: number;
    price_usd_cents?: number;
    billing_interval?: BillingInterval | string;
    features?: Record<string, unknown>;
    active?: boolean;
  };

  const title = body.title?.trim() ?? "";
  if (!title) return Response.json({ error: "Plan name is required." }, { status: 400 });
  const planKey = normalizeKey(body.plan_key, title);
  if (!planKey) return Response.json({ error: "Invalid plan key." }, { status: 400 });
  if (SYSTEM_KEYS.has(planKey)) {
    return Response.json({ error: "free and pro already exist — edit them instead." }, { status: 400 });
  }

  const billingInterval = parseBillingInterval(body.billing_interval);
  const priceInr = Math.max(0, Math.round(Number(body.price_inr_paise) || 0));
  const priceUsd = Math.max(0, Math.round(Number(body.price_usd_cents) || 0));
  const features = {
    ...(body.features ?? defaultFeatures(planKey, billingInterval)),
    billingInterval,
  };
  const now = new Date().toISOString();
  const record: PlanRecord = {
    plan_key: planKey,
    title,
    description: body.description?.trim() ?? "",
    price_inr_paise: priceInr,
    price_usd_cents: priceUsd,
    billing_interval: billingInterval,
    features,
    active: body.active ?? true,
    updated_at: now,
  };

  const extras = await loadExtras(supabase);
  if (extras.some((row) => row.plan_key === planKey)) {
    return Response.json({ error: "A plan with that key already exists." }, { status: 409 });
  }

  const inserted = await insertCatalog(supabase, {
    plan_key: record.plan_key,
    title: record.title,
    description: record.description,
    price_inr_paise: record.price_inr_paise,
    price_usd_cents: record.price_usd_cents,
    billing_interval: record.billing_interval,
    features: record.features,
    active: record.active,
    updated_at: record.updated_at,
  });

  if (!inserted.error && inserted.data) {
    await writeAdminAudit({
      action: "plan.create",
      entityType: "plan_catalog",
      entityId: planKey,
      meta: { title, billing_interval: billingInterval, storage: "catalog" },
    });
    return Response.json({ plan: { ...inserted.data, storage: "catalog" } });
  }

  if (inserted.error?.code === "23505") {
    return Response.json({ error: "A plan with that key already exists." }, { status: 409 });
  }

  // Fallback when DB still only allows free/pro keys (migration not applied).
  if (inserted.error && (isPlanKeyCheckError(inserted.error.message) || isMissingIntervalError(inserted.error.message))) {
    const saved = await saveExtras(supabase, [...extras, record]);
    if (saved.error) return Response.json({ error: saved.error }, { status: 500 });
    await writeAdminAudit({
      action: "plan.create",
      entityType: "app_content",
      entityId: EXTRAS_KEY,
      meta: { title, plan_key: planKey, billing_interval: billingInterval, storage: "extras" },
    });
    return Response.json({
      plan: { ...record, storage: "extras" },
      warning:
        "Saved via extras fallback. Apply supabase/migrations/20261210_plan_catalog_intervals.sql to store plans in plan_catalog.",
    });
  }

  return Response.json({ error: inserted.error?.message ?? "Could not create plan." }, { status: 500 });
}

export async function PUT(request: Request): Promise<Response> {
  const denied = await requirePermission(request, "admin.billing");
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });

  const body = (await request.json()) as {
    plan_key?: string;
    title?: string;
    description?: string;
    price_inr_paise?: number;
    price_usd_cents?: number;
    billing_interval?: BillingInterval | string;
    features?: Record<string, unknown>;
    active?: boolean;
  };

  const planKey = body.plan_key?.trim().toLowerCase();
  if (!planKey || !/^[a-z][a-z0-9_]{0,31}$/.test(planKey)) {
    return Response.json({ error: "Valid plan_key is required." }, { status: 400 });
  }
  const title = body.title?.trim();
  if (!title) return Response.json({ error: "Plan name is required." }, { status: 400 });

  const billingInterval = parseBillingInterval(body.billing_interval);
  const now = new Date().toISOString();
  const priceInr = Math.max(0, Math.round(Number(body.price_inr_paise) || 0));
  const priceUsd = Math.max(0, Math.round(Number(body.price_usd_cents) || 0));

  const extras = await loadExtras(supabase);
  const extrasIndex = extras.findIndex((row) => row.plan_key === planKey);
  if (extrasIndex >= 0) {
    const next = [...extras];
    next[extrasIndex] = {
      ...next[extrasIndex]!,
      title,
      description: body.description?.trim() ?? "",
      price_inr_paise: priceInr,
      price_usd_cents: priceUsd,
      billing_interval: billingInterval,
      features: {
        ...(body.features ?? next[extrasIndex]!.features ?? defaultFeatures(planKey, billingInterval)),
        billingInterval,
      },
      active: body.active ?? true,
      updated_at: now,
      storage: "extras",
    };
    const saved = await saveExtras(supabase, next);
    if (saved.error) return Response.json({ error: saved.error }, { status: 500 });
    await writeAdminAudit({
      action: "plan.update",
      entityType: "app_content",
      entityId: EXTRAS_KEY,
      meta: { plan_key: planKey, storage: "extras" },
    });
    return Response.json({ plan: next[extrasIndex] });
  }

  const { data: existing } = await supabase.from("plan_catalog").select("features").eq("plan_key", planKey).maybeSingle();
  const currentFeatures =
    existing?.features && typeof existing.features === "object"
      ? (existing.features as Record<string, unknown>)
      : defaultFeatures(planKey, billingInterval);

  const patch: Record<string, unknown> = {
    title,
    description: body.description?.trim() ?? "",
    price_inr_paise: priceInr,
    price_usd_cents: priceUsd,
    billing_interval: billingInterval,
    features: { ...currentFeatures, ...(body.features ?? {}), billingInterval },
    active: body.active ?? true,
    updated_at: now,
  };

  const updated = await updateCatalog(supabase, planKey, patch);
  if (updated.error) return Response.json({ error: updated.error.message }, { status: 500 });
  if (!updated.data) return Response.json({ error: "Plan not found." }, { status: 404 });

  await writeAdminAudit({
    action: "plan.update",
    entityType: "plan_catalog",
    entityId: planKey,
    meta: { storage: "catalog" },
  });
  return Response.json({ plan: { ...updated.data, storage: "catalog" } });
}

export async function DELETE(request: Request): Promise<Response> {
  const denied = await requirePermission(request, "admin.billing");
  if (denied) return denied;
  const supabase = getServiceSupabase();
  if (!supabase) return Response.json({ error: "Supabase is not configured." }, { status: 503 });

  const url = new URL(request.url);
  const planKey = (url.searchParams.get("plan_key") ?? "").trim().toLowerCase();
  if (!planKey) return Response.json({ error: "plan_key is required." }, { status: 400 });
  if (SYSTEM_KEYS.has(planKey)) {
    return Response.json({ error: "Cannot delete the built-in free or pro plans." }, { status: 400 });
  }

  const extras = await loadExtras(supabase);
  const remaining = extras.filter((row) => row.plan_key !== planKey);
  if (remaining.length !== extras.length) {
    const saved = await saveExtras(supabase, remaining);
    if (saved.error) return Response.json({ error: saved.error }, { status: 500 });
    await writeAdminAudit({
      action: "plan.delete",
      entityType: "app_content",
      entityId: EXTRAS_KEY,
      meta: { plan_key: planKey, storage: "extras" },
    });
    return Response.json({ ok: true, storage: "extras" });
  }

  const { error } = await supabase.from("plan_catalog").delete().eq("plan_key", planKey);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  await writeAdminAudit({
    action: "plan.delete",
    entityType: "plan_catalog",
    entityId: planKey,
  });
  return Response.json({ ok: true, storage: "catalog" });
}
