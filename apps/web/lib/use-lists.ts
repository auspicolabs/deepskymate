"use client";

import { useCallback, useEffect, useState } from "react";
import { getBrowserSupabase, isSupabaseBrowserConfigured } from "@/lib/supabase-browser";

export type WebList = {
  id: string;
  name: string;
  createdAt: string;
  items: { objectId: string; notes?: string; sortOrder?: number }[];
};

type ListsState = {
  favorites: string[];
  lists: WebList[];
};

const KEY = "dss-planner.lists.v1";

const EMPTY: ListsState = { favorites: [], lists: [] };

export function useLists() {
  const [state, setState] = useState<ListsState>(EMPTY);
  const [ready, setReady] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  useEffect(() => {
    setState(loadLists());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    window.localStorage.setItem(KEY, JSON.stringify(state));
  }, [ready, state]);

  const syncNow = useCallback(async () => {
    if (!isSupabaseBrowserConfigured()) {
      setSyncError("Supabase is not configured.");
      return;
    }
    const supabase = getBrowserSupabase();
    if (!supabase) return;
    setSyncing(true);
    setSyncError(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData.session?.user.id;
      if (!userId) {
        setSyncError("Sign in to sync target lists.");
        return;
      }

      const current = loadLists();
      const { data: remoteFavorites } = await supabase.from("saved_targets").select("object_id").eq("user_id", userId);
      const remoteFavIds = (remoteFavorites ?? []).map((row) => row.object_id as string);
      const mergedFavorites = Array.from(new Set([...current.favorites, ...remoteFavIds]));

      for (const objectId of mergedFavorites) {
        await supabase.from("saved_targets").upsert(
          { user_id: userId, object_id: objectId, notes: "" },
          { onConflict: "user_id,object_id" },
        );
      }

      const localOnly = current.lists.filter((list) => !list.id.startsWith("sb-"));
      for (const list of localOnly) {
        const { data: created } = await supabase
          .from("target_lists")
          .insert({ user_id: userId, name: list.name })
          .select("id,created_at")
          .single();
        if (!created) continue;
        for (const [index, item] of list.items.entries()) {
          await supabase.from("target_list_items").insert({
            list_id: created.id,
            object_id: item.objectId,
            notes: item.notes ?? "",
            sort_order: item.sortOrder ?? index,
          });
        }
      }

      const { data: refreshed } = await supabase
        .from("target_lists")
        .select("id,name,created_at,target_list_items(object_id,notes,sort_order)")
        .eq("user_id", userId);

      const lists: WebList[] = (refreshed ?? []).map((row) => ({
        id: `sb-${row.id}`,
        name: row.name as string,
        createdAt: row.created_at as string,
        items: ((row.target_list_items as { object_id: string; notes: string; sort_order: number }[] | null) ?? []).map(
          (item) => ({
            objectId: item.object_id,
            notes: item.notes ?? "",
            sortOrder: item.sort_order ?? 0,
          }),
        ),
      }));

      setState({ favorites: mergedFavorites, lists });
    } catch (error) {
      setSyncError(error instanceof Error ? error.message : "Sync failed.");
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    if (!ready || !isSupabaseBrowserConfigured()) return;
    const supabase = getBrowserSupabase();
    if (!supabase) return;
    let cancelled = false;
    void supabase.auth.getSession().then(({ data }) => {
      if (!cancelled && data.session?.user) void syncNow();
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (cancelled) return;
      if (event === "SIGNED_IN" && session?.user) void syncNow();
    });
    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, [ready, syncNow]);

  const toggleFavorite = useCallback((objectId: string) => {
    setState((current) => ({
      ...current,
      favorites: current.favorites.includes(objectId)
        ? current.favorites.filter((id) => id !== objectId)
        : [...current.favorites, objectId],
    }));
  }, []);

  const createList = useCallback((name: string): string | null => {
    const trimmed = name.trim();
    if (!trimmed) return null;
    const id = `list-${Date.now().toString(36)}`;
    setState((current) => ({
      ...current,
      lists: [...current.lists, { id, name: trimmed, createdAt: new Date().toISOString(), items: [] }],
    }));
    return id;
  }, []);

  const addToList = useCallback((listId: string, objectId: string) => {
    setState((current) => ({
      ...current,
      lists: current.lists.map((list) => {
        if (list.id !== listId) return list;
        if (list.items.some((item) => item.objectId === objectId)) return list;
        return { ...list, items: [...list.items, { objectId }] };
      }),
    }));
  }, []);

  const removeFromList = useCallback((listId: string, objectId: string) => {
    setState((current) => ({
      ...current,
      lists: current.lists.map((list) =>
        list.id === listId
          ? { ...list, items: list.items.filter((item) => item.objectId !== objectId) }
          : list,
      ),
    }));
  }, []);

  const deleteList = useCallback((listId: string) => {
    setState((current) => ({
      ...current,
      lists: current.lists.filter((list) => list.id !== listId),
    }));
  }, []);

  const renameList = useCallback((listId: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setState((current) => ({
      ...current,
      lists: current.lists.map((list) => (list.id === listId ? { ...list, name: trimmed } : list)),
    }));
  }, []);

  return {
    favorites: state.favorites,
    lists: state.lists,
    ready,
    syncing,
    syncError,
    syncNow,
    toggleFavorite,
    createList,
    addToList,
    removeFromList,
    deleteList,
    renameList,
  };
}

function loadLists(): ListsState {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<ListsState>;
    return {
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites.filter((id) => typeof id === "string") : [],
      lists: Array.isArray(parsed.lists)
        ? parsed.lists.filter(
            (list): list is WebList =>
              !!list &&
              typeof list.id === "string" &&
              typeof list.name === "string" &&
              Array.isArray(list.items),
          )
        : [],
    };
  } catch {
    return EMPTY;
  }
}
