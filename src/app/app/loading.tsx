import { FounderOrbitLoader, KodaWordmarkReveal } from "@/components/motion/KodaLoaders";

export default function AppWorkspaceLoading() {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center gap-6 px-6">
      <FounderOrbitLoader size="md" tone="light" />
      <KodaWordmarkReveal
        tone="light"
        size="md"
        loop
        label="LOADING STUDIO WORKSPACE"
      />
    </div>
  );
}
