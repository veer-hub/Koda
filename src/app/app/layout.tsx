"use client";

import { KodaProvider } from "@/context/KodaContext";
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";

export default function AppWorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <KodaProvider>
      <WorkspaceShell>{children}</WorkspaceShell>
    </KodaProvider>
  );
}
