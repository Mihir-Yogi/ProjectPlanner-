"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { useAppPreferences } from "./app-preferences";
import { useGuidedDiscoveryEnabled } from "./workspace-settings-context";

type NewProjectLinkProps = Omit<ComponentProps<typeof Link>, "href">;

export function NewProjectLink(props: NewProjectLinkProps) {
  const { preferences } = useAppPreferences();
  const guidedDiscoveryEnabled = useGuidedDiscoveryEnabled();
  const href =
    preferences.projectStart === "capture" || !guidedDiscoveryEnabled
      ? "/projects/new"
      : "/projects/new/discovery";

  return <Link {...props} href={href} />;
}
