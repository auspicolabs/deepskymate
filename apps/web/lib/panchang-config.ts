import { HttpPanchangClient, type PanchangDay, type PanchangRequest } from "@dss/core";
import { decryptSecret, encryptSecret, hasMasterKey, secretHint } from "./secrets";
import { getServiceSupabase } from "./supabase-admin";

export const PANCHANG_BASE_URL_KEY = "panchang.base_url";
export const PANCHANG_API_KEY_KEY = "panchang.api_key";

export type PanchangConfigStatus = {
  configured: boolean;
  baseUrl: string | null;
  apiKeyConfigured: boolean;
  apiKeyHint: string | null;
  source: "database" | "env" | "none";
  updatedAt: string | null;
};

type StoredSecret = {
  name: string;
  ciphertext: string;
  key_hint: string | null;
  updated_at: string;
};

async function readSecretRow(name: string): Promise<StoredSecret | null> {
  const supabase = getServiceSupabase();
  if (!supabase || !hasMasterKey()) return null;
  const { data, error } = await supabase.from("app_secrets").select("name,ciphertext,key_hint,updated_at").eq("name", name).maybeSingle();
  if (error || !data) return null;
  return data as StoredSecret;
}

async function writeSecretRow(name: string, plaintext: string, updatedBy: string | null): Promise<void> {
  const supabase = getServiceSupabase();
  if (!supabase) throw new Error("Supabase service role is not configured.");
  if (!hasMasterKey()) throw new Error("APP_SECRETS_MASTER_KEY is not configured.");
  const ciphertext = encryptSecret(plaintext);
  const hint = name === PANCHANG_API_KEY_KEY ? secretHint(plaintext) : null;
  const { error } = await supabase.from("app_secrets").upsert({
    name,
    ciphertext,
    key_hint: hint,
    updated_at: new Date().toISOString(),
    updated_by: updatedBy,
  });
  if (error) throw new Error(error.message);
}

export async function getPanchangConfigStatus(): Promise<PanchangConfigStatus> {
  const urlRow = await readSecretRow(PANCHANG_BASE_URL_KEY);
  const keyRow = await readSecretRow(PANCHANG_API_KEY_KEY);
  if (urlRow || keyRow) {
    let baseUrl: string | null = null;
    if (urlRow) {
      try {
        baseUrl = decryptSecret(urlRow.ciphertext);
      } catch {
        baseUrl = null;
      }
    }
    return {
      configured: Boolean(baseUrl && keyRow),
      baseUrl,
      apiKeyConfigured: Boolean(keyRow),
      apiKeyHint: keyRow?.key_hint ?? null,
      source: "database",
      updatedAt: keyRow?.updated_at ?? urlRow?.updated_at ?? null,
    };
  }

  const envUrl = process.env.PANCHANG_BASE_URL?.trim() || null;
  const envKey = process.env.PANCHANG_API_KEY?.trim() || null;
  if (envUrl && envKey) {
    return {
      configured: true,
      baseUrl: envUrl,
      apiKeyConfigured: true,
      apiKeyHint: secretHint(envKey),
      source: "env",
      updatedAt: null,
    };
  }

  return {
    configured: false,
    baseUrl: envUrl,
    apiKeyConfigured: Boolean(envKey),
    apiKeyHint: envKey ? secretHint(envKey) : null,
    source: "none",
    updatedAt: null,
  };
}

export async function loadPanchangCredentials(): Promise<{ baseUrl: string; apiKey: string } | null> {
  const urlRow = await readSecretRow(PANCHANG_BASE_URL_KEY);
  const keyRow = await readSecretRow(PANCHANG_API_KEY_KEY);
  if (urlRow && keyRow) {
    try {
      return {
        baseUrl: decryptSecret(urlRow.ciphertext),
        apiKey: decryptSecret(keyRow.ciphertext),
      };
    } catch {
      return null;
    }
  }
  const envUrl = process.env.PANCHANG_BASE_URL?.trim();
  const envKey = process.env.PANCHANG_API_KEY?.trim();
  if (envUrl && envKey) return { baseUrl: envUrl, apiKey: envKey };
  return null;
}

export async function savePanchangConfig(input: {
  baseUrl: string;
  apiKey?: string;
  updatedBy?: string | null;
}): Promise<PanchangConfigStatus> {
  const baseUrl = input.baseUrl.trim().replace(/\/$/, "");
  if (!baseUrl) throw new Error("Base URL is required.");
  if (!URL.canParse(baseUrl)) {
    throw new Error("Base URL is not a valid URL.");
  }

  await writeSecretRow(PANCHANG_BASE_URL_KEY, baseUrl, input.updatedBy ?? null);
  const nextKey = input.apiKey?.trim();
  if (nextKey) {
    await writeSecretRow(PANCHANG_API_KEY_KEY, nextKey, input.updatedBy ?? null);
  } else {
    const existing = await readSecretRow(PANCHANG_API_KEY_KEY);
    if (!existing && !process.env.PANCHANG_API_KEY?.trim()) {
      throw new Error("API key is required on first save.");
    }
  }
  return getPanchangConfigStatus();
}

export async function fetchPanchangDay(request: PanchangRequest): Promise<PanchangDay> {
  const credentials = await loadPanchangCredentials();
  if (!credentials) {
    throw new Error("Panchang engine is not configured.");
  }
  const client = new HttpPanchangClient(credentials);
  return client.getDay(request);
}

export async function testPanchangConnection(request: PanchangRequest): Promise<PanchangDay> {
  return fetchPanchangDay(request);
}
