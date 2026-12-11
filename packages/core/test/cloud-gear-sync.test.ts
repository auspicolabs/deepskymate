import { describe, expect, it } from "vitest";
import {
  CLOUD_GEAR_PROFILE_NAME,
  mergeById,
  mergeCustomGear,
  telescopeFromCloudRow,
  telescopeToCloudInsert,
} from "../src/cloud-gear-sync";

describe("cloud-gear-sync", () => {
  it("keeps the Primary gear profile name stable", () => {
    expect(CLOUD_GEAR_PROFILE_NAME).toBe("Primary");
  });

  it("maps telescope rows and prefers seed_id", () => {
    expect(
      telescopeFromCloudRow({
        id: "row-1",
        seed_id: "local-scope",
        name: "My Scope",
        aperture_mm: "80",
        focal_length_mm: 480,
      }),
    ).toEqual({
      id: "local-scope",
      name: "My Scope",
      apertureMm: 80,
      focalLengthMm: 480,
      custom: true,
    });
  });

  it("builds insert payloads and merges remote over local by id", () => {
    const insert = telescopeToCloudInsert("gp-1", {
      id: "s1",
      name: "Scope",
      apertureMm: 100,
      focalLengthMm: 600,
      custom: true,
    });
    expect(insert).toMatchObject({ gear_profile_id: "gp-1", seed_id: "s1", aperture_mm: 100 });

    expect(mergeById([{ id: "a", name: "local" }], [{ id: "a", name: "remote" }, { id: "b", name: "new" }])).toEqual([
      { id: "a", name: "remote" },
      { id: "b", name: "new" },
    ]);

    const merged = mergeCustomGear({
      localTelescopes: [{ id: "s1", name: "Local", apertureMm: 80, focalLengthMm: 400, custom: true }],
      localCameras: [],
      localFilters: [],
      remoteTelescopes: [
        { id: "r1", seed_id: "s1", name: "Remote", aperture_mm: 90, focal_length_mm: 450 },
      ],
      remoteCameras: [],
      remoteFilters: [],
    });
    expect(merged.customTelescopes[0]?.name).toBe("Remote");
    expect(merged.customTelescopes[0]?.apertureMm).toBe(90);
  });
});
