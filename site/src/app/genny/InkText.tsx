"use client";

import React from "react";
import { motion } from "framer-motion";

interface InkTextProps {
  text: string;
  /** Seconds before the first word appears */
  delay?: number;
  /** Seconds between each word */
  stagger?: number;
  className?: string;
}

/**
 * Reveals text word-by-word like ink settling into paper:
 * each word fades up from a soft blur. The rendered text is identical
 * to the input string (words re-joined with their original spacing).
 */
export function InkText({ text, delay = 0, stagger = 0.028, className }: InkTextProps) {
  const words = text.split(" ");
  return (
    <p className={className} aria-label={text}>
      {words.map((word, i) => (
        <React.Fragment key={i}>
          <motion.span
            aria-hidden="true"
            className="inline-block"
            initial={{ opacity: 0, y: 4, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ delay: delay + i * stagger, duration: 0.55, ease: "easeOut" }}
          >
            {word}
          </motion.span>
          {i < words.length - 1 ? " " : null}
        </React.Fragment>
      ))}
    </p>
  );
}

/** Total seconds the ink reveal for `text` takes to start its last word. */
export function inkDuration(text: string, stagger = 0.028) {
  return text.split(" ").length * stagger;
}
