"use client";

import { createContext, useContext, type ReactNode } from "react";

const GuidedDiscoveryContext = createContext(true);

export function WorkspaceSettingsProvider({
  guidedDiscoveryEnabled,
  children,
}: {
  guidedDiscoveryEnabled: boolean;
  children: ReactNode;
}) {
  return (
    <GuidedDiscoveryContext.Provider value={guidedDiscoveryEnabled}>
      {children}
    </GuidedDiscoveryContext.Provider>
  );
}

export function useGuidedDiscoveryEnabled() {
  return useContext(GuidedDiscoveryContext);
}
