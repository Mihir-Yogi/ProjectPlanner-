import { WorkspaceShell } from "@/components/workspace-shell";
import { SettingsPanel } from "./settings-panel";

export default function SettingsPage() {
  return (
    <WorkspaceShell activePage="settings">
      <SettingsPanel />
    </WorkspaceShell>
  );
}
