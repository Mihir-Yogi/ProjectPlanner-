"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { useAppPreferences } from "./app-preferences";

type NewProjectLinkProps = Omit<ComponentProps<typeof Link>, "href"> & {
  guidedDiscoveryEnabled?: boolean;
};

export function NewProjectLink({
  guidedDiscoveryEnabled = true,
  ...props
}: NewProjectLinkProps) {
  const { preferences } = useAppPreferences();
  const href =
    preferences.projectStart === "capture" || !guidedDiscoveryEnabled
      ? "/projects/new"
      : "/projects/new/discovery";

  return <Link {...props} href={href} />;
}
