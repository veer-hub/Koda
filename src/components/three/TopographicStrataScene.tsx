"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

const MAX_RIPPLES = 6;

const STRATA_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const STRATA_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uScroll;
  uniform vec2 uResolution;
  uniform vec2 uPointer;
  uniform vec2 uDragOffset;
  uniform vec2 uRipples[6];
  uniform float uRippleAges[6];

  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);

    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));

    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += amp * noise(p);
      p = rot * p * 2.02;
      amp *= 0.5;
    }
    return v;
  }

  // Domain-warped organic topographic elevation field with 6 simultaneous water droplets
  float elevationField(vec2 p) {
    float slowT = uTime * 0.038;

    vec2 q = vec2(
      fbm(p + vec2(0.0, slowT)),
      fbm(p + vec2(5.2, 1.3) - slowT * 0.7)
    );

    vec2 r = vec2(
      fbm(p + 1.95 * q + vec2(1.7, 9.2) + slowT * 0.45),
      fbm(p + 1.95 * q + vec2(8.3, 2.8) - slowT * 0.35)
    );

    float base = fbm(p + 1.85 * r);

    // Cursor fluid lens gently parts & swells surrounding contour strata
    float dCursor = distance(p, uPointer);
    float lens = exp(-dCursor * dCursor * 2.15) * 0.24;

    // 6 concurrent expanding droplets (clicks keep adding new rings continuously!)
    float ripples = 0.0;
    for (int i = 0; i < 6; i++) {
      float age = uRippleAges[i];
      if (age < 7.5) {
        float dR = distance(p, uRipples[i]);
        float waveFront = age * 0.95;
        float distFromFront = dR - waveFront;
        float env = exp(-age * 0.62) * exp(-distFromFront * distFromFront * 7.5);
        ripples += sin(dR * 11.5 - age * 7.2) * 0.105 * env;
      }
    }

    return base + lens + ripples;
  }

  void main() {
    float aspect = max(0.5, uResolution.x / max(1.0, uResolution.y));
    vec2 centered = (vUv - 0.5) * vec2(aspect, 1.0);

    vec2 p = centered * 2.05 + vec2(0.25, -uScroll * 0.85) + uDragOffset;

    float h = elevationField(p);

    // Finite-difference gradient for uniform-width inked contour ridges
    float eps = 0.0045;
    float hx = elevationField(p + vec2(eps, 0.0));
    float hy = elevationField(p + vec2(0.0, eps));
    vec2 grad = vec2(hx - h, hy - h) / eps;
    float gradMag = max(length(grad), 0.015);

    float washMottle = fbm(p * 3.8 + vec2(h * 2.2));
    float fineGrain = hash21(floor(vUv * uResolution * 0.65));

    vec3 ivoryPeak   = vec3(0.984, 0.969, 0.941);
    vec3 creamSilk   = vec3(0.953, 0.922, 0.867);
    vec3 apricotClay = vec3(0.875, 0.690, 0.541);
    vec3 terracotta  = vec3(0.776, 0.412, 0.275);
    vec3 softSage    = vec3(0.714, 0.788, 0.733);
    vec3 deepTeal    = vec3(0.188, 0.341, 0.337);

    float band = clamp((h - 0.22) * 1.48, 0.0, 1.0);

    vec3 col = deepTeal;
    col = mix(col, softSage,    smoothstep(0.08, 0.26, band));
    col = mix(col, ivoryPeak,   smoothstep(0.28, 0.44, band));
    col = mix(col, apricotClay, smoothstep(0.46, 0.63, band));
    col = mix(col, terracotta,  smoothstep(0.62, 0.72, band) * (0.65 + 0.35 * washMottle));
    col = mix(col, creamSilk,   smoothstep(0.73, 0.85, band));
    col = mix(col, softSage,    smoothstep(0.84, 0.93, band));
    col = mix(col, ivoryPeak,   smoothstep(0.92, 1.0,  band));

    col *= (0.94 + washMottle * 0.12);

    float speckleMask = smoothstep(0.84, 0.96, band) * step(0.985, hash21(floor(p * 62.0)));
    col = mix(col, vec3(0.16, 0.19, 0.18), speckleMask * 0.55);

    float fineFreq = 26.0;
    float finePhase = abs(fract(h * fineFreq) - 0.5);
    float fineDist = finePhase / (gradMag * fineFreq);
    float fineInk = 1.0 - smoothstep(0.0022, 0.0046, fineDist);

    float majorFreq = 6.5;
    float majorPhase = abs(fract(h * majorFreq) - 0.5);
    float majorDist = majorPhase / (gradMag * majorFreq);
    float majorInk = 1.0 - smoothstep(0.0036, 0.0068, majorDist);

    float terraceShadow = (1.0 - smoothstep(0.0, 0.022, majorDist)) * 0.12;
    col -= vec3(0.06, 0.07, 0.07) * terraceShadow;

    vec3 inkColor = vec3(0.114, 0.133, 0.125);
    col = mix(col, inkColor, fineInk * 0.76);
    col = mix(col, inkColor * 0.85, majorInk * 0.92);

    col += (fineGrain - 0.5) * 0.018;

    gl_FragColor = vec4(col, 1.0);
  }
`;

interface StrataPlaneProps {
  reducedMotion: boolean;
  scrollProgressRef: React.MutableRefObject<number>;
}

function StrataPlane({ reducedMotion, scrollProgressRef }: StrataPlaneProps) {
  const { size, viewport } = useThree();
  const pointerTarget = useRef(new THREE.Vector2(0, 0));
  const pointerSmooth = useRef(new THREE.Vector2(0, 0));
  const dragTarget = useRef(new THREE.Vector2(0, 0));
  const dragSmooth = useRef(new THREE.Vector2(0, 0));
  const isDragging = useRef(false);
  const lastDragPx = useRef({ x: 0, y: 0 });
  const rippleCursorIdx = useRef(0);

  const { geometry, material, uniforms } = useMemo(() => {
    const initialRipples = Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector2(0, 0));
    const initialAges = Array.from({ length: MAX_RIPPLES }, () => 12.0);

    const u = {
      uTime: { value: 0 },
      uScroll: { value: 0 },
      uResolution: { value: new THREE.Vector2(1440, 900) },
      uPointer: { value: new THREE.Vector2(0.45, 0.0) },
      uDragOffset: { value: new THREE.Vector2(0, 0) },
      uRipples: { value: initialRipples },
      uRippleAges: { value: initialAges },
    };

    const geo = new THREE.PlaneGeometry(2, 2);
    const mat = new THREE.ShaderMaterial({
      vertexShader: STRATA_VERTEX_SHADER,
      fragmentShader: STRATA_FRAGMENT_SHADER,
      uniforms: u,
      depthTest: false,
      depthWrite: false,
    });

    return { geometry: geo, material: mat, uniforms: u };
  }, []);

  useEffect(() => {
    uniforms.uResolution.value.set(
      Math.max(1, size.width * viewport.dpr),
      Math.max(1, size.height * viewport.dpr)
    );
  }, [size.width, size.height, viewport.dpr, uniforms]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useEffect(() => {
    if (reducedMotion) return;

    const toWorldCoords = (clientX: number, clientY: number) => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      const aspect = w / h;
      const uvX = clientX / w;
      const uvY = 1.0 - clientY / h;
      return new THREE.Vector2(
        (uvX - 0.5) * aspect * 2.05 + 0.25 + dragSmooth.current.x,
        (uvY - 0.5) * 2.05 - uniforms.uScroll.value * 0.85 + dragSmooth.current.y
      );
    };

    const onMove = (e: PointerEvent) => {
      const worldPt = toWorldCoords(e.clientX, e.clientY);
      pointerTarget.current.copy(worldPt);

      if (isDragging.current) {
        const dx = (e.clientX - lastDragPx.current.x) / Math.max(1, window.innerWidth);
        const dy = (e.clientY - lastDragPx.current.y) / Math.max(1, window.innerHeight);
        lastDragPx.current = { x: e.clientX, y: e.clientY };
        dragTarget.current.x -= dx * 1.4;
        dragTarget.current.y += dy * 1.4;
      }
    };

    const onDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("a, button, input, textarea")) return;

      isDragging.current = true;
      lastDragPx.current = { x: e.clientX, y: e.clientY };

      const worldPt = toWorldCoords(e.clientX, e.clientY);
      const slot = rippleCursorIdx.current % MAX_RIPPLES;
      rippleCursorIdx.current += 1;

      // Write into next ring-buffer slot so existing droplets continue undisturbed
      uniforms.uRipples.value[slot].copy(worldPt);
      uniforms.uRippleAges.value[slot] = 0;
    };

    const onUp = () => {
      isDragging.current = false;
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);

    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [reducedMotion, uniforms]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (!reducedMotion) {
      uniforms.uTime.value += dt;
      uniforms.uScroll.value += (scrollProgressRef.current - uniforms.uScroll.value) * 0.08;

      const ages = uniforms.uRippleAges.value;
      for (let i = 0; i < MAX_RIPPLES; i++) {
        if (ages[i] < 12.0) {
          ages[i] += dt;
        }
      }

      if (!isDragging.current) {
        dragTarget.current.lerp(new THREE.Vector2(0, 0), 0.03);
      }
      dragSmooth.current.lerp(dragTarget.current, 0.09);
      uniforms.uDragOffset.value.copy(dragSmooth.current);

      pointerSmooth.current.lerp(pointerTarget.current, 0.1);
      uniforms.uPointer.value.copy(pointerSmooth.current);
    }
  });

  return <mesh geometry={geometry} material={material} />;
}

interface TopographicStrataSceneProps {
  scrollProgressRef: React.MutableRefObject<number>;
}

export function TopographicStrataScene({ scrollProgressRef }: TopographicStrataSceneProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [webglReady, setWebglReady] = useState(true);
  const [canvasReady, setCanvasReady] = useState(false);
  const [inView, setInView] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const checkViewport = () => setIsMobile(window.innerWidth < 768);
    checkViewport();
    setReducedMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches);

    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
      if (!gl) setWebglReady(false);
    } catch {
      setWebglReady(false);
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
      },
      { rootMargin: "120px" }
    );
    if (wrapperRef.current) observer.observe(wrapperRef.current);

    window.addEventListener("resize", checkViewport);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", checkViewport);
    };
  }, []);

  if (!webglReady) {
    return (
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(circle_at_70%_45%,rgba(198,93,59,0.22),rgba(168,187,163,0.25)_42%,rgba(31,94,91,0.18)_70%,#efe9dc_100%)]"
      />
    );
  }

  return (
    <div ref={wrapperRef} className="absolute inset-0 pointer-events-auto touch-pan-y">
      {/* Warm botanical strata underlay prevents any blank or dark flash before first WebGL frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_70%_45%,rgba(198,93,59,0.20),rgba(168,187,163,0.24)_42%,rgba(31,94,91,0.16)_70%,#efe9dc_100%)]"
      />
      <div
        className={`absolute inset-0 transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          canvasReady ? "opacity-100" : "opacity-0"
        }`}
      >
        <Canvas
          frameloop={inView ? "always" : "never"}
          dpr={[1, isMobile ? 1.25 : 1.5]}
          orthographic
          camera={{ position: [0, 0, 1], zoom: 1 }}
          gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
          onCreated={() => {
            requestAnimationFrame(() => setCanvasReady(true));
          }}
        >
          <StrataPlane reducedMotion={reducedMotion} scrollProgressRef={scrollProgressRef} />
        </Canvas>
      </div>
    </div>
  );
}
