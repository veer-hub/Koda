"use client";

import { useRef } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface MagneticBaseProps {
  children: React.ReactNode;
  className?: string;
  strength?: number;
  cursorLabel?: string;
}

interface MagneticButtonProps extends MagneticBaseProps {
  href?: string;
  onClick?: () => void;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
}

export function MagneticButton({
  children,
  className,
  strength = 0.24,
  cursorLabel,
  href,
  onClick,
  type = "button",
  disabled,
}: MagneticButtonProps) {
  const elRef = useRef<HTMLDivElement>(null);

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (typeof window !== "undefined" && !window.matchMedia("(pointer: fine)").matches) return;
    const node = elRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    node.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
  };

  const handleLeave = () => {
    const node = elRef.current;
    if (!node) return;
    node.style.transform = "translate3d(0px, 0px, 0)";
  };

  return (
    <div
      ref={elRef}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      data-cursor={cursorLabel}
      className="inline-block transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
    >
      {href ? (
        <Link href={href} className={cn("koda-press inline-flex items-center", className)}>
          {children}
        </Link>
      ) : (
        <button
          type={type}
          disabled={disabled}
          onClick={onClick}
          className={cn("koda-press inline-flex items-center cursor-pointer", className)}
        >
          {children}
        </button>
      )}
    </div>
  );
}
