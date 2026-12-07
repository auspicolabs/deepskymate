"use client";

import type { Camera, ImagingFilter, Telescope } from "@dss/core";
import { getBrowserSupabase } from "@/lib/supabase-browser";
import {
  loadProfile,
  loadSession,
  saveProfile,
  saveSession,
  type LocalProfile,
  type StoredSession,
} from "@/lib/storage";

const GEAR_PROFILE_NAME = "Primary";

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
    .eq("name", GEAR_PROFILE_NAME)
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
        name: GEAR_PROFILE_NAME,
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

  const scopes = session.customTelescopes;
  if (scopes.length) {
    const { error } = await supabase.from("gear_telescopes").insert(
      scopes.map((item) => ({
        gear_profile_id: gearProfileId,
        seed_id: item.id,
        name: item.name,
        aperture_mm: item.apertureMm,
        focal_length_mm: item.focalLengthMm,
      })),
    );
    if (error) return { error: error.message };
  }

  const cameras = session.customCameras;
  if (cameras.length) {
    const { error } = await supabase.from("gear_cameras").insert(
      cameras.map((item) => ({
        gear_profile_id: gearProfileId,
        seed_id: item.id,
        name: item.name,
        sensor_width_mm: item.sensorWidthMm,
        sensor_height_mm: item.sensorHeightMm,
        pixel_size_um: item.pixelSizeUm,
        width_px: item.widthPx,
        height_px: item.heightPx,
        sensor: item.sensor,
        read_noise_e: item.readNoiseE,
      })),
    );
    if (error) return { error: error.message };
  }

  const filters = session.customFilters;
  if (filters.length) {
    const { error } = await supabase.from("gear_filters").insert(
      filters.map((item) => ({
        gear_profile_id: gearProfileId,
        seed_id: item.id,
        name: item.name,
        kind: item.kind,
        bandpass_nm: item.bandpassNm,
        transmission: item.transmission,
      })),
    );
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
    .eq("name", GEAR_PROFILE_NAME)
    .maybeSingle();
  if (!gearProfile?.id) return null;

  const [{ data: telescopes }, { data: cameras }, { data: filters }] = await Promise.all([
    supabase.from("gear_telescopes").select("*").eq("gear_profile_id", gearProfile.id),
    supabase.from("gear_cameras").select("*").eq("gear_profile_id", gearProfile.id),
    supabase.from("gear_filters").select("*").eq("gear_profile_id", gearProfile.id),
  ]);

  const local = loadSession();
  if (!local) return null;

  const remoteScopes: Telescope[] = (telescopes ?? []).map((row) => ({
    id: (row.seed_id as string) || (row.id as string),
    name: row.name as string,
    apertureMm: Number(row.aperture_mm),
    focalLengthMm: Number(row.focal_length_mm),
    custom: true,
  }));
  const remoteCameras: Camera[] = (cameras ?? []).map((row) => ({
    id: (row.seed_id as string) || (row.id as string),
    name: row.name as string,
    sensorWidthMm: Number(row.sensor_width_mm),
    sensorHeightMm: Number(row.sensor_height_mm),
    pixelSizeUm: Number(row.pixel_size_um),
    widthPx: Number(row.width_px),
    heightPx: Number(row.height_px),
    sensor: row.sensor as Camera["sensor"],
    readNoiseE: Number(row.read_noise_e),
    custom: true,
  }));
  const remoteFilters: ImagingFilter[] = (filters ?? []).map((row) => ({
    id: (row.seed_id as string) || (row.id as string),
    name: row.name as string,
    kind: row.kind as ImagingFilter["kind"],
    bandpassNm: Number(row.bandpass_nm),
    transmission: Number(row.transmission),
    custom: true,
  }));

  const mergeById = <T extends { id: string }>(localItems: T[], remoteItems: T[]): T[] => {
    const map = new Map(localItems.map((item) => [item.id, item]));
    for (const item of remoteItems) map.set(item.id, item);
    return [...map.values()];
  };

  const next: StoredSession = {
    ...local,
    customTelescopes: mergeById(local.customTelescopes, remoteScopes),
    customCameras: mergeById(local.customCameras, remoteCameras),
    customFilters: mergeById(local.customFilters, remoteFilters),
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
