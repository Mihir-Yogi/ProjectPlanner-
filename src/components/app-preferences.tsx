"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  getAppPreferencesSnapshot,
  getServerAppPreferencesSnapshot,
  parseAppPreferencesSnapshot,
  subscribeToAppPreferences,
} from "@/lib/app-preferences";

export function useAppPreferences() {
  const snapshot = useSyncExternalStore(
    subscribeToAppPreferences,
    getAppPreferencesSnapshot,
    getServerAppPreferencesSnapshot,
  );

  return parseAppPreferencesSnapshot(snapshot);
}

export function AppThemeSync() {
  const { preferences } = useAppPreferences();

  useEffect(() => {
    document.documentElement.dataset.theme = preferences.theme;
  }, [preferences.theme]);

  return null;
}
