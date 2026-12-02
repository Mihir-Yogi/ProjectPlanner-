export type ThemePreference = "system" | "light" | "dark";
export type ProjectStartPreference = "discovery" | "capture";
export type QuestionLanguage = "english" | "hindi" | "gujarati";

export type AppPreferences = {
  theme: ThemePreference;
  projectStart: ProjectStartPreference;
  questionLanguage: QuestionLanguage;
};

export const DEFAULT_APP_PREFERENCES: AppPreferences = {
  theme: "system",
  projectStart: "discovery",
  questionLanguage: "english",
};

export const PREFERENCES_CHANGED_EVENT = "project-planner:preferences-changed";

const STORAGE_KEY = "project-planner.preferences.v1";
const DEFAULT_SNAPSHOT = JSON.stringify(DEFAULT_APP_PREFERENCES);
const STORAGE_ERROR_SNAPSHOT = "__project-planner-storage-unavailable__";

export type AppPreferencesState = {
  preferences: AppPreferences;
  error: string;
};

function isThemePreference(value: unknown): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

function isProjectStartPreference(
  value: unknown,
): value is ProjectStartPreference {
  return value === "discovery" || value === "capture";
}

export function isQuestionLanguage(value: unknown): value is QuestionLanguage {
  return value === "english" || value === "hindi" || value === "gujarati";
}

export function getAppPreferencesSnapshot() {
  if (typeof window === "undefined") {
    return DEFAULT_SNAPSHOT;
  }

  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? DEFAULT_SNAPSHOT;
  } catch {
    return STORAGE_ERROR_SNAPSHOT;
  }
}

export function getServerAppPreferencesSnapshot() {
  return DEFAULT_SNAPSHOT;
}

export function parseAppPreferencesSnapshot(
  snapshot: string,
): AppPreferencesState {
  if (snapshot === STORAGE_ERROR_SNAPSHOT) {
    return {
      preferences: DEFAULT_APP_PREFERENCES,
      error: "Browser storage is unavailable for settings.",
    };
  }

  try {
    const parsed: unknown = JSON.parse(snapshot);
    if (typeof parsed !== "object" || parsed === null) {
      throw new Error("Invalid preference data.");
    }

    const value = parsed as Record<string, unknown>;
    const questionLanguage = value.questionLanguage ?? "english";
    if (
      !isThemePreference(value.theme) ||
      !isProjectStartPreference(value.projectStart) ||
      !isQuestionLanguage(questionLanguage)
    ) {
      throw new Error("Invalid preference data.");
    }

    return {
      preferences: {
        theme: value.theme,
        projectStart: value.projectStart,
        questionLanguage,
      },
      error: "",
    };
  } catch {
    return {
      preferences: DEFAULT_APP_PREFERENCES,
      error: "Saved settings could not be read. Default settings are active.",
    };
  }
}

export function subscribeToAppPreferences(onChange: () => void) {
  if (typeof window === "undefined") {
    return () => {};
  }

  window.addEventListener(PREFERENCES_CHANGED_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(PREFERENCES_CHANGED_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function saveAppPreferences(preferences: AppPreferences) {
  if (typeof window === "undefined") {
    throw new Error("Settings can only be saved in a browser.");
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
  } catch {
    throw new Error("Settings could not be saved in browser storage.");
  }

  window.dispatchEvent(new Event(PREFERENCES_CHANGED_EVENT));
}
