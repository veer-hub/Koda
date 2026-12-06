import { KodaWordmarkReveal } from "@/components/motion/KodaLoaders";

export default function RootLoading() {
  return (
    <div className="min-h-screen bg-[#f8f4ec] text-[#1e2421] flex items-center justify-center px-6">
      <KodaWordmarkReveal
        tone="light"
        loop
        label="PREPARING WORKSPACE"
        sublabel="Loading founder intelligence..."
      />
    </div>
  );
}
