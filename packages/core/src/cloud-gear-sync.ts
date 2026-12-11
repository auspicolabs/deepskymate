/**
 * Pure cloud gear sync helpers shared by web and mobile clients.
 * Apps own Supabase I/O + local storage; this module maps rows ↔ gear types.
 * See also: apps/web/lib/cloud-sync.ts, apps/mobile/src/lib/cloud-sync.ts
 */
import type { Camera, ImagingFilter, Telescope } from "./types";

/** Default gear_profiles.name used for the signed-in user's primary kit. */
export const CLOUD_GEAR_PROFILE_NAME = "Primary";

export type CloudTelescopeRow = {
  id?: string;
  seed_id?: string | null;
  name: string;
  aperture_mm: number | string;
  focal_length_mm: number | string;
};

export type CloudCameraRow = {
  id?: string;
  seed_id?: string | null;
  name: string;
  sensor_width_mm: number | string;
  sensor_height_mm: number | string;
  pixel_size_um: number | string;
  width_px: number | string;
  height_px: number | string;
  sensor: Camera["sensor"];
  read_noise_e: number | string;
};

export type CloudFilterRow = {
  id?: string;
  seed_id?: string | null;
  name: string;
  kind: ImagingFilter["kind"];
  bandpass_nm: number | string;
  transmission: number | string;
};

export function mergeById<T extends { id: string }>(localItems: T[], remoteItems: T[]): T[] {
  const map = new Map(localItems.map((item) => [item.id, item]));
  for (const item of remoteItems) map.set(item.id, item);
  return [...map.values()];
}

export function telescopeFromCloudRow(row: CloudTelescopeRow): Telescope {
  return {
    id: row.seed_id || row.id || "",
    name: row.name,
    apertureMm: Number(row.aperture_mm),
    focalLengthMm: Number(row.focal_length_mm),
    custom: true,
  };
}

export function cameraFromCloudRow(row: CloudCameraRow): Camera {
  return {
    id: row.seed_id || row.id || "",
    name: row.name,
    sensorWidthMm: Number(row.sensor_width_mm),
    sensorHeightMm: Number(row.sensor_height_mm),
    pixelSizeUm: Number(row.pixel_size_um),
    widthPx: Number(row.width_px),
    heightPx: Number(row.height_px),
    sensor: row.sensor,
    readNoiseE: Number(row.read_noise_e),
    custom: true,
  };
}

export function filterFromCloudRow(row: CloudFilterRow): ImagingFilter {
  return {
    id: row.seed_id || row.id || "",
    name: row.name,
    kind: row.kind,
    bandpassNm: Number(row.bandpass_nm),
    transmission: Number(row.transmission),
    custom: true,
  };
}

export function telescopeToCloudInsert(gearProfileId: string, item: Telescope) {
  return {
    gear_profile_id: gearProfileId,
    seed_id: item.id,
    name: item.name,
    aperture_mm: item.apertureMm,
    focal_length_mm: item.focalLengthMm,
  };
}

export function cameraToCloudInsert(gearProfileId: string, item: Camera) {
  return {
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
  };
}

export function filterToCloudInsert(gearProfileId: string, item: ImagingFilter) {
  return {
    gear_profile_id: gearProfileId,
    seed_id: item.id,
    name: item.name,
    kind: item.kind,
    bandpass_nm: item.bandpassNm,
    transmission: item.transmission,
  };
}

export function mergeCustomGear(input: {
  localTelescopes: Telescope[];
  localCameras: Camera[];
  localFilters: ImagingFilter[];
  remoteTelescopes: CloudTelescopeRow[];
  remoteCameras: CloudCameraRow[];
  remoteFilters: CloudFilterRow[];
}): {
  customTelescopes: Telescope[];
  customCameras: Camera[];
  customFilters: ImagingFilter[];
} {
  return {
    customTelescopes: mergeById(input.localTelescopes, input.remoteTelescopes.map(telescopeFromCloudRow)),
    customCameras: mergeById(input.localCameras, input.remoteCameras.map(cameraFromCloudRow)),
    customFilters: mergeById(input.localFilters, input.remoteFilters.map(filterFromCloudRow)),
  };
}
