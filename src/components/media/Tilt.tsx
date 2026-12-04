"use client";

import { useRef } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";

/** A screen that lies back and pulls up flat as it scrolls into view. Reduced motion: it just sits flat. */
export function Tilt({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const rotateX = useTransform(scrollYProgress, [0, 1], [reduce ? 0 : 20, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [reduce ? 1 : 0.92, 1]);
  return (
    <div style={{ perspective: 1400 }}>
      <motion.div ref={ref} style={{ rotateX, scale, transformOrigin: "50% 100%" }}>
        {children}
      </motion.div>
    </div>
  );
}
