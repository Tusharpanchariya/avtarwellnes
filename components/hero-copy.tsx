"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";

export function HeroCopy({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  return <motion.div initial={false} animate={{ y: 0 }} style={{ y: reduced ? 0 : 8 }} transition={{ duration: reduced ? 0 : 0.5, ease: "easeOut" }}>{children}</motion.div>;
}
