"use client";

import React, { useEffect, useRef } from "react";

interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  size: number;
  color: string;
  shape: "star" | "ribbon" | "dot";
  wobble: number;
  wobbleSpeed: number;
  life: number;
}

const COLORS = ["#c8a258", "#e8cc86", "#f7e7b8", "#a81d29", "#c62828", "#2b5944", "#ffffff"];

function drawStar(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.quadraticCurveTo(0, 0, 0, r);
  ctx.quadraticCurveTo(0, 0, -r, 0);
  ctx.quadraticCurveTo(0, 0, 0, -r);
  ctx.fill();
}

/**
 * Full-screen festive finale: gold stars, satin ribbon confetti and snow
 * bursting from two "poppers" at the bottom corners and drifting down.
 * Re-fires whenever `trigger` increments.
 */
export function Celebration({ trigger }: { trigger: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (trigger === 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const pieces: Piece[] = [];
    const count = Math.min(220, Math.floor((w * h) / 4500) + 90);

    for (let i = 0; i < count; i++) {
      const fromLeft = i % 2 === 0;
      const angle = fromLeft
        ? -Math.PI / 2 + 0.15 + Math.random() * 0.55
        : -Math.PI / 2 - 0.15 - Math.random() * 0.55;
      const speed = 9 + Math.random() * 10 * (h / 800);
      const r = Math.random();
      pieces.push({
        x: fromLeft ? -10 : w + 10,
        y: h + 10,
        vx: Math.cos(angle) * speed * (fromLeft ? 1 : 1),
        vy: Math.sin(angle) * speed,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.3,
        size: 4 + Math.random() * 6,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        shape: r < 0.35 ? "star" : r < 0.8 ? "ribbon" : "dot",
        wobble: Math.random() * Math.PI * 2,
        wobbleSpeed: 0.05 + Math.random() * 0.08,
        life: 1,
      });
    }

    let raf = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = (now - start) / 1000;
      ctx.clearRect(0, 0, w, h);
      let alive = 0;

      for (const p of pieces) {
        p.vy += 0.22; // gravity
        p.vx *= 0.985; // air drag
        p.vy *= 0.985;
        if (p.vy > 2.6) p.vy = 2.6; // terminal flutter speed
        p.wobble += p.wobbleSpeed;
        p.x += p.vx + Math.sin(p.wobble) * 0.8;
        p.y += p.vy;
        p.rot += p.vr;
        if (elapsed > 4.5) p.life -= 0.012;
        if (p.life <= 0 || p.y > h + 30) continue;
        alive++;

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.shape === "star") {
          drawStar(ctx, p.size);
        } else if (p.shape === "ribbon") {
          // Faux-3D flip by scaling with wobble
          ctx.scale(1, Math.cos(p.wobble * 2));
          ctx.fillRect(-p.size / 2, -p.size * 0.9, p.size, p.size * 1.8);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (alive > 0) raf = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, w, h);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [trigger]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[60] h-full w-full"
    />
  );
}
