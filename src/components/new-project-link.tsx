"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { useAppPreferences } from "./app-preferences";

type NewProjectLinkProps = Omit<ComponentProps<typeof Link>, "href">;

export function NewProjectLink(props: NewProjectLinkProps) {
  const { preferences } = useAppPreferences();
  const href =
    preferences.projectStart === "capture"
      ? "/projects/new"
      : "/projects/new/discovery";

  return <Link {...props} href={href} />;
}
