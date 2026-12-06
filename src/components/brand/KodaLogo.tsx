"use client";

import Image from "next/image";
import { BRAND } from "@/config/brand";
import { cn } from "@/lib/utils";

interface KodaLogoProps {
  variant?: "mark" | "mark-with-name" | "lockup";
  tone?: "dark" | "light";
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function KodaLogo({
  variant = "mark-with-name",
  tone = "light",
  size = "md",
  className,
}: KodaLogoProps) {
  const markSize =
    size === "sm" ? "h-7 w-7" : size === "lg" ? "h-11 w-11" : "h-8 w-8";
  const textSize =
    size === "sm" ? "text-[17px]" : size === "lg" ? "text-[24px]" : "text-[19px]";
  const lockupPx = size === "sm" ? 56 : size === "lg" ? 112 : 80;
  const markPx = size === "sm" ? 28 : size === "lg" ? 44 : 32;

  if (variant === "lockup") {
    return (
      <div
        className={cn(
          "inline-flex items-center justify-center overflow-hidden rounded-2xl bg-[#132b2c] ring-1 ring-[#1e2421]/15 shadow-sm",
          size === "sm" ? "h-14 w-14" : size === "lg" ? "h-28 w-28" : "h-20 w-20",
          className
        )}
      >
        <Image
          src={BRAND.logoFull}
          alt={`${BRAND.name} logo`}
          width={lockupPx}
          height={lockupPx}
          className="h-full w-full object-cover select-none"
          draggable={false}
        />
      </div>
    );
  }

  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <span
        className={cn(
          "relative shrink-0 overflow-hidden rounded-[9px] bg-[#0d1414] ring-1",
          tone === "dark" ? "ring-[#f8f4ec]/20" : "ring-[#1e2421]/18",
          markSize
        )}
      >
        <Image
          src={BRAND.logoMark}
          alt={`${BRAND.name} emblem`}
          width={markPx}
          height={markPx}
          className="h-full w-full object-cover"
          draggable={false}
        />
      </span>
      {variant === "mark-with-name" && (
        <span
          className={cn(
            "font-sans font-medium tracking-[-0.04em] lowercase leading-none",
            textSize,
            tone === "dark" ? "text-[#f8f4ec]" : "text-[#1e2421]"
          )}
        >
          {BRAND.name}
        </span>
      )}
    </span>
  );
}
