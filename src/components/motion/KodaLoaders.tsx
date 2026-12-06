"use client";

import { useId } from "react";
import { motion } from "motion/react";

type LoaderTone = "light" | "dark";

interface BaseLoaderProps {
  className?: string;
  tone?: LoaderTone;
  label?: string;
  sublabel?: string;
}

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

export const LOADER_CYCLE_MS = {
  founderOrbit: 2600,
  wordmarkReveal: 1800,
  organicMorph: 2800,
  connectionBuilder: 2600,
  unfoldingLetter: 2800,
  researchScanner: 2400,
  discoveryPath: 2800,
  sculpturalSpinnerSm: 1150,
  sculpturalSpinnerLg: 2600,
} as const;

export async function waitForFullAnimationCycle(
  startedAt: number,
  cycleMs: number
): Promise<void> {
  if (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    return;
  }
  const remaining = cycleMs - (Date.now() - startedAt);
  if (remaining > 0) {
    await new Promise((resolve) => window.setTimeout(resolve, remaining));
  }
}

/**
 * 1. Founder Orbit
 * Small terracotta, sage and teal spheres orbit a central KODA symbol,
 * gradually connecting with thin lines.
 */
export function FounderOrbitLoader({
  className = "",
  tone = "light",
  label,
  sublabel,
  size = "md",
}: BaseLoaderProps & { size?: "sm" | "md" | "lg" }) {
  const uid = useId().replace(/:/g, "");
  const dim = size === "lg" ? 196 : size === "sm" ? 116 : 156;
  const lineColor = tone === "dark" ? "rgba(248,244,236,0.22)" : "rgba(19,43,44,0.16)";
  const linkColor = tone === "dark" ? "#e79d83" : "#1f5e5b";
  const textPrimary = tone === "dark" ? "text-[#f8f4ec]" : "text-[#1e2421]";
  const textSecondary = tone === "dark" ? "text-[#a8bba3]" : "text-[#4e5852]";

  return (
    <div className={`flex flex-col items-center justify-center text-center gap-3 ${className}`}>
      <div
        className="relative flex items-center justify-center"
        style={{ width: dim, height: dim }}
        role="status"
        aria-label={label ?? "Discovering founders"}
      >
        <svg viewBox="0 0 180 180" className="absolute inset-0 h-full w-full overflow-visible">
          <defs>
            <radialGradient id={`terracotta-${uid}`} cx="32%" cy="28%" r="70%">
              <stop offset="0%" stopColor="#f3b69e" />
              <stop offset="55%" stopColor="#c65d3b" />
              <stop offset="100%" stopColor="#7f321b" />
            </radialGradient>
            <radialGradient id={`sage-${uid}`} cx="32%" cy="28%" r="70%">
              <stop offset="0%" stopColor="#edf3ea" />
              <stop offset="60%" stopColor="#a8bba3" />
              <stop offset="100%" stopColor="#5d725b" />
            </radialGradient>
            <radialGradient id={`teal-${uid}`} cx="32%" cy="28%" r="70%">
              <stop offset="0%" stopColor="#5ca8a2" />
              <stop offset="55%" stopColor="#1f5e5b" />
              <stop offset="100%" stopColor="#0f2f2e" />
            </radialGradient>
          </defs>

          {/* Outer hairline constellation rings */}
          <circle cx="90" cy="90" r="72" fill="none" stroke={lineColor} strokeWidth="1" />
          <circle
            cx="90"
            cy="90"
            r="52"
            fill="none"
            stroke={lineColor}
            strokeWidth="1"
            strokeDasharray="3 5"
          />
          <circle cx="90" cy="90" r="34" fill="none" stroke={lineColor} strokeWidth="0.9" />

          {/* Orbit Ring 1 (CW) + Connecting Spoke Lines + 3 Spheres */}
          <g style={{ transformOrigin: "90px 90px", animation: "kodaOrbitCW 9s linear infinite" }}>
            <line
              x1="90"
              y1="90"
              x2="90"
              y2="18"
              stroke={linkColor}
              strokeWidth="1.15"
              strokeDasharray="38"
              style={{ animation: "kodaOrbitLinePulse 2.6s ease-in-out infinite" }}
            />
            <line
              x1="90"
              y1="90"
              x2="152"
              y2="126"
              stroke={linkColor}
              strokeWidth="1.05"
              strokeDasharray="38"
              style={{ animation: "kodaOrbitLinePulse 2.6s ease-in-out 0.8s infinite" }}
            />
            <line
              x1="90"
              y1="18"
              x2="152"
              y2="126"
              stroke={lineColor}
              strokeWidth="0.9"
              strokeDasharray="3 4"
            />
            <circle cx="90" cy="18" r="6.5" fill={`url(#terracotta-${uid})`} />
            <circle cx="152" cy="126" r="5.5" fill={`url(#sage-${uid})`} />
            <circle cx="28" cy="126" r="5" fill={`url(#teal-${uid})`} />
          </g>

          {/* Orbit Ring 2 (CCW) */}
          <g style={{ transformOrigin: "90px 90px", animation: "kodaOrbitCCW 13s linear infinite" }}>
            <line
              x1="90"
              y1="90"
              x2="142"
              y2="90"
              stroke={linkColor}
              strokeWidth="1"
              strokeDasharray="38"
              style={{ animation: "kodaOrbitLinePulse 2.6s ease-in-out 0.4s infinite" }}
            />
            <line
              x1="90"
              y1="90"
              x2="52"
              y2="54"
              stroke={linkColor}
              strokeWidth="1"
              strokeDasharray="38"
              style={{ animation: "kodaOrbitLinePulse 2.6s ease-in-out 1.2s infinite" }}
            />
            <circle cx="142" cy="90" r="5.2" fill={`url(#teal-${uid})`} />
            <circle cx="52" cy="54" r="4.6" fill={`url(#terracotta-${uid})`} />
          </g>

          {/* Inner Ring 3 (CW faster) */}
          <g style={{ transformOrigin: "90px 90px", animation: "kodaOrbitCW 6.2s linear infinite" }}>
            <line
              x1="90"
              y1="90"
              x2="90"
              y2="124"
              stroke={linkColor}
              strokeWidth="1"
              strokeDasharray="38"
              style={{ animation: "kodaOrbitLinePulse 2.6s ease-in-out 0.2s infinite" }}
            />
            <circle cx="90" cy="124" r="4.2" fill={`url(#sage-${uid})`} />
          </g>
        </svg>

        {/* Central KODA Core Crest */}
        <motion.div
          animate={{ scale: [1, 1.06, 1] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
          className={`relative z-10 flex h-11 w-11 items-center justify-center rounded-2xl border shadow-md ${
            tone === "dark"
              ? "border-[#f8f4ec]/20 bg-[#1b3a3b] text-[#f8f4ec]"
              : "border-[#132b2c]/15 bg-[#132b2c] text-[#f8f4ec]"
          }`}
        >
          <span className="font-mono-hud text-[11px] font-semibold tracking-[0.14em]">K</span>
          <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-[#c65d3b] ring-2 ring-[#f8f4ec]" />
        </motion.div>
      </div>

      {(label || sublabel) && (
        <div className="space-y-0.5 max-w-sm">
          {label && <div className={`text-[14px] font-medium ${textPrimary}`}>{label}</div>}
          {sublabel && <p className={`text-[12px] leading-relaxed ${textSecondary}`}>{sublabel}</p>}
        </div>
      )}
    </div>
  );
}

/**
 * 2. KODA Wordmark Reveal
 * The letters K-O-D-A appear one at a time, with a subtle sliding and masking effect.
 */
export function KodaWordmarkReveal({
  className = "",
  tone = "light",
  label,
  sublabel,
  loop = false,
  size = "lg",
}: BaseLoaderProps & { loop?: boolean; size?: "md" | "lg" }) {
  const letters = ["K", "O", "D", "A"];
  const textColor = tone === "dark" ? "text-[#f8f4ec]" : "text-[#132b2c]";
  const subColor = tone === "dark" ? "text-[#a8bba3]" : "text-[#4e5852]";
  const sizeClass =
    size === "md"
      ? "text-[26px] sm:text-[32px] tracking-[0.18em]"
      : "text-[34px] sm:text-[42px] tracking-[0.22em]";

  return (
    <div className={`flex flex-col items-center justify-center gap-3 ${className}`} role="status">
      <div className="relative inline-flex flex-col items-center">
        <div className={`flex items-baseline font-semibold ${sizeClass} ${textColor}`}>
          {letters.map((char, idx) => (
            <span key={char} className="relative inline-block overflow-hidden px-[2px] py-[1px]">
              <motion.span
                className="inline-block will-change-transform"
                initial={{ y: "110%", opacity: 0 }}
                animate={
                  loop
                    ? {
                        y: ["110%", "0%", "0%", "-105%"],
                        opacity: [0, 1, 1, 0],
                      }
                    : { y: "0%", opacity: 1 }
                }
                transition={
                  loop
                    ? {
                        duration: 2.2,
                        delay: idx * 0.11,
                        times: [0, 0.28, 0.78, 1],
                        repeat: Infinity,
                        repeatDelay: 0.35,
                        ease: EASE_OUT,
                      }
                    : {
                        duration: 0.55,
                        delay: idx * 0.09,
                        ease: EASE_OUT,
                      }
                }
              >
                {char}
              </motion.span>
            </span>
          ))}
          <span className="relative inline-block overflow-hidden pl-0.5">
            <motion.span
              className="inline-block h-2 w-2 rounded-full bg-[#c65d3b] mb-1"
              initial={{ scale: 0, opacity: 0 }}
              animate={
                loop
                  ? { scale: [0, 1, 1, 0], opacity: [0, 1, 1, 0] }
                  : { scale: 1, opacity: 1 }
              }
              transition={
                loop
                  ? {
                      duration: 2.2,
                      delay: 0.48,
                      times: [0, 0.25, 0.78, 1],
                      repeat: Infinity,
                      repeatDelay: 0.35,
                      ease: EASE_OUT,
                    }
                  : { duration: 0.4, delay: 0.38, ease: EASE_OUT }
              }
            />
          </span>
        </div>

        <motion.div
          className="mt-1.5 h-[2px] w-full origin-left rounded-full bg-gradient-to-r from-[#c65d3b] via-[#1f5e5b] to-transparent"
          initial={{ scaleX: 0, opacity: 0.4 }}
          animate={
            loop
              ? { scaleX: [0, 1, 1, 0], opacity: [0.3, 1, 1, 0] }
              : { scaleX: 1, opacity: 1 }
          }
          transition={
            loop
              ? {
                  duration: 2.2,
                  delay: 0.18,
                  times: [0, 0.4, 0.8, 1],
                  repeat: Infinity,
                  repeatDelay: 0.35,
                  ease: EASE_OUT,
                }
              : { duration: 0.65, delay: 0.25, ease: EASE_OUT }
          }
        />
      </div>

      {(label || sublabel) && (
        <div className="space-y-0.5 text-center">
          {label && (
            <div className={`font-mono-hud text-[11px] uppercase tracking-[0.2em] ${subColor}`}>
              {label}
            </div>
          )}
          {sublabel && <p className={`text-[12px] ${subColor}`}>{sublabel}</p>}
        </div>
      )}
    </div>
  );
}

/**
 * 3. Organic Morph
 * Soft clay-like forms continuously transform, merge and separate.
 * Ideal for Resume parsing, AI processing, and profile extraction.
 */
export function OrganicMorphLoader({
  className = "",
  tone = "light",
  label = "Extracting structured profile",
  sublabel,
}: BaseLoaderProps) {
  const uid = useId().replace(/:/g, "");
  const titleColor = tone === "dark" ? "text-[#f8f4ec]" : "text-[#1e2421]";
  const subColor = tone === "dark" ? "text-[#a8bba3]" : "text-[#4e5852]";

  return (
    <div
      className={`flex flex-col items-center justify-center text-center gap-3 ${className}`}
      role="status"
      aria-label={label}
    >
      <svg viewBox="0 0 220 110" className="w-[210px] h-[104px] overflow-visible">
        <defs>
          <filter id={`koda-goo-${uid}`}>
            <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
          <radialGradient id={`clay-terra-${uid}`} cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#eba58e" />
            <stop offset="65%" stopColor="#c65d3b" />
            <stop offset="100%" stopColor="#9d4224" />
          </radialGradient>
          <radialGradient id={`clay-teal-${uid}`} cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#4f9994" />
            <stop offset="65%" stopColor="#1f5e5b" />
            <stop offset="100%" stopColor="#132b2c" />
          </radialGradient>
        </defs>

        <g filter={`url(#koda-goo-${uid})`}>
          <circle
            cx="110"
            cy="55"
            r="22"
            fill={`url(#clay-terra-${uid})`}
            style={{
              transformBox: "fill-box",
              transformOrigin: "center",
              animation: "kodaGooBlob1 2.8s ease-in-out infinite",
            }}
          />
          <circle
            cx="84"
            cy="55"
            r="17"
            fill="#e79d83"
            style={{
              transformBox: "fill-box",
              transformOrigin: "center",
              animation: "kodaGooBlob2 2.7s ease-in-out infinite",
            }}
          />
          <circle
            cx="136"
            cy="54"
            r="16"
            fill={`url(#clay-teal-${uid})`}
            style={{
              transformBox: "fill-box",
              transformOrigin: "center",
              animation: "kodaGooBlob3 2.8s ease-in-out infinite",
            }}
          />
          <circle
            cx="102"
            cy="42"
            r="13"
            fill="#a8bba3"
            style={{
              transformBox: "fill-box",
              transformOrigin: "center",
              animation: "kodaGooBlob4 2.6s ease-in-out infinite",
            }}
          />
          <circle
            cx="118"
            cy="68"
            r="12"
            fill="#1f5e5b"
            style={{
              transformBox: "fill-box",
              transformOrigin: "center",
              animation: "kodaGooBlob5 2.75s ease-in-out infinite",
            }}
          />
        </g>
      </svg>

      <div className="space-y-0.5 max-w-md">
        {label && <div className={`text-[14px] font-medium ${titleColor}`}>{label}</div>}
        {sublabel && <p className={`text-[12px] leading-relaxed ${subColor}`}>{sublabel}</p>}
      </div>
    </div>
  );
}

/**
 * 4. Connection Builder
 * Scattered dots connect into a network, with a central node representing the candidate.
 */
export function ConnectionBuilderLoader({
  className = "",
  tone = "light",
  label = "Matching your profile with founders",
  sublabel,
}: BaseLoaderProps) {
  const titleColor = tone === "dark" ? "text-[#f8f4ec]" : "text-[#1e2421]";
  const subColor = tone === "dark" ? "text-[#a8bba3]" : "text-[#4e5852]";
  const strokeMain = tone === "dark" ? "#e79d83" : "#1f5e5b";
  const strokeCross = tone === "dark" ? "rgba(248,244,236,0.22)" : "rgba(19,43,44,0.18)";

  const outerNodes = [
    { x: 42, y: 30, delay: 0.04, color: "#1f5e5b" },
    { x: 112, y: 18, delay: 0.16, color: "#c65d3b" },
    { x: 182, y: 32, delay: 0.28, color: "#a8bba3" },
    { x: 204, y: 78, delay: 0.4, color: "#1f5e5b" },
    { x: 176, y: 122, delay: 0.52, color: "#c65d3b" },
    { x: 108, y: 132, delay: 0.64, color: "#132b2c" },
    { x: 44, y: 118, delay: 0.76, color: "#1f5e5b" },
    { x: 22, y: 74, delay: 0.88, color: "#a8bba3" },
  ];

  const crossLinks = [
    "M42 30 L112 18",
    "M112 18 L182 32",
    "M182 32 L204 78",
    "M176 122 L108 132",
    "M44 118 L22 74",
  ];

  return (
    <div
      className={`flex flex-col items-center justify-center text-center gap-3 ${className}`}
      role="status"
      aria-label={label}
    >
      <svg viewBox="0 0 226 150" className="w-[220px] h-[146px] overflow-visible">
        {/* Peripheral mesh cross-links */}
        {crossLinks.map((d, idx) => (
          <motion.path
            key={d}
            d={d}
            fill="none"
            stroke={strokeCross}
            strokeWidth="1"
            strokeDasharray="3 3"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 1, 1, 0], opacity: [0, 0.75, 0.75, 0] }}
            transition={{
              duration: 2.6,
              delay: 0.3 + idx * 0.14,
              times: [0, 0.35, 0.78, 1],
              repeat: Infinity,
              ease: EASE_OUT,
            }}
          />
        ))}

        {/* Candidate-to-founder spoke connections */}
        {outerNodes.map((node, idx) => (
          <g key={`node-${idx}`}>
            <motion.path
              d={`M113 75 L${node.x} ${node.y}`}
              fill="none"
              stroke={strokeMain}
              strokeWidth="1.25"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0.2 }}
              animate={{
                pathLength: [0, 1, 1, 0],
                opacity: [0.15, 0.85, 0.85, 0.15],
              }}
              transition={{
                duration: 2.6,
                delay: node.delay,
                times: [0, 0.3, 0.78, 1],
                repeat: Infinity,
                ease: EASE_OUT,
              }}
            />
            <motion.circle
              cx={node.x}
              cy={node.y}
              r="5.5"
              fill={tone === "dark" && node.color === "#132b2c" ? "#a8bba3" : node.color}
              animate={{ scale: [0.8, 1.25, 1, 0.8], opacity: [0.45, 1, 0.9, 0.45] }}
              transition={{
                duration: 2.6,
                delay: node.delay + 0.14,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            />
          </g>
        ))}

        {/* Central Candidate Node */}
        <motion.circle
          cx="113"
          cy="75"
          r="18"
          fill="none"
          stroke="#c65d3b"
          strokeWidth="1.2"
          animate={{ scale: [0.9, 1.35, 0.9], opacity: [0.65, 0.12, 0.65] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
        />
        <circle cx="113" cy="75" r="10.5" fill="#c65d3b" />
        <circle cx="113" cy="75" r="4" fill="#fdfbf7" />
      </svg>

      <div className="space-y-0.5 max-w-md">
        {label && <div className={`text-[14px] font-medium ${titleColor}`}>{label}</div>}
        {sublabel && <p className={`text-[12px] leading-relaxed ${subColor}`}>{sublabel}</p>}
      </div>
    </div>
  );
}

/**
 * 5. The Unfolding Letter
 * A paper envelope opens, a letter slides out and its lines appear progressively.
 */
export function UnfoldingLetterLoader({
  className = "",
  tone = "light",
  label = "Preparing evidence-grounded email",
  sublabel,
}: BaseLoaderProps) {
  const titleColor = tone === "dark" ? "text-[#f8f4ec]" : "text-[#1e2421]";
  const subColor = tone === "dark" ? "text-[#a8bba3]" : "text-[#4e5852]";

  const lineSpecs = [
    { y: 26, w: 62, color: "#c65d3b", delay: 0.45 },
    { y: 38, w: 78, color: "#132b2c", delay: 0.62 },
    { y: 48, w: 70, color: "#4e5852", delay: 0.78 },
    { y: 58, w: 52, color: "#1f5e5b", delay: 0.94 },
  ];

  return (
    <div
      className={`flex flex-col items-center justify-center text-center gap-3 ${className}`}
      role="status"
      aria-label={label}
    >
      <svg viewBox="0 0 180 144" className="w-[172px] h-[138px] overflow-visible">
        {/* Envelope back base */}
        <rect
          x="28"
          y="58"
          width="124"
          height="74"
          rx="10"
          fill="#dfd7c6"
          stroke="rgba(19,43,44,0.16)"
          strokeWidth="1.2"
        />

        {/* Hinged top flap */}
        <motion.path
          d="M28 62 L90 24 L152 62 Z"
          fill="#ebe4d5"
          stroke="rgba(19,43,44,0.16)"
          strokeWidth="1.2"
          style={{ transformOrigin: "90px 62px" }}
          animate={{ scaleY: [0.15, 1, 1, 0.15] }}
          transition={{
            duration: 2.8,
            times: [0, 0.22, 0.82, 1],
            repeat: Infinity,
            ease: EASE_OUT,
          }}
        />

        {/* Letter rising out of the pocket */}
        <motion.g
          animate={{ y: [26, -6, -6, 26], opacity: [0.3, 1, 1, 0.3] }}
          transition={{
            duration: 2.8,
            times: [0, 0.32, 0.82, 1],
            repeat: Infinity,
            ease: EASE_OUT,
          }}
        >
          <rect
            x="40"
            y="14"
            width="100"
            height="86"
            rx="6"
            fill="#fdfbf7"
            stroke="rgba(19,43,44,0.14)"
            strokeWidth="1.1"
          />
          {lineSpecs.map((ln) => (
            <motion.rect
              key={ln.y}
              x="51"
              y={ln.y}
              width={ln.w}
              height="4.2"
              rx="2.1"
              fill={ln.color}
              style={{ transformOrigin: "51px center" }}
              animate={{ scaleX: [0, 1, 1, 0], opacity: [0, 0.9, 0.9, 0] }}
              transition={{
                duration: 2.8,
                delay: ln.delay * 0.35,
                times: [0, 0.35, 0.8, 1],
                repeat: Infinity,
                ease: EASE_OUT,
              }}
            />
          ))}
        </motion.g>

        {/* Front envelope pocket folds */}
        <path
          d="M28 62 L90 100 L152 62 L152 122 C152 127.5 147.5 132 142 132 L38 132 C32.5 132 28 127.5 28 122 Z"
          fill="#f8f4ec"
          stroke="rgba(19,43,44,0.16)"
          strokeWidth="1.2"
        />
        <circle cx="90" cy="99" r="5" fill="#c65d3b" />
      </svg>

      <div className="space-y-0.5 max-w-md">
        {label && <div className={`text-[14px] font-medium ${titleColor}`}>{label}</div>}
        {sublabel && <p className={`text-[12px] leading-relaxed ${subColor}`}>{sublabel}</p>}
      </div>
    </div>
  );
}

/**
 * 6. Research Scanner
 * Concentric rings expand and scan through floating dots, highlighting potential matches.
 */
export function ResearchScannerLoader({
  className = "",
  tone = "light",
  label = "Scanning startup signals & founder profiles",
  sublabel,
}: BaseLoaderProps) {
  const uid = useId().replace(/:/g, "");
  const titleColor = tone === "dark" ? "text-[#f8f4ec]" : "text-[#1e2421]";
  const subColor = tone === "dark" ? "text-[#a8bba3]" : "text-[#4e5852]";
  const ringBorder = tone === "dark" ? "rgba(168,187,163,0.42)" : "rgba(31,94,91,0.34)";
  const guideStroke = tone === "dark" ? "rgba(248,244,236,0.12)" : "rgba(19,43,44,0.1)";

  const scanDots = [
    { cx: 52, cy: 48, highlight: true, delay: "0.2s" },
    { cx: 128, cy: 42, highlight: false, delay: "0.7s" },
    { cx: 142, cy: 108, highlight: true, delay: "1.1s" },
    { cx: 46, cy: 116, highlight: false, delay: "1.5s" },
    { cx: 112, cy: 138, highlight: true, delay: "1.9s" },
    { cx: 74, cy: 30, highlight: false, delay: "0.5s" },
  ];

  return (
    <div
      className={`flex flex-col items-center justify-center text-center gap-3 ${className}`}
      role="status"
      aria-label={label}
    >
      <div className="relative h-[156px] w-[156px] flex items-center justify-center">
        {/* Concentric expanding sonar rings */}
        {[0, 0.8, 1.6].map((delaySec) => (
          <span
            key={delaySec}
            className="absolute inset-1 rounded-full border"
            style={{
              borderColor: ringBorder,
              animation: `kodaScanRing 2.4s cubic-bezier(0.22, 1, 0.36, 1) ${delaySec}s infinite`,
            }}
          />
        ))}

        {/* Rotating radial sweep wedge */}
        <div
          className="absolute inset-2 rounded-full opacity-45"
          style={{
            background:
              tone === "dark"
                ? "conic-gradient(from 0deg, rgba(231,157,131,0.45), transparent 65deg)"
                : "conic-gradient(from 0deg, rgba(31,94,91,0.28), transparent 65deg)",
            animation: "kodaScanSweep 2.4s linear infinite",
          }}
        />

        <svg viewBox="0 0 180 180" className="relative z-10 h-full w-full overflow-visible">
          <defs>
            <radialGradient id={`scan-center-${uid}`} cx="35%" cy="35%" r="70%">
              <stop offset="0%" stopColor="#f3b69e" />
              <stop offset="100%" stopColor="#c65d3b" />
            </radialGradient>
          </defs>
          <circle cx="90" cy="90" r="66" fill="none" stroke={guideStroke} strokeWidth="1" />
          <circle cx="90" cy="90" r="38" fill="none" stroke={guideStroke} strokeWidth="1" />
          <line x1="20" y1="90" x2="160" y2="90" stroke={guideStroke} strokeWidth="0.8" />
          <line x1="90" y1="20" x2="90" y2="160" stroke={guideStroke} strokeWidth="0.8" />

          {scanDots.map((dot, idx) => (
            <g key={idx}>
              {dot.highlight && (
                <circle
                  cx={dot.cx}
                  cy={dot.cy}
                  r="8"
                  fill="rgba(198,93,59,0.22)"
                  style={{
                    transformBox: "fill-box",
                    transformOrigin: "center",
                    animation: `kodaDotFlare 2.4s ease-in-out ${dot.delay} infinite`,
                  }}
                />
              )}
              <circle
                cx={dot.cx}
                cy={dot.cy}
                r={dot.highlight ? "4.2" : "3"}
                fill={dot.highlight ? "#c65d3b" : tone === "dark" ? "#a8bba3" : "#1f5e5b"}
                style={{
                  transformBox: "fill-box",
                  transformOrigin: "center",
                  animation: `kodaDotFlare 2.4s ease-in-out ${dot.delay} infinite`,
                }}
              />
            </g>
          ))}

          <circle cx="90" cy="90" r="7.5" fill={`url(#scan-center-${uid})`} />
        </svg>
      </div>

      <div className="space-y-0.5 max-w-md">
        {label && <div className={`text-[14px] font-medium ${titleColor}`}>{label}</div>}
        {sublabel && <p className={`text-[12px] leading-relaxed ${subColor}`}>{sublabel}</p>}
      </div>
    </div>
  );
}

/**
 * 7. Discovery Path
 * A curved path draws itself, with milestones lighting up as each research stage completes.
 */
const DEFAULT_PATH_STAGES = ["Startups", "Roles", "Founders", "Patterns", "DNS / MX"];

export function DiscoveryPathLoader({
  className = "",
  tone = "light",
  label = "Running multi-stage discovery & verification",
  sublabel,
  stages = DEFAULT_PATH_STAGES,
}: BaseLoaderProps & { stages?: string[] }) {
  const titleColor = tone === "dark" ? "text-[#f8f4ec]" : "text-[#1e2421]";
  const subColor = tone === "dark" ? "text-[#a8bba3]" : "text-[#4e5852]";
  const trackColor = tone === "dark" ? "rgba(248,244,236,0.16)" : "rgba(19,43,44,0.14)";
  const activeStroke = tone === "dark" ? "#e79d83" : "#1f5e5b";
  const nodeIdleBg = tone === "dark" ? "#132b2c" : "#f8f4ec";

  const nodes = [
    { x: 46, y: 48, delay: 0.08 },
    { x: 153, y: 26, delay: 0.44 },
    { x: 260, y: 46, delay: 0.8 },
    { x: 367, y: 66, delay: 1.16 },
    { x: 474, y: 44, delay: 1.52 },
  ];

  const curveD =
    "M46 48 C 96 22, 110 22, 153 26 C 198 30, 215 44, 260 46 C 306 48, 322 68, 367 66 C 412 64, 434 46, 474 44";

  return (
    <div
      className={`flex flex-col items-center justify-center text-center gap-2.5 w-full ${className}`}
      role="status"
      aria-label={label}
    >
      <div className="w-full max-w-[540px]">
        <svg viewBox="0 0 520 88" className="w-full h-auto overflow-visible">
          <path
            d={curveD}
            fill="none"
            stroke={trackColor}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <motion.path
            d={curveD}
            fill="none"
            stroke={activeStroke}
            strokeWidth="2.8"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: [0, 1, 1, 0] }}
            transition={{
              duration: 2.8,
              times: [0, 0.72, 0.9, 1],
              repeat: Infinity,
              ease: EASE_OUT,
            }}
          />

          {nodes.map((pt, idx) => (
            <g key={pt.x}>
              <circle
                cx={pt.x}
                cy={pt.y}
                r="8"
                fill={nodeIdleBg}
                stroke={trackColor}
                strokeWidth="1.5"
              />
              <motion.circle
                cx={pt.x}
                cy={pt.y}
                r="13"
                fill="none"
                stroke="#c65d3b"
                strokeWidth="1.2"
                animate={{ scale: [0.7, 1.3, 0.7], opacity: [0, 0.85, 0] }}
                transition={{
                  duration: 2.8,
                  delay: pt.delay,
                  repeat: Infinity,
                  ease: "easeOut",
                }}
              />
              <motion.circle
                cx={pt.x}
                cy={pt.y}
                r="5.5"
                fill="#c65d3b"
                animate={{ scale: [0.35, 1.05, 1, 0.35], opacity: [0.25, 1, 1, 0.25] }}
                transition={{
                  duration: 2.8,
                  delay: pt.delay,
                  times: [0, 0.25, 0.85, 1],
                  repeat: Infinity,
                  ease: EASE_OUT,
                }}
              />
              <text
                x={pt.x}
                y={pt.y + 24}
                textAnchor="middle"
                className="font-mono-hud"
                fontSize="9.5"
                fill={tone === "dark" ? "#dce5d8" : "#4e5852"}
              >
                {stages[idx] ?? `Stage ${idx + 1}`}
              </text>
            </g>
          ))}
        </svg>
      </div>

      <div className="space-y-0.5">
        {label && <div className={`text-[13.5px] font-medium ${titleColor}`}>{label}</div>}
        {sublabel && <p className={`text-[11.5px] ${subColor}`}>{sublabel}</p>}
      </div>
    </div>
  );
}

/**
 * 8. Sculptural Spinner
 * A three-dimensional ring slowly rotates, with changing lighting and soft shadows.
 * Supports `size="sm"` inline inside buttons as well as `md`/`lg` modal/card states.
 */
export function SculpturalSpinner({
  className = "",
  size = "md",
  label,
}: {
  className?: string;
  size?: "sm" | "md" | "lg";
  label?: string;
}) {
  if (size === "sm") {
    return (
      <span
        className={`relative inline-flex h-4 w-4 items-center justify-center shrink-0 ${className}`}
        role="status"
        aria-label={label ?? "Loading"}
      >
        <span
          className="h-4 w-4 rounded-full block"
          style={{
            background:
              "conic-gradient(from 35deg, #c65d3b 0deg, #f3b69e 90deg, #fdfbf7 150deg, #1f5e5b 245deg, #132b2c 320deg, #c65d3b 360deg)",
            WebkitMask:
              "radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2.5px))",
            mask: "radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2.5px))",
            animation: "kodaScanSweep 1.15s linear infinite",
          }}
        />
      </span>
    );
  }

  const box = size === "lg" ? 76 : 52;
  const ringThickness = size === "lg" ? 13 : 9;

  return (
    <div
      className={`inline-flex flex-col items-center justify-center gap-2 ${className}`}
      role="status"
      aria-label={label ?? "Loading"}
    >
      <div
        className="relative flex items-center justify-center"
        style={{ width: box, height: box, perspective: "260px" }}
      >
        {/* 3D Sculptural Torus Body */}
        <div
          className="relative rounded-full shadow-[inset_0_2px_6px_rgba(253,251,247,0.75)]"
          style={{
            width: box - 6,
            height: box - 6,
            background:
              "conic-gradient(from 25deg, #c65d3b 0deg, #e79d83 80deg, #f8f4ec 155deg, #a8bba3 220deg, #1f5e5b 290deg, #c65d3b 360deg)",
            WebkitMask: `radial-gradient(farthest-side, transparent calc(100% - ${ringThickness}px), #000 calc(100% - ${ringThickness - 1}px))`,
            mask: `radial-gradient(farthest-side, transparent calc(100% - ${ringThickness}px), #000 calc(100% - ${ringThickness - 1}px))`,
            animation: "kodaTorusRotate 2.6s linear infinite",
          }}
        />

        {/* Specular highlight glint */}
        <div
          className="pointer-events-none absolute inset-1 rounded-full mix-blend-screen"
          style={{
            background:
              "conic-gradient(from 0deg, rgba(255,255,255,0.8) 0deg, transparent 55deg, transparent 360deg)",
            WebkitMask: `radial-gradient(farthest-side, transparent calc(100% - ${ringThickness}px), #000 calc(100% - ${ringThickness - 1}px))`,
            mask: `radial-gradient(farthest-side, transparent calc(100% - ${ringThickness}px), #000 calc(100% - ${ringThickness - 1}px))`,
            animation: "kodaTorusHighlight 2.6s ease-in-out infinite",
          }}
        />
      </div>

      {/* Soft ground shadow */}
      <div
        className="h-2 rounded-full bg-[#132b2c]/30 blur-[3px]"
        style={{
          width: box * 0.68,
          animation: "kodaShadowBreathe 2.6s ease-in-out infinite",
        }}
      />

      {label && (
        <span className="font-mono-hud text-[11px] uppercase tracking-[0.16em] text-[#4e5852]">
          {label}
        </span>
      )}
    </div>
  );
}
