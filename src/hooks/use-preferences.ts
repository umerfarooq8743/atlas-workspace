"use client";

import { useSyncExternalStore } from "react";
import {
  getPreferences,
  getServerPreferences,
  setPreferences,
  subscribePreferences,
  type Preferences,
} from "@/lib/storage/preferences";

export function usePreferences(): [Preferences, typeof setPreferences] {
  const prefs = useSyncExternalStore(subscribePreferences, getPreferences, getServerPreferences);
  return [prefs, setPreferences];
}
