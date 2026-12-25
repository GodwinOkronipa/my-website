"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { Download, Share2, Check, Volume2, VolumeX, Sparkles, X } from "lucide-react";
import { GIFT_CONTENT } from "./message";
import { DigitalDust } from "./DigitalDust";
import { generateKeepsakeCardBlob } from "./keepsakeCard";
import { Celebration } from "./Celebration";
import { InkText, inkDuration } from "./InkText";
import {
  playBoxOpenChime,
  playDustRevealChime,
  playPaperUnfold,
  setSoundMuted,
  startMusicBox,
} from "./sound";

const INK_STAGGER = 0.028;
const INK_START = 0.35;
const PARAGRAPH_DELAYS: number[] = (() => {
  const delays: number[] = [];
  let t = INK_START;
  for (const p of GIFT_CONTENT.specialMessage.paragraphs) {
    delays.push(t);
    t += inkDuration(p, INK_STAGGER) + 0.35;
  }
  return delays;
})();
const INK_END =
  PARAGRAPH_DELAYS[PARAGRAPH_DELAYS.length - 1] +
  inkDuration(
    GIFT_CONTENT.specialMessage.paragraphs[GIFT_CONTENT.specialMessage.paragraphs.length - 1],
    INK_STAGGER
  );

/**
 * Choreography stages:
 * 0 - "blank"    : Pure serene white Christmas screen (brief breathing moment)
 * 1 - "box"      : Luxury 3D crimson & gold gift box materializes and floats in center
 * 2 - "sealed"   : Box opens with volumetric gold light, 3D wax-sealed paper emerges ("Tap to reveal message.")
 * 3 - "greeting" : Wax seal breaks, paper unfolds ("Merry Christmas, Eugenia!" / "I left you a special message. Tap to reveal.")
 * 4 - "letter"   : Full 3D stationery unfolds with the personal Christmas message + Invisible Ink P.S. + Keepsake Card
 */
type Stage = "blank" | "box" | "sealed" | "greeting" | "letter";

interface Snowflake {
  id: number;
  left: number;
  size: number;
  duration: number;
  delay: number;
  drift: number;
  opacity: number;
  isGold: boolean;
  blur: number;
}

interface Sparkle {
  id: number;
  x: number;
  y: number;
  scale: number;
  delay: number;
  rotate: number;
}

function createSnowflakes(count: number): Snowflake[] {
  const flakes: Snowflake[] = [];
  for (let i = 0; i < count; i++) {
    const seed = (i * 9301 + 49297) % 233280;
    const r1 = seed / 233280;
    const r2 = ((seed * 3 + 17) % 233280) / 233280;
    const r3 = ((seed * 7 + 53) % 233280) / 233280;
    const r4 = ((seed * 11 + 89) % 233280) / 233280;
    const isForeground = i % 7 === 0;
    flakes.push({
      id: i,
      left: r1 * 100,
      size: isForeground ? 9 + r2 * 6 : 3 + r2 * 5,
      duration: isForeground ? 8 + r3 * 6 : 11 + r3 * 12,
      delay: -r4 * 16,
      drift: (r2 - 0.5) * 95,
      opacity: isForeground ? 0.22 + r3 * 0.2 : 0.28 + r3 * 0.42,
      isGold: i % 4 === 0,
      blur: isForeground ? 2 : 0,
    });
  }
  return flakes;
}

const SPARKLES: Sparkle[] = [
  { id: 1, x: -108, y: -125, scale: 1.05, delay: 0.02, rotate: -20 },
  { id: 2, x: -58, y: -158, scale: 0.8, delay: 0.07, rotate: 15 },
  { id: 3, x: 0, y: -178, scale: 1.25, delay: 0.04, rotate: 0 },
  { id: 4, x: 64, y: -150, scale: 0.9, delay: 0.06, rotate: 28 },
  { id: 5, x: 112, y: -115, scale: 1.0, delay: 0.1, rotate: -14 },
  { id: 6, x: -86, y: -74, scale: 0.7, delay: 0.12, rotate: 40 },
  { id: 7, x: 90, y: -68, scale: 0.75, delay: 0.09, rotate: -35 },
  { id: 8, x: -28, y: -130, scale: 0.65, delay: 0.14, rotate: 22 },
  { id: 9, x: 34, y: -122, scale: 0.7, delay: 0.11, rotate: -18 },
  { id: 10, x: -12, y: -92, scale: 0.85, delay: 0.05, rotate: 12 },
];

function FourPointStar({ className = "w-3 h-3" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 1.5L14.4 9.6L22.5 12L14.4 14.4L12 22.5L9.6 14.4L1.5 12L9.6 9.6L12 1.5Z" />
    </svg>
  );
}

function HollyOrnament({ className = "w-14 h-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 16H46M74 16H108"
        stroke="#c8a258"
        strokeWidth="0.9"
        strokeOpacity="0.7"
        strokeLinecap="round"
      />
      <path
        d="M52 16C54 11.5 58 10 60 16C58 22 54 20.5 52 16Z"
        fill="#2b5944"
        fillOpacity="0.85"
      />
      <path
        d="M68 16C66 11.5 62 10 60 16C62 22 66 20.5 68 16Z"
        fill="#2b5944"
        fillOpacity="0.85"
      />
      <circle cx="60" cy="14.5" r="2.2" fill="#a81d29" />
      <circle cx="57.6" cy="17.8" r="1.9" fill="#b82330" />
      <circle cx="62.4" cy="17.8" r="1.9" fill="#91141f" />
    </svg>
  );
}

export function GiftExperience() {
  const [stage, setStage] = useState<Stage>("blank");
  const [showSparkles, setShowSparkles] = useState(false);
  const [muted, setMuted] = useState(false);
  const [cardBusy, setCardBusy] = useState(false);
  const [cardStatus, setCardStatus] = useState<string | null>(null);
  const [cardPreviewUrl, setCardPreviewUrl] = useState<string | null>(null);
  const [cardBlob, setCardBlob] = useState<Blob | null>(null);
  const [celebrate, setCelebrate] = useState(0);
  const pointerActiveRef = useRef(false);
  const stageRef = useRef<HTMLDivElement>(null);

  const snowflakes = useMemo(() => createSnowflakes(40), []);

  // Subtle pointer-driven 3D tilt for both gift box and 3D stationery
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, { stiffness: 120, damping: 20, mass: 0.6 });
  const smoothY = useSpring(pointerY, { stiffness: 120, damping: 20, mass: 0.6 });

  const boxRotateY = useTransform(smoothX, [-1, 1], [-38, -14]);
  const boxRotateX = useTransform(smoothY, [-1, 1], [-11, -25]);

  const paperRotateY = useTransform(smoothX, [-1, 1], [-8, 8]);
  const paperRotateX = useTransform(smoothY, [-1, 1], [6.5, -6.5]);

  // Initial serene white moment -> gift box floats into center
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setStage("box");
    }, 650);
    return () => window.clearTimeout(timer);
  }, []);

  // Touch devices: phone tilt (where allowed without a prompt) or a gentle
  // autonomous sway so the 3D depth is always visible without a mouse.
  useEffect(() => {
    const isTouch = window.matchMedia?.("(hover: none)").matches;
    if (!isTouch) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let lastOrientation = 0;
    const onOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      lastOrientation = performance.now();
      pointerX.set(Math.max(-1, Math.min(1, e.gamma / 25)));
      pointerY.set(Math.max(-1, Math.min(1, (e.beta - 45) / 25)));
    };
    window.addEventListener("deviceorientation", onOrientation);

    let raf = 0;
    const start = performance.now();
    const sway = (now: number) => {
      if (!reduced && !pointerActiveRef.current && now - lastOrientation > 1200) {
        const t = (now - start) / 1000;
        pointerX.set(Math.sin(t * 0.55) * 0.55);
        pointerY.set(Math.sin(t * 0.38 + 1.2) * 0.35);
        const root = stageRef.current;
        root?.style.setProperty("--glint-x", `${50 + Math.sin(t * 0.55) * 30}%`);
        root?.style.setProperty("--glint-y", `${35 + Math.sin(t * 0.38 + 1.2) * 20}%`);
      }
      raf = requestAnimationFrame(sway);
    };
    raf = requestAnimationFrame(sway);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("deviceorientation", onOrientation);
    };
  }, [pointerX, pointerY]);

  // Cleanup preview object URL when modal closes or unmounts
  useEffect(() => {
    return () => {
      if (cardPreviewUrl) URL.revokeObjectURL(cardPreviewUrl);
    };
  }, [cardPreviewUrl]);

  const triggerHaptic = (pattern: number | number[] = 14) => {
    try {
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate(pattern);
      }
    } catch {
      // Ignore unsupported environments
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    pointerActiveRef.current = true;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    pointerX.set(Math.max(-1, Math.min(1, nx)));
    pointerY.set(Math.max(-1, Math.min(1, ny)));

    // Drive dynamic specular light sheen across the 3D stationery
    const gx = Math.round(((e.clientX - rect.left) / rect.width) * 100);
    const gy = Math.round(((e.clientY - rect.top) / rect.height) * 100);
    stageRef.current?.style.setProperty("--glint-x", `${gx}%`);
    stageRef.current?.style.setProperty("--glint-y", `${gy}%`);
  };

  const handlePointerLeave = () => {
    pointerActiveRef.current = false;
    pointerX.set(0);
    pointerY.set(0);
    stageRef.current?.style.setProperty("--glint-x", "50%");
    stageRef.current?.style.setProperty("--glint-y", "35%");
  };

  const handleOpenBox = () => {
    if (stage !== "box") return;
    triggerHaptic([12, 30, 18]);
    playBoxOpenChime();
    startMusicBox();
    setShowSparkles(true);
    setStage("sealed");
    window.setTimeout(() => setShowSparkles(false), 1500);
  };

  const handleRevealGreeting = () => {
    if (stage !== "sealed") return;
    triggerHaptic(16);
    playPaperUnfold();
    setStage("greeting");
  };

  const handleRevealLetter = () => {
    if (stage !== "greeting") return;
    triggerHaptic(16);
    playPaperUnfold();
    setStage("letter");
  };

  const handleDustReveal = () => {
    triggerHaptic([10, 20, 14]);
    playDustRevealChime();
    setCelebrate((c) => c + 1);
  };

  const handleReplay = () => {
    triggerHaptic();
    setShowSparkles(false);
    setCardStatus(null);
    setStage("box");
  };

  const showToast = (msg: string) => {
    setCardStatus(msg);
    window.setTimeout(() => setCardStatus(null), 2600);
  };

  const ensureCardBlob = async (): Promise<Blob> => {
    if (cardBlob) return cardBlob;
    const blob = await generateKeepsakeCardBlob();
    setCardBlob(blob);
    return blob;
  };

  const handleOpenCardPreview = async () => {
    if (cardBusy) return;
    triggerHaptic();
    setCardBusy(true);
    try {
      const blob = await ensureCardBlob();
      if (!cardPreviewUrl) {
        setCardPreviewUrl(URL.createObjectURL(blob));
      }
    } catch {
      showToast("Could not prepare card");
    } finally {
      setCardBusy(false);
    }
  };

  const handleCloseCardPreview = () => {
    if (cardPreviewUrl) {
      URL.revokeObjectURL(cardPreviewUrl);
      setCardPreviewUrl(null);
    }
  };

  const handleDownloadCard = async () => {
    if (cardBusy) return;
    triggerHaptic();
    setCardBusy(true);
    try {
      const blob = await ensureCardBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "Merry-Christmas-Eugenia.png";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast("Card saved!");
    } catch {
      showToast("Could not save card");
    } finally {
      setCardBusy(false);
    }
  };

  const handleShareCard = async () => {
    if (cardBusy) return;
    triggerHaptic();
    setCardBusy(true);
    try {
      const blob = await ensureCardBlob();
      const file = new File([blob], "Merry-Christmas-Eugenia.png", {
        type: "image/png",
      });

      if (
        typeof navigator !== "undefined" &&
        "share" in navigator &&
        (!("canShare" in navigator) || navigator.canShare({ files: [file] }))
      ) {
        await navigator.share({
          title: "Merry Christmas, Eugenia!",
          text: "A special Christmas wish",
          files: [file],
        });
        showToast("Shared!");
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "Merry-Christmas-Eugenia.png";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast("Saved PNG — ready to share!");
      }
    } catch (err) {
      if (!(err instanceof Error && err.name === "AbortError")) {
        showToast("Could not share card");
      }
    } finally {
      setCardBusy(false);
    }
  };

  const isBoxOpen = stage === "sealed" || stage === "greeting" || stage === "letter";

  return (
    <main
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden px-5 py-8"
    >
      {/* Subtle Christmas ambient glow */}
      <div className="genny-ambient-glow" />

      {/* Minimal Sound Toggle */}
      <AnimatePresence>
        {stage !== "blank" && (
          <motion.button
            type="button"
            onClick={handleToggleMute}
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.55 }}
            whileHover={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
            aria-label={muted ? "Unmute sound effects" : "Mute sound effects"}
            className="fixed right-4 top-4 z-40 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#c8a258]/30 bg-white/70 text-[#7a645a] backdrop-blur-sm transition-colors hover:text-[#8f1822]"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </motion.button>
        )}
      </AnimatePresence>

      {/* Multi-depth floating winter snowfall & champagne shimmer */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {snowflakes.map((flake) => (
          <span
            key={flake.id}
            className="genny-snowflake"
            style={
              {
                left: `${flake.left}%`,
                width: `${flake.size}px`,
                height: `${flake.size}px`,
                filter: flake.blur ? `blur(${flake.blur}px)` : undefined,
                background: flake.isGold
                  ? "radial-gradient(circle, rgba(212,175,102,0.75) 0%, rgba(212,175,102,0) 72%)"
                  : "radial-gradient(circle, rgba(196,208,224,0.72) 0%, rgba(196,208,224,0) 74%)",
                "--snow-duration": `${flake.duration}s`,
                "--snow-delay": `${flake.delay}s`,
                "--snow-drift": `${flake.drift}px`,
                "--snow-opacity": flake.opacity,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Main 3D Stage */}
      <div className="genny-stage relative z-10 flex h-full w-full max-w-xl flex-col items-center justify-center">
        {/* =======================================================
            3D FLOATING GIFT BOX
           ======================================================= */}
        <AnimatePresence>
          {stage !== "blank" && (
            <motion.div
              key="gift-box-wrapper"
              className="relative flex flex-col items-center justify-center"
              initial={{ opacity: 0, y: 42, scale: 0.78 }}
              animate={
                stage === "box"
                  ? {
                      opacity: 1,
                      y: 0,
                      scale: 1,
                      transition: {
                        duration: 1.05,
                        ease: [0.22, 1, 0.36, 1],
                      },
                    }
                  : stage === "sealed"
                    ? {
                        opacity: 0.94,
                        y: 170,
                        scale: 0.72,
                        transition: {
                          duration: 0.95,
                          ease: [0.22, 1, 0.36, 1],
                        },
                      }
                    : {
                        opacity: 0,
                        y: 235,
                        scale: 0.56,
                        pointerEvents: "none",
                        transition: {
                          duration: 0.75,
                          ease: [0.4, 0, 0.2, 1],
                        },
                      }
              }
            >
              {/* Volumetric golden light beam when box opens */}
              <AnimatePresence>
                {stage === "sealed" && (
                  <motion.div
                    className="gift-light-beam"
                    initial={{ opacity: 0, scaleY: 0.4 }}
                    animate={{ opacity: 1, scaleY: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.9, ease: "easeOut" }}
                  />
                )}
              </AnimatePresence>

              {/* Golden sparkle burst on box open */}
              <AnimatePresence>
                {showSparkles && (
                  <div className="pointer-events-none absolute left-1/2 top-1/2 z-30">
                    {SPARKLES.map((s) => (
                      <motion.div
                        key={s.id}
                        className="absolute text-[#d4a94f]"
                        initial={{ x: 0, y: 0, scale: 0, opacity: 0, rotate: 0 }}
                        animate={{
                          x: s.x,
                          y: s.y,
                          scale: [0, s.scale, 0],
                          opacity: [0, 1, 0],
                          rotate: s.rotate,
                        }}
                        transition={{
                          duration: 1.15,
                          delay: s.delay,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                      >
                        <FourPointStar className="h-4 w-4" />
                      </motion.div>
                    ))}
                  </div>
                )}
              </AnimatePresence>

              {/* Clickable floating 3D gift box */}
              <motion.button
                type="button"
                onClick={handleOpenBox}
                disabled={stage !== "box"}
                aria-label="Open your Christmas gift"
                className={`group relative focus:outline-none ${
                  stage === "box" ? "cursor-pointer" : "pointer-events-none cursor-default"
                }`}
                animate={
                  stage === "box"
                    ? {
                        y: [0, -14, 0],
                      }
                    : { y: 0 }
                }
                transition={
                  stage === "box"
                    ? {
                        duration: 3.8,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }
                    : { duration: 0.5 }
                }
                whileHover={stage === "box" ? { scale: 1.05 } : undefined}
                whileTap={stage === "box" ? { scale: 0.96 } : undefined}
              >
                {/* Idle "come open me" wiggle */}
                <motion.div
                  style={{ transformStyle: "preserve-3d" }}
                  animate={
                    stage === "box"
                      ? { rotateZ: [0, -5, 5, -4, 3, 0], scale: [1, 1.03, 1.03, 1.02, 1.01, 1] }
                      : { rotateZ: 0, scale: 1 }
                  }
                  transition={
                    stage === "box"
                      ? { duration: 0.7, repeat: Infinity, repeatDelay: 3.4, delay: 2.2 }
                      : { duration: 0.3 }
                  }
                >
                <motion.div
                  className="gift-scene"
                  style={{
                    rotateX: boxRotateX,
                    rotateY: boxRotateY,
                  }}
                >
                  {/* 3D Box Base */}
                  <div className="gift-body-3d">
                    <div className="gift-face gift-face-front">
                      <div className="gift-ribbon-v" />
                    </div>
                    <div className="gift-face gift-face-back">
                      <div className="gift-ribbon-v" />
                    </div>
                    <div className="gift-face gift-face-right">
                      <div className="gift-ribbon-v" />
                    </div>
                    <div className="gift-face gift-face-left">
                      <div className="gift-ribbon-v" />
                    </div>
                    <div className="gift-face gift-face-bottom" />

                    {/* Hand-tied paper gift tag */}
                    <div className="gift-tag-anchor">
                      <div className="gift-tag-string" />
                      <div className="gift-tag">
                        <span className="gift-tag-hole" />
                        <span className="genny-display gift-tag-text">
                          For {GIFT_CONTENT.recipientName}
                        </span>
                      </div>
                    </div>

                    {/* Hollow dark velvet interior + warm glow when opened */}
                    <div className="gift-interior">
                      <motion.div
                        className="gift-inner-glow"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: isBoxOpen ? 1 : 0 }}
                        transition={{ duration: 0.6 }}
                      />
                    </div>
                  </div>

                  {/* 3D Overhanging Lid + Sculpted Bow + Ribbon Tails */}
                  <motion.div
                    className="gift-lid-3d"
                    initial={{ y: 0, x: 0, rotateX: 0, rotateZ: 0, opacity: 1 }}
                    animate={
                      isBoxOpen
                        ? {
                            y: -136,
                            x: 38,
                            rotateX: 46,
                            rotateZ: 22,
                            opacity: 0,
                          }
                        : {
                            y: 0,
                            x: 0,
                            rotateX: 0,
                            rotateZ: 0,
                            opacity: 1,
                          }
                    }
                    transition={{
                      duration: 0.88,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  >
                    <div className="gift-lid-top">
                      <div className="gift-ribbon-v" />
                      <div className="gift-ribbon-h" />
                    </div>
                    <div className="gift-lid-side gift-lid-front">
                      <div className="gift-ribbon-v" />
                    </div>
                    <div className="gift-lid-side gift-lid-back">
                      <div className="gift-ribbon-v" />
                    </div>
                    <div className="gift-lid-side gift-lid-right">
                      <div className="gift-ribbon-v" />
                    </div>
                    <div className="gift-lid-side gift-lid-left">
                      <div className="gift-ribbon-v" />
                    </div>

                    {/* Sculpted 3D Bow + Ribbon Tails */}
                    <div className="gift-bow-3d">
                      <div className="bow-tail bow-tail-left" />
                      <div className="bow-tail bow-tail-right" />
                      <div className="bow-loop bow-loop-3" />
                      <div className="bow-loop bow-loop-4" />
                      <div className="bow-loop bow-loop-1" />
                      <div className="bow-loop bow-loop-2" />
                      <div className="bow-knot" />
                    </div>
                  </motion.div>
                </motion.div>
                </motion.div>
              </motion.button>

              {/* Breathing cast shadow underneath the floating box */}
              <motion.div
                className="gift-floor-shadow mt-10"
                animate={
                  stage === "box"
                    ? {
                        scaleX: [1, 0.84, 1],
                        opacity: [0.78, 0.48, 0.78],
                      }
                    : { scaleX: 0.9, opacity: 0.35 }
                }
                transition={
                  stage === "box"
                    ? {
                        duration: 3.8,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }
                    : { duration: 0.5 }
                }
              />

              {/* Subtle floating caption under the unopened gift */}
              <AnimatePresence>
                {stage === "box" && (
                  <motion.p
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 0.68, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ delay: 0.8, duration: 0.7 }}
                    className="genny-body mt-5 text-xs tracking-[0.26em] uppercase text-[#7a645a]"
                  >
                    Tap to open
                  </motion.p>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>

        {/* =======================================================
            STAGE 2: REALISTIC 3D EMERGING WAX-SEALED PAPER
            "Tap to reveal message."
           ======================================================= */}
        <AnimatePresence mode="wait">
          {stage === "sealed" && (
            <motion.div
              key="paper-sealed"
              className="paper-3d-shell absolute inset-0 z-20 flex items-center justify-center px-4"
              style={{
                rotateX: paperRotateX,
                rotateY: paperRotateY,
              }}
              initial={{
                opacity: 0,
                y: 145,
                scale: 0.32,
                rotateX: 55,
                rotateZ: -6,
              }}
              animate={{
                opacity: 1,
                y: -38,
                scale: 1,
                rotateX: 4,
                rotateZ: 0,
              }}
              exit={{
                opacity: 0,
                scale: 1.05,
                rotateY: -92,
                transition: { duration: 0.45, ease: [0.4, 0, 0.2, 1] },
              }}
              transition={{
                duration: 0.95,
                delay: 0.18,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              <motion.button
                type="button"
                onClick={handleRevealGreeting}
                className="paper-sheet group w-full max-w-[336px] cursor-pointer px-8 py-12 text-center focus:outline-none sm:max-w-[370px] sm:py-14"
                whileHover={{ y: -5, scale: 1.018 }}
                whileTap={{ scale: 0.985 }}
                transition={{ type: "spring", stiffness: 260, damping: 22 }}
              >
                <div className="paper-gold-frame" />
                <div className="paper-light-sheen" />
                <div className="paper-fold-crease top-1/2" />

                <div className="relative z-10 flex flex-col items-center">
                  {/* Wax Seal with Eugenia's Monogram */}
                  <motion.div
                    className="wax-seal mb-6"
                    animate={{ scale: [1, 1.05, 1] }}
                    transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                  >
                    <span className="genny-display text-lg font-semibold italic text-[#f7e2b6]">
                      E
                    </span>
                  </motion.div>

                  <p className="genny-display text-[1.75rem] leading-snug font-medium tracking-[0.01em] text-[#3a2521] sm:text-[1.95rem]">
                    {GIFT_CONTENT.sealedPrompt}
                  </p>

                  <motion.span
                    className="mt-5 inline-flex items-center gap-2 text-[11px] tracking-[0.26em] uppercase text-[#9c7b4b]"
                    animate={{ opacity: [0.55, 1, 0.55] }}
                    transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
                  >
                    <FourPointStar className="h-2.5 w-2.5" />
                    For {GIFT_CONTENT.recipientName}
                    <FourPointStar className="h-2.5 w-2.5" />
                  </motion.span>
                </div>
              </motion.button>
            </motion.div>
          )}

          {/* =======================================================
              STAGE 3: FIRST REVEAL — GREETING CARD UNFOLDED
              "Merry Christmas, Eugenia!"
              "I left you a special message. Tap to reveal."
             ======================================================= */}
          {stage === "greeting" && (
            <motion.div
              key="paper-greeting"
              className="paper-3d-shell absolute inset-0 z-20 flex items-center justify-center px-4"
              style={{
                rotateX: paperRotateX,
                rotateY: paperRotateY,
              }}
              initial={{
                opacity: 0,
                rotateY: 92,
                scale: 0.92,
              }}
              animate={{
                opacity: 1,
                rotateY: 0,
                scale: 1,
              }}
              exit={{
                opacity: 0,
                rotateX: 80,
                scale: 0.96,
                transition: { duration: 0.45, ease: [0.4, 0, 0.2, 1] },
              }}
              transition={{
                duration: 0.65,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              <motion.button
                type="button"
                onClick={handleRevealLetter}
                className="paper-sheet w-full max-w-[396px] cursor-pointer px-8 py-12 text-center focus:outline-none sm:max-w-[440px] sm:px-11 sm:py-14"
                whileHover={{ y: -5, scale: 1.015 }}
                whileTap={{ scale: 0.985 }}
                transition={{ type: "spring", stiffness: 260, damping: 22 }}
              >
                <div className="paper-gold-frame" />
                <div className="paper-light-sheen" />
                <div className="paper-fold-crease top-1/2" />

                <div className="relative z-10 flex flex-col items-center">
                  <HollyOrnament className="mb-5 h-6 w-24" />

                  <motion.h1
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.18, duration: 0.6 }}
                    className="genny-display genny-foil-headline text-[2.4rem] leading-[1.12] font-semibold sm:text-[2.85rem]"
                  >
                    {GIFT_CONTENT.greetingHeadline}
                  </motion.h1>

                  <motion.p
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.36, duration: 0.6 }}
                    className="genny-body mt-5 text-[1.05rem] leading-relaxed text-[#473732] sm:text-[1.12rem]"
                  >
                    {GIFT_CONTENT.greetingSubline}
                  </motion.p>

                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.58, duration: 0.6 }}
                    className="mt-8 flex flex-col items-center gap-2"
                  >
                    <span className="h-px w-12 bg-[#c8a258]/50" />
                    <motion.span
                      animate={{ opacity: [0.6, 1, 0.6] }}
                      transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
                      className="genny-body pt-1 text-xs tracking-[0.24em] uppercase text-[#9c7b4b]"
                    >
                      {GIFT_CONTENT.greetingPrompt}
                    </motion.span>
                  </motion.div>
                </div>
              </motion.button>
            </motion.div>
          )}

          {/* =======================================================
              STAGE 4: FULL PERSONAL CHRISTMAS LETTER
             ======================================================= */}
          {stage === "letter" && (
            <motion.div
              key="paper-letter"
              className="paper-3d-shell absolute inset-0 z-20 flex h-full w-full flex-col items-center justify-center gap-3.5 px-2 py-2 sm:gap-4 sm:px-4"
              style={{
                rotateX: paperRotateX,
                rotateY: paperRotateY,
              }}
              initial={{
                opacity: 0,
                rotateX: -76,
                scale: 0.92,
                y: 16,
              }}
              animate={{
                opacity: 1,
                rotateX: 0,
                scale: 1,
                y: 0,
              }}
              exit={{
                opacity: 0,
                scale: 0.94,
                transition: { duration: 0.35 },
              }}
              transition={{
                duration: 0.78,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              <article className="paper-sheet flex min-h-0 w-full max-w-[510px] flex-col px-6 py-7 sm:px-12 sm:py-10">
                <div className="paper-gold-frame" />
                <div className="paper-light-sheen" />
                <div className="paper-fold-crease top-1/3" />
                <div className="paper-fold-crease top-2/3" />

                <div className="genny-letter-scroll relative z-10 overflow-y-auto pr-1">
                  <div className="mb-6 flex flex-col items-center text-center">
                    <HollyOrnament className="mb-3 h-5 w-24" />
                    <span className="genny-body text-[11px] tracking-[0.28em] uppercase text-[#9c7b4b]">
                      Christmas Wish
                    </span>
                  </div>

                  <p className="genny-display mb-5 text-[1.75rem] font-semibold italic text-[#8f1822] sm:text-[1.95rem]">
                    {GIFT_CONTENT.specialMessage.salutation}
                  </p>

                  <div className="genny-body space-y-4 text-[0.98rem] leading-[1.82] text-[#3a2c28] sm:text-[1.04rem]">
                    {GIFT_CONTENT.specialMessage.paragraphs.map((paragraph, idx) => (
                      <InkText
                        key={idx}
                        text={paragraph}
                        delay={PARAGRAPH_DELAYS[idx]}
                        stagger={INK_STAGGER}
                      />
                    ))}
                  </div>

                  {/* Apple iMessage-style Invisible Ink digital dust P.S. */}
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: INK_END + 0.4, duration: 0.6 }}
                  >
                    <DigitalDust onReveal={handleDustReveal}>
                      <p className="genny-body text-[0.9rem] italic leading-relaxed text-[#5b4740]">
                        {GIFT_CONTENT.specialMessage.ps}
                      </p>
                    </DigitalDust>
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: INK_END + 0.7, duration: 0.6 }}
                    className="mt-5 border-t border-[#c8a258]/25 pt-5 text-right"
                  >
                    <p className="genny-body text-sm italic text-[#6d5950]">
                      {GIFT_CONTENT.specialMessage.signOff}
                    </p>
                    <p className="genny-display mt-1 text-[1.75rem] font-semibold text-[#8f1822]">
                      {GIFT_CONTENT.specialMessage.signature}
                    </p>
                  </motion.div>
                </div>
              </article>

              {/* Download & Share Image Card + Preview + Replay */}
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.65, duration: 0.55 }}
                className="flex shrink-0 flex-wrap items-center justify-center gap-2 sm:gap-2.5"
              >
                <button
                  type="button"
                  onClick={handleDownloadCard}
                  disabled={cardBusy}
                  className="genny-body inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#c8a258]/55 bg-[#fffdf8]/95 px-4 py-2 text-xs font-medium tracking-[0.12em] uppercase text-[#7a4b2a] shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#8f1822]/45 hover:text-[#8f1822] disabled:opacity-60"
                >
                  <Download className="h-3.5 w-3.5 text-[#c8a258]" />
                  Download Card
                </button>

                <button
                  type="button"
                  onClick={handleShareCard}
                  disabled={cardBusy}
                  className="genny-body inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#8f1822] px-4 py-2 text-xs font-medium tracking-[0.12em] uppercase text-[#fff9f0] shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[#a61d29] disabled:opacity-60"
                >
                  {cardStatus ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      {cardStatus}
                    </>
                  ) : (
                    <>
                      <Share2 className="h-3.5 w-3.5" />
                      Share Card
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleOpenCardPreview}
                  disabled={cardBusy}
                  className="genny-body inline-flex cursor-pointer items-center gap-1.5 px-2 py-2 text-[11px] tracking-[0.18em] uppercase text-[#7a645a] opacity-75 transition-all hover:text-[#8f1822] hover:opacity-100 disabled:opacity-50"
                >
                  <Sparkles className="h-3 w-3 text-[#c8a258]" />
                  Preview
                </button>

                <button
                  type="button"
                  onClick={handleReplay}
                  className="genny-body cursor-pointer px-2 py-2 text-[11px] tracking-[0.18em] uppercase text-[#7a645a] opacity-65 transition-all hover:text-[#8f1822] hover:opacity-100"
                >
                  Wrap again
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* =======================================================
          KEEPSAKE CARD PREVIEW MODAL
         ======================================================= */}
      <AnimatePresence>
        {cardPreviewUrl && (
          <motion.div
            key="card-preview-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleCloseCardPreview}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#1e1210]/55 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 10 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="relative flex max-h-[92dvh] w-full max-w-[400px] flex-col items-center rounded-2xl border border-[#c8a258]/40 bg-[#fdfbf7] p-4 shadow-2xl"
            >
              <button
                type="button"
                onClick={handleCloseCardPreview}
                aria-label="Close card preview"
                className="absolute right-3 top-3 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-black/5 text-[#5b4740] transition-colors hover:bg-black/10"
              >
                <X className="h-4 w-4" />
              </button>

              <p className="genny-body mb-3 text-[11px] tracking-[0.22em] uppercase text-[#9c7b4b]">
                Keepsake Card Preview
              </p>

              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={cardPreviewUrl}
                alt="Merry Christmas Eugenia Keepsake Card"
                className="max-h-[66dvh] w-auto rounded-lg border border-[#c8a258]/30 object-contain shadow-lg"
              />

              <div className="mt-4 flex w-full items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleDownloadCard}
                  disabled={cardBusy}
                  className="genny-body inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#c8a258]/50 bg-white px-4 py-2.5 text-xs font-medium tracking-[0.12em] uppercase text-[#7a4b2a] shadow-sm transition-all hover:border-[#8f1822]/45 hover:text-[#8f1822]"
                >
                  <Download className="h-3.5 w-3.5" />
                  {cardStatus || "Download PNG"}
                </button>

                <button
                  type="button"
                  onClick={handleShareCard}
                  disabled={cardBusy}
                  className="genny-body inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#8f1822] px-4 py-2.5 text-xs font-medium tracking-[0.12em] uppercase text-[#fff9f0] shadow-sm transition-all hover:bg-[#a61d29]"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Share
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <Celebration trigger={celebrate} />
    </main>
  );
}
