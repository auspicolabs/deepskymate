"use client";

/**
 * Web cloud sync: pull/push profile + Primary gear kit via browser Supabase.
 * Row ↔ gear mapping lives in `@dss/core` (`cloud-gear-sync`).
 * See also: apps/mobile/src/lib/cloud-sync.ts
 */

import {
  CLOUD_GEAR_PROFILE_NAME,
  cameraToCloudInsert,
  filterToCloudInsert,
  mergeCustomGear,
  telescopeToCloudInsert,
} from "@dss/core";
import { getBrowserSupabase } from "@/lib/supabase-browser";
import {
  loadProfile,
  loadSession,
  saveProfile,
  saveSession,
  type LocalProfile,
  type StoredSession,
} from "@/lib/storage";

/** Pull remote profile into local storage (remote wins when set). */
export async function pullProfileFromCloud(): Promise<LocalProfile | null> {
  const supabase = getBrowserSupabase();
  if (!supabase) return null;
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user.id;
  if (!userId) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select("display_name, phone, photo_url")
    .eq("id", userId)
    .maybeSingle();
  if (error || !data) return null;

  const local = loadProfile();
  const next: LocalProfile = {
    username: data.display_name?.trim() || local.username,
    email: sessionData.session?.user.email ?? local.email,
    phone: data.phone?.trim() || local.phone,
    photoUri: data.photo_url?.trim() || local.photoUri,
  };
  saveProfile(next);
  return next;
}

/** Push local profile fields to Supabase. */
export async function pushProfileToCloud(profile: LocalProfile): Promise<{ error: string | null }> {
  const supabase = getBrowserSupabase();
  if (!supabase) return { error: null };
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user.id;
  if (!userId) return { error: null };

  const { error } = await supabase.from("profiles").upsert({
    id: userId,
    display_name: profile.username.trim() || null,
    phone: profile.phone.trim() || null,
    photo_url: profile.photoUri?.trim() || null,
    updated_at: new Date().toISOString(),
  });
  return { error: error?.message ?? null };
}

/** Push custom gear + active site into the user's Primary gear_profile. */
export async function pushGearToCloud(session: StoredSession): Promise<{ error: string | null }> {
  const supabase = getBrowserSupabase();
  if (!supabase) return { error: null };
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user.id;
  if (!userId) return { error: null };

  const site =
    session.savedSites.find((item) => item.id === session.activeSiteId) ??
    session.customSite ??
    null;

  const { data: existing } = await supabase
    .from("gear_profiles")
    .select("id")
    .eq("user_id", userId)
    .eq("name", CLOUD_GEAR_PROFILE_NAME)
    .maybeSingle();

  let gearProfileId = existing?.id as string | undefined;
  if (gearProfileId) {
    const { error } = await supabase
      .from("gear_profiles")
      .update({
        site_name: site?.name ?? null,
        latitude: site?.latitude ?? null,
        longitude: site?.longitude ?? null,
        timezone: site?.timezone ?? null,
      })
      .eq("id", gearProfileId);
    if (error) return { error: error.message };
  } else {
    const { data: created, error } = await supabase
      .from("gear_profiles")
      .insert({
        user_id: userId,
        name: CLOUD_GEAR_PROFILE_NAME,
        site_name: site?.name ?? null,
        latitude: site?.latitude ?? null,
        longitude: site?.longitude ?? null,
        timezone: site?.timezone ?? null,
      })
      .select("id")
      .single();
    if (error || !created) return { error: error?.message ?? "Could not create gear profile." };
    gearProfileId = created.id;
  }

  await Promise.all([
    supabase.from("gear_telescopes").delete().eq("gear_profile_id", gearProfileId),
    supabase.from("gear_cameras").delete().eq("gear_profile_id", gearProfileId),
    supabase.from("gear_filters").delete().eq("gear_profile_id", gearProfileId),
  ]);

  if (session.customTelescopes.length) {
    const { error } = await supabase
      .from("gear_telescopes")
      .insert(session.customTelescopes.map((item) => telescopeToCloudInsert(gearProfileId!, item)));
    if (error) return { error: error.message };
  }

  if (session.customCameras.length) {
    const { error } = await supabase
      .from("gear_cameras")
      .insert(session.customCameras.map((item) => cameraToCloudInsert(gearProfileId!, item)));
    if (error) return { error: error.message };
  }

  if (session.customFilters.length) {
    const { error } = await supabase
      .from("gear_filters")
      .insert(session.customFilters.map((item) => filterToCloudInsert(gearProfileId!, item)));
    if (error) return { error: error.message };
  }

  return { error: null };
}

/** Merge remote custom gear into the local session (local ids preserved via seed_id). */
export async function pullGearFromCloud(): Promise<StoredSession | null> {
  const supabase = getBrowserSupabase();
  if (!supabase) return null;
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user.id;
  if (!userId) return null;

  const { data: gearProfile } = await supabase
    .from("gear_profiles")
    .select("id")
    .eq("user_id", userId)
    .eq("name", CLOUD_GEAR_PROFILE_NAME)
    .maybeSingle();
  if (!gearProfile?.id) return null;

  const [{ data: telescopes }, { data: cameras }, { data: filters }] = await Promise.all([
    supabase.from("gear_telescopes").select("*").eq("gear_profile_id", gearProfile.id),
    supabase.from("gear_cameras").select("*").eq("gear_profile_id", gearProfile.id),
    supabase.from("gear_filters").select("*").eq("gear_profile_id", gearProfile.id),
  ]);

  const local = loadSession();
  if (!local) return null;

  const merged = mergeCustomGear({
    localTelescopes: local.customTelescopes,
    localCameras: local.customCameras,
    localFilters: local.customFilters,
    remoteTelescopes: telescopes ?? [],
    remoteCameras: cameras ?? [],
    remoteFilters: filters ?? [],
  });

  const next: StoredSession = {
    ...local,
    ...merged,
  };
  saveSession(next);
  return next;
}

export async function syncAccountCloud(): Promise<void> {
  await pullProfileFromCloud();
  await pullGearFromCloud();
  const session = loadSession();
  if (session) await pushGearToCloud(session);
  const profile = loadProfile();
  await pushProfileToCloud(profile);
}
