import { useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Image, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import {
  CUSTOM_LIST_FRAME_FILL_MAX,
  CUSTOM_LIST_IMAGEABLE_HOURS_MAX,
  DEFAULT_CUSTOM_LIST_RANGES,
  TARGET_LIST_FILTERS,
  TARGET_SORT_KEYS,
  addDaysIso,
  bandLabel,
  civilDate,
  compareTargetSort,
  customListRangesActive,
  defaultSortDirection,
  effectiveFocalLengthMm,
  formatImageableHours,
  hoursBetween,
  listFilterLabel,
  objectTitle,
  objectTypeLabel,
  primaryDesignation,
  shortPlaceName,
  skyCoverLabel,
  summarizeForecast,
  targetSortLabel,
  type ForecastHour,
  type TargetListFilter,
  type TargetSortKey,
} from "@dss/core";
import { constellationName } from "@dss/data";
import { AdMobBannerSlot } from "@/components/ads/admob-banner-slot";
import { DateField } from "@/components/date-field";
import { DualRangeSlider } from "@/components/dual-range-slider";
import { SettingsSheet } from "@/components/settings-sheet";
import { TargetThumb } from "@/components/target-thumb";
import { OfflineBanner, useThemeStyles } from "@/components/ui";
import { useNetworkOnline } from "@/hooks/use-network";
import { fetchWeather } from "@/lib/api";
import { useEntitlement } from "@/state/entitlement-context";
import { usePlannerState } from "@/state/planner-context";
import type { Planner } from "@/state/use-planner";
import { colors } from "@/theme/tokens";

const TONIGHT_AD_EVERY = 5;

const tonightDateNav = StyleSheet.create({
  btn: {
    width: 64,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  today: {
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: "center",
  },
  chevron: {
    width: 10,
    height: 10,
    borderTopWidth: 2,
    borderRightWidth: 2,
  },
  chevronPrev: {
    transform: [{ rotate: "-135deg" }],
  },
  chevronNext: {
    transform: [{ rotate: "45deg" }],
  },
});

function DateNavChevron({ direction, color }: { direction: "prev" | "next"; color: string }) {
  return (
    <View
      style={[
        tonightDateNav.chevron,
        direction === "prev" ? tonightDateNav.chevronPrev : tonightDateNav.chevronNext,
        { borderColor: color },
      ]}
    />
  );
}

export default function TonightScreen() {
  const planner = usePlannerState();
  const { entitlement } = useEntitlement();
  const online = useNetworkOnline();
  const styles = useThemeStyles(planner.theme);
  const c = colors(planner.theme);
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  // React Native's TextInput ref typing varies across versions; keep it loose to avoid TS ref-instance mismatch.
  const searchRef = useRef<any>(null);

  const ordered = useMemo(
    () =>
      [...planner.shortlist].sort((a, b) =>
        compareTargetSort(
          {
            id: a.object.id,
            frameFit: a.frameFit,
            usableHours: a.usableHours,
            moonScore: a.moonScore,
            visibility: a.visibility,
            catalogueRank: a.catalogueRank,
            frameFillPercent: a.frameFillPercent,
            imageableAtDusk: a.imageableAtDusk,
            imageableRise: a.imageableRise,
          },
          {
            id: b.object.id,
            frameFit: b.frameFit,
            usableHours: b.usableHours,
            moonScore: b.moonScore,
            visibility: b.visibility,
            catalogueRank: b.catalogueRank,
            frameFillPercent: b.frameFillPercent,
            imageableAtDusk: b.imageableAtDusk,
            imageableRise: b.imageableRise,
          },
          planner.listSort,
          planner.listSortDirection,
        ),
      ),
    [planner.shortlist, planner.listSort, planner.listSortDirection],
  );

  const place = planner.locationReady
    ? shortPlaceName(planner.site.name)
    : planner.placeStatus === "detecting"
      ? "Detecting…"
      : "Set location";

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus?.();
  }, [searchOpen]);

  function chooseFilter(filter: TargetListFilter) {
    planner.setListFilter(filter);
    setFilterOpen(false);
    if (filter === "custom") setCustomOpen(true);
  }

  function chooseSort(key: TargetSortKey) {
    planner.setListSort(key);
    planner.setListSortDirection(defaultSortDirection(key));
    setSortOpen(false);
  }

  const filterChipLabel =
    planner.listFilter === "custom" && customListRangesActive(planner.customListRanges)
      ? `Custom · ${Math.round(planner.customListRanges.minFrameFillPercent)}–${Math.round(planner.customListRanges.maxFrameFillPercent)}%`
      : listFilterLabel(planner.listFilter);

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <FlatList
        data={planner.setupReady ? ordered : []}
        keyExtractor={(item) => item.object.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 10 }}
        ListHeaderComponent={
          <View style={{ gap: 14, marginBottom: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 2 }}>
                  <Image
                    source={require("../../assets/images/deepskymate-logo-dark.png")}
                    style={{ width: 168, height: 40 }}
                    resizeMode="contain"
                    accessibilityLabel="DeepSkyMate"
                  />
                  {entitlement.isPro ? (
                    <View
                      style={{
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                        borderRadius: 999,
                        borderWidth: 1,
                        borderColor: c.accent,
                        backgroundColor: c.bgRaised,
                      }}
                    >
                      <Text style={{ color: c.accent, fontSize: 11, fontWeight: "700", letterSpacing: 0.4 }}>PRO</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={[styles.muted, { fontSize: 13 }]}>
                  {planner.locationReady
                    ? place
                    : planner.placeStatus === "detecting"
                      ? "Detecting location…"
                      : "Set location and date in settings"}
                </Text>
              </View>
              <Pressable
                onPress={() => setSettingsOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Observatory settings"
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: c.lineStrong,
                  backgroundColor: c.bgRaised,
                  alignItems: "center",
                  justifyContent: "center",
                  marginTop: 4,
                }}
              >
                <SettingsGlyph color={c.accent} />
              </Pressable>
            </View>
            {planner.locationReady ? (
              <View style={{ gap: 8 }}>
                <TonightWeatherLine
                  theme={planner.theme}
                  latitude={planner.site.latitude}
                  longitude={planner.site.longitude}
                  timezone={planner.site.timezone}
                  date={planner.date}
                  bortle={planner.bortle}
                  bortleLoading={planner.bortleLoading}
                />
                <Text style={[styles.muted, { fontSize: 13, lineHeight: 18 }]} numberOfLines={2}>
                  {telescopeChipLabel(planner)} · {flattenerChipLabel(planner)} · {cameraChipLabel(planner)}
                </Text>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    padding: 8,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: c.lineStrong,
                    backgroundColor: c.bgRaised,
                  }}
                >
                  <Pressable
                    onPress={() => planner.setDate(addDaysIso(planner.date, -1))}
                    accessibilityRole="button"
                    accessibilityLabel="Previous day"
                    style={[
                      tonightDateNav.btn,
                      { borderColor: c.lineStrong, backgroundColor: c.bgSunken },
                    ]}
                  >
                    <DateNavChevron direction="prev" color={c.text} />
                  </Pressable>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <DateField
                      theme={planner.theme}
                      label="Night of"
                      valueIso={planner.date}
                      onChangeIso={planner.setDate}
                      compact
                    />
                  </View>
                  <Pressable
                    onPress={() => planner.setDate(civilDate(planner.site.timezone))}
                    accessibilityRole="button"
                    accessibilityLabel="Today"
                    style={[
                      tonightDateNav.btn,
                      {
                        borderColor:
                          planner.date === civilDate(planner.site.timezone) ? c.accent : c.lineStrong,
                        backgroundColor: c.bgSunken,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        tonightDateNav.today,
                        {
                          color: planner.date === civilDate(planner.site.timezone) ? c.accent : c.text,
                        },
                      ]}
                    >
                      Today
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => planner.setDate(addDaysIso(planner.date, 1))}
                    accessibilityRole="button"
                    accessibilityLabel="Next day"
                    style={[
                      tonightDateNav.btn,
                      { borderColor: c.lineStrong, backgroundColor: c.bgSunken },
                    ]}
                  >
                    <DateNavChevron direction="next" color={c.text} />
                  </Pressable>
                </View>
              </View>
            ) : null}
            <OfflineBanner theme={planner.theme} online={online} />
            {!planner.setupReady ? (
              <View style={styles.card}>
                <Text style={styles.body}>Open settings to choose location, date, telescope, and camera.</Text>
              </View>
            ) : null}
            {planner.setupReady ? (
              <View style={{ gap: 8 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <ToolChip
                    theme={planner.theme}
                    label={filterChipLabel}
                    onPress={() => {
                      if (planner.listFilter === "custom") setCustomOpen(true);
                      else setFilterOpen(true);
                    }}
                    onLongPress={() => setFilterOpen(true)}
                    flex
                  />
                  <ToolChip
                    theme={planner.theme}
                    label={targetSortLabel(planner.listSort)}
                    onPress={() => setSortOpen(true)}
                    flex
                  />
                  <Pressable
                    onPress={() => setSearchOpen(true)}
                    accessibilityRole="button"
                    accessibilityLabel="Search targets"
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: c.lineStrong,
                      backgroundColor: c.bgRaised,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <SearchGlyph color={c.accent} />
                  </Pressable>
                </View>
                {searchOpen ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <TextInput
                      ref={searchRef}
                      style={[styles.input, { flex: 1 }]}
                      value={search || planner.query}
                      onChangeText={(text) => {
                        setSearch(text);
                        planner.setQuery(text);
                      }}
                      placeholder="Search M42, NGC 224…"
                      placeholderTextColor={c.faint}
                      returnKeyType="search"
                    />
                    <Pressable
                      onPress={() => {
                        setSearch("");
                        planner.setQuery("");
                        setSearchOpen(false);
                      }}
                      style={{ paddingHorizontal: 8, paddingVertical: 10 }}
                    >
                      <Text style={styles.muted}>Close</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            ) : null}
            {planner.setupReady && planner.scoring ? <Text style={styles.muted}>Scoring objects for this site and rig…</Text> : null}
          </View>
        }
        renderItem={({ item, index }) => (
          <View style={{ gap: 10 }}>
            <View style={[styles.card, { flexDirection: "row", gap: 12, alignItems: "center" }]}>
              <TargetThumb
                raDeg={item.object.raDeg}
                decDeg={item.object.decDeg}
                majorArcmin={item.object.majorArcmin}
                theme={planner.theme}
                name={objectTitle(item.object)}
              />
              <Pressable
                onPress={() => {
                  planner.chooseTarget(item.object.id);
                  router.push(`/target/${item.object.id}`);
                }}
                style={{ flex: 1, gap: 4 }}
              >
                <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
                  <Text style={[styles.body, { fontWeight: "600", flex: 1 }]}>{objectTitle(item.object)}</Text>
                  <Text style={styles.accent}>{bandLabel(item.band)}</Text>
                </View>
                <Text style={styles.muted}>
                  {primaryDesignation(item.object)} · {objectTypeLabel(item.object.type)}
                  {item.object.constellation ? ` · ${constellationName(item.object.constellation)}` : ""}
                </Text>
                <Text style={styles.muted}>
                  Frame {item.frameFillPercent == null ? "—" : `${Math.round(item.frameFillPercent)}%`} · Imageable{" "}
                  {formatImageableHours(item.usableHours)}
                </Text>
              </Pressable>
            </View>
            {(index + 1) % TONIGHT_AD_EVERY === 0 ? (
              <View style={{ alignItems: "center" }}>
                <AdMobBannerSlot slotKey="tonight_inline_banner" />
              </View>
            ) : null}
          </View>
        )}
        ListEmptyComponent={
          planner.setupReady && !planner.scoring ? <Text style={styles.muted}>Nothing clears the horizon in this view.</Text> : undefined
        }
        ListFooterComponent={
          <View style={{ alignItems: "center", paddingVertical: 12 }}>
            <AdMobBannerSlot slotKey="tonight_footer_banner" />
          </View>
        }
      />

      <PickerSheet
        theme={planner.theme}
        visible={filterOpen}
        title="Filter"
        onClose={() => setFilterOpen(false)}
        options={TARGET_LIST_FILTERS.map((filter) => ({
          id: filter,
          label: listFilterLabel(filter),
          selected: planner.listFilter === filter,
          onPress: () => chooseFilter(filter),
        }))}
      />
      <PickerSheet
        theme={planner.theme}
        visible={sortOpen}
        title="Sort"
        onClose={() => setSortOpen(false)}
        options={TARGET_SORT_KEYS.map((key) => ({
          id: key,
          label: targetSortLabel(key),
          selected: planner.listSort === key,
          onPress: () => chooseSort(key),
        }))}
      />
      <CustomFilterSheet
        theme={planner.theme}
        visible={customOpen}
        ranges={planner.customListRanges}
        onChange={planner.setCustomListRanges}
        onReset={() => planner.setCustomListRanges(DEFAULT_CUSTOM_LIST_RANGES)}
        onClose={() => setCustomOpen(false)}
        onChangeFilter={() => {
          setCustomOpen(false);
          setFilterOpen(true);
        }}
      />

      <SettingsSheet visible={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </SafeAreaView>
  );
}

function ToolChip({
  theme,
  label,
  onPress,
  onLongPress,
  flex,
}: {
  theme: "dark" | "night";
  label: string;
  onPress: () => void;
  onLongPress?: () => void;
  flex?: boolean;
}) {
  const styles = useThemeStyles(theme);
  const c = colors(theme);
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={[
        styles.chip,
        {
          flex: flex ? 1 : undefined,
          minHeight: 40,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 6,
          borderRadius: 12,
        },
      ]}
    >
      <Text style={[styles.chipText, { flexShrink: 1 }]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={{ color: c.accent, fontSize: 10 }}>▼</Text>
    </Pressable>
  );
}

function CustomFilterSheet({
  theme,
  visible,
  ranges,
  onChange,
  onReset,
  onClose,
  onChangeFilter,
}: {
  theme: "dark" | "night";
  visible: boolean;
  ranges: typeof DEFAULT_CUSTOM_LIST_RANGES;
  onChange: (next: typeof DEFAULT_CUSTOM_LIST_RANGES) => void;
  onReset: () => void;
  onClose: () => void;
  onChangeFilter: () => void;
}) {
  const styles = useThemeStyles(theme);
  const c = colors(theme);
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)" }} onPress={onClose} />
        <View
          style={{
            backgroundColor: c.bgRaised,
            borderTopLeftRadius: 18,
            borderTopRightRadius: 18,
            borderColor: c.line,
            borderWidth: 1,
            padding: 16,
            paddingBottom: 28,
            gap: 16,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <Text style={styles.label}>Custom filter</Text>
            <Pressable onPress={onChangeFilter} hitSlop={8}>
              <Text style={styles.accent}>Other filters</Text>
            </Pressable>
          </View>
          <DualRangeSlider
            theme={theme}
            label="Frame fill"
            min={0}
            max={CUSTOM_LIST_FRAME_FILL_MAX}
            step={5}
            low={ranges.minFrameFillPercent}
            high={ranges.maxFrameFillPercent}
            formatValue={(value) => `${Math.round(value)}%`}
            onChange={(low, high) =>
              onChange({
                ...ranges,
                minFrameFillPercent: low,
                maxFrameFillPercent: high,
              })
            }
          />
          <DualRangeSlider
            theme={theme}
            label="Imageable hours"
            min={0}
            max={CUSTOM_LIST_IMAGEABLE_HOURS_MAX}
            step={0.5}
            low={ranges.minImageableHours}
            high={ranges.maxImageableHours}
            formatValue={(value) => `${value.toFixed(1)} h`}
            onChange={(low, high) =>
              onChange({
                ...ranges,
                minImageableHours: low,
                maxImageableHours: high,
              })
            }
          />
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Pressable onPress={onReset} style={{ paddingVertical: 10, paddingHorizontal: 4 }}>
              <Text style={styles.muted}>Reset</Text>
            </Pressable>
            <Pressable onPress={onClose} style={{ paddingVertical: 10, paddingHorizontal: 4 }}>
              <Text style={styles.accent}>Done</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function PickerSheet({
  theme,
  visible,
  title,
  onClose,
  options,
}: {
  theme: "dark" | "night";
  visible: boolean;
  title: string;
  onClose: () => void;
  options: { id: string; label: string; selected: boolean; onPress: () => void }[];
}) {
  const styles = useThemeStyles(theme);
  const c = colors(theme);
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)" }} onPress={onClose} />
        <View
          style={{
            backgroundColor: c.bgRaised,
            borderTopLeftRadius: 18,
            borderTopRightRadius: 18,
            borderColor: c.line,
            borderWidth: 1,
            padding: 16,
            paddingBottom: 28,
            gap: 8,
            maxHeight: "70%",
          }}
        >
          <Text style={[styles.label, { marginBottom: 4 }]}>{title}</Text>
          {options.map((option) => (
            <Pressable
              key={option.id}
              onPress={option.onPress}
              style={[
                styles.card,
                option.selected ? { borderColor: c.accent } : null,
                { paddingVertical: 12 },
              ]}
            >
              <Text style={[styles.body, option.selected ? styles.accent : null]}>{option.label}</Text>
            </Pressable>
          ))}
          <Pressable onPress={onClose} style={{ alignItems: "center", paddingVertical: 10 }}>
            <Text style={styles.muted}>Close</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function SettingsGlyph({ color }: { color: string }) {
  return (
    <View style={{ width: 18, height: 14, justifyContent: "space-between" }}>
      <View style={{ height: 2, borderRadius: 1, backgroundColor: color, width: "100%" }} />
      <View style={{ height: 2, borderRadius: 1, backgroundColor: color, width: "70%", alignSelf: "flex-end" }} />
      <View style={{ height: 2, borderRadius: 1, backgroundColor: color, width: "85%" }} />
    </View>
  );
}

function SearchGlyph({ color }: { color: string }) {
  return (
    <View style={{ width: 16, height: 16, alignItems: "center", justifyContent: "center" }}>
      <View
        style={{
          width: 10,
          height: 10,
          borderRadius: 5,
          borderWidth: 1.7,
          borderColor: color,
        }}
      />
      <View
        style={{
          position: "absolute",
          right: 1,
          bottom: 1,
          width: 6,
          height: 1.7,
          backgroundColor: color,
          transform: [{ rotate: "45deg" }],
        }}
      />
    </View>
  );
}

function formatDayLong(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match?.[1] || !match[2] || !match[3]) return iso;
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const month = months[Number(match[2]) - 1] ?? match[2];
  return `${Number(match[3])} ${month} ${match[1]}`;
}

const REDUCERS: { value: number; label: string }[] = [
  { value: 1, label: "1.0× flattener or none" },
  { value: 0.8, label: "0.8× reducer" },
  { value: 0.75, label: "0.75× reducer" },
  { value: 0.63, label: "0.63× reducer" },
  { value: 2, label: "2× Barlow" },
];

function trimGear(name: string | undefined): string | undefined {
  if (!name) return undefined;
  return name.replace(/^(Sky-Watcher|ZWO)\s+/, "");
}

function telescopeChipLabel(planner: Planner): string {
  if (planner.focalOverrideMm != null) return `${planner.focalOverrideMm} mm`;
  const name = trimGear(planner.telescope?.name) ?? "Choose scope…";
  if (!planner.telescope) return name;
  if (planner.optics) return `${name} · ${Math.round(planner.optics.focalLengthMm)} mm`;
  const focalMm = planner.telescope.smart
    ? (planner.smartMode?.focalLengthMm ?? planner.telescope.focalLengthMm)
    : effectiveFocalLengthMm(planner.telescope, planner.reducer);
  return `${name} · ${Math.round(focalMm)} mm`;
}

function flattenerChipLabel(planner: Planner): string {
  if (planner.telescope?.smart) return "Built-in optics";
  return REDUCERS.find((item) => item.value === planner.reducer)?.label ?? `${planner.reducer}×`;
}

function cameraChipLabel(planner: Planner): string {
  const name = trimGear(planner.camera?.name) ?? "Choose camera…";
  if (!planner.camera) return name;
  if (planner.filterIds.length <= 1) return name;
  return `${name} · ${planner.filterIds.length} filters`;
}

function TonightWeatherLine({
  theme,
  latitude,
  longitude,
  timezone,
  date,
  bortle,
  bortleLoading,
}: {
  theme: "dark" | "night";
  latitude: number;
  longitude: number;
  timezone: string;
  date: string;
  bortle: number;
  bortleLoading: boolean;
}) {
  const styles = useThemeStyles(theme);
  const [line, setLine] = useState("Sky cover loading…");

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const weather = await fetchWeather(latitude, longitude, timezone);
        if (cancelled) return;
        const hours = (weather.hours ?? []) as ForecastHour[];
        const endDate = addDaysIso(date, 1);
        const summary = summarizeForecast(hoursBetween(hours, `${date}T17:00`, `${endDate}T06:00`));
        if (!summary.best) {
          setLine("Sky cover unavailable");
          return;
        }
        setLine(`${skyCoverLabel(summary.cover)}, mean cloud ${Math.round(summary.meanCloud)}%`);
      } catch {
        if (!cancelled) setLine("Sky cover unavailable");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [latitude, longitude, timezone, date]);

  const c = colors(theme);
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
      <Text style={{ color: c.muted, fontSize: 13, lineHeight: 18 }}>{line}</Text>
      <Text style={{ color: c.faint, fontSize: 13 }}>·</Text>
      <Text style={{ color: c.muted, fontSize: 13, lineHeight: 18 }}>
        {bortleLoading ? "Bortle…" : `Bortle ${bortle}`}
      </Text>
    </View>
  );
}
