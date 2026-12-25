"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";

interface DigitalDustProps {
  children: React.ReactNode;
  onReveal?: () => void;
}

interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  baseAlpha: number;
  twinkleSpeed: number;
  twinklePhase: number;
  hue: "gold" | "silver" | "ink";
  cleared: boolean;
  fadeOut: number;
}

/**
 * Apple iMessage-style "Invisible Ink" digital dust overlay.
 * Swirling micro-particles obscure the text until the user swipes/rubs across it.
 */
export function DigitalDust({ children, onReveal }: DigitalDustProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<DustParticle[]>([]);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const [isRevealed, setIsRevealed] = useState(false);
  const revealedRef = useRef(false);
  const onRevealRef = useRef(onReveal);
  onRevealRef.current = onReveal;

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId = 0;
    let width = 0;
    let height = 0;

    const initParticles = (w: number, h: number) => {
      const area = w * h;
      // Dense enough to look like iMessage Invisible Ink
      const count = Math.min(950, Math.max(320, Math.floor(area / 28)));
      const particles: DustParticle[] = [];

      for (let i = 0; i < count; i++) {
        const r = Math.random();
        const hue: DustParticle["hue"] =
          r < 0.45 ? "gold" : r < 0.8 ? "ink" : "silver";
        const baseAlpha = 0.45 + Math.random() * 0.5;
        particles.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.45,
          vy: (Math.random() - 0.5) * 0.45,
          size: 1.0 + Math.random() * 1.9,
          alpha: baseAlpha,
          baseAlpha,
          twinkleSpeed: 0.03 + Math.random() * 0.06,
          twinklePhase: Math.random() * Math.PI * 2,
          hue,
          cleared: false,
          fadeOut: 1,
        });
      }
      particlesRef.current = particles;
    };

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initParticles(width, height);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      const particles = particlesRef.current;
      let activeCount = 0;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        if (p.cleared) {
          p.fadeOut -= 0.055;
          p.x += p.vx * 3.2;
          p.y += p.vy * 3.2 - 0.4;
          if (p.fadeOut <= 0) continue;
        } else {
          activeCount++;
          // Gentle brownian / iMessage static drift
          p.x += p.vx + (Math.random() - 0.5) * 0.32;
          p.y += p.vy + (Math.random() - 0.5) * 0.32;

          if (p.x < 0) p.x += width;
          if (p.x > width) p.x -= width;
          if (p.y < 0) p.y += height;
          if (p.y > height) p.y -= height;
        }

        p.twinklePhase += p.twinkleSpeed;
        const twinkle = 0.65 + 0.35 * Math.sin(p.twinklePhase);
        const finalAlpha = p.baseAlpha * twinkle * p.fadeOut;

        if (p.hue === "gold") {
          ctx.fillStyle = `rgba(186, 142, 64, ${finalAlpha})`;
        } else if (p.hue === "ink") {
          ctx.fillStyle = `rgba(88, 68, 58, ${finalAlpha * 0.85})`;
        } else {
          ctx.fillStyle = `rgba(222, 208, 186, ${finalAlpha})`;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // Check if enough dust has been swiped away to trigger full reveal
      if (
        !revealedRef.current &&
        particles.length > 0 &&
        activeCount / particles.length < 0.56
      ) {
        revealedRef.current = true;
        setIsRevealed(true);
        onRevealRef.current?.();
        for (let i = 0; i < particles.length; i++) {
          if (!particles[i].cleared) {
            particles[i].cleared = true;
            particles[i].vx = (Math.random() - 0.5) * 2.4;
            particles[i].vy = -0.6 - Math.random() * 1.6;
          }
        }
      }

      if (!revealedRef.current || activeCount > 0 || particles.some((p) => p.fadeOut > 0)) {
        animationFrameId = window.requestAnimationFrame(render);
      }
    };

    animationFrameId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(animationFrameId);
      ro.disconnect();
    };
  }, []);

  const disperseAt = (clientX: number, clientY: number) => {
    if (revealedRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    const radius = 32;
    const radiusSq = radius * radius;
    const particles = particlesRef.current;

    // Also interpolate between last point and current point for fast swipes
    const prev = lastPointRef.current ?? { x, y };
    const steps = Math.max(1, Math.ceil(Math.hypot(x - prev.x, y - prev.y) / 10));

    for (let s = 0; s <= steps; s++) {
      const ix = prev.x + ((x - prev.x) * s) / steps;
      const iy = prev.y + ((y - prev.y) * s) / steps;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (p.cleared) continue;
        const dx = p.x - ix;
        const dy = p.y - iy;
        if (dx * dx + dy * dy <= radiusSq) {
          p.cleared = true;
          const angle = Math.atan2(dy, dx);
          const speed = 1.4 + Math.random() * 2.2;
          p.vx = Math.cos(angle) * speed;
          p.vy = Math.sin(angle) * speed;
        }
      }
    }

    lastPointRef.current = { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (revealedRef.current) return;
    isDrawingRef.current = true;
    lastPointRef.current = null;
    e.currentTarget.setPointerCapture(e.pointerId);
    disperseAt(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDrawingRef.current || revealedRef.current) return;
    disperseAt(e.clientX, e.clientY);
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
    lastPointRef.current = null;
  };

  return (
    <div className="mt-5">
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative rounded-md px-3 py-2.5 transition-colors duration-500 ${
          isRevealed
            ? "bg-[#f3eadc]/55"
            : "cursor-grab touch-none bg-[#ebe0cf]/65 active:cursor-grabbing"
        }`}
        aria-label={isRevealed ? undefined : "Swipe across the digital dust to reveal postscript"}
      >
        {/* Underlying text — hidden/blurred until dust is swiped away */}
        <motion.div
          animate={{
            opacity: isRevealed ? 1 : 0.06,
            filter: isRevealed ? "blur(0px)" : "blur(5px)",
          }}
          transition={{ duration: 0.65, ease: "easeOut" }}
          className="relative z-0 select-text"
        >
          {children}
        </motion.div>

        {/* Swirling iMessage-style digital dust canvas */}
        <canvas
          ref={canvasRef}
          className={`pointer-events-none absolute inset-0 z-10 h-full w-full rounded-md transition-opacity duration-700 ${
            isRevealed ? "opacity-0" : "opacity-100"
          }`}
        />
      </div>

      {/* Subtle swipe hint */}
      <motion.p
        initial={{ opacity: 0.7 }}
        animate={{ opacity: isRevealed ? 0 : 0.72 }}
        transition={{ duration: 0.4 }}
        className="genny-body mt-1.5 text-center text-[10.5px] tracking-[0.2em] uppercase text-[#9c7b4b]"
      >
        {isRevealed ? "\u00A0" : "Swipe to reveal P.S."}
      </motion.p>
    </div>
  );
}
