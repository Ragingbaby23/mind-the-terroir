"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useStageStore } from "@/store/stageStore";

const WINDOW_SECONDS = 4;
const MIN_FPS_THRESHOLD = 15;
const MAX_VALID_DELTA = 0.25;
const RING_CAPACITY = 1024;

export function PerfMonitor() {
  const ringRef = useRef<Float32Array | null>(null);
  const headRef = useRef(0);
  const countRef = useRef(0);
  const windowElapsedRef = useRef(0);

  useFrame((_, delta) => {
    if (typeof document !== "undefined" && document.hidden) {
      return;
    }
    if (delta <= 0 || delta > MAX_VALID_DELTA) {
      return;
    }

    const state = useStageStore.getState();
    if (state.renderTier === "lite-2d") {
      return;
    }

    let ring = ringRef.current;
    if (!ring) {
      ring = new Float32Array(RING_CAPACITY);
      ringRef.current = ring;
    }

    let head = headRef.current;
    let count = countRef.current;
    let windowElapsed = windowElapsedRef.current;

    if (count === RING_CAPACITY) {
      windowElapsed -= ring[head];
      head = (head + 1) % RING_CAPACITY;
      count -= 1;
    }

    const tail = (head + count) % RING_CAPACITY;
    ring[tail] = delta;
    count += 1;
    windowElapsed += delta;

    while (count > 1 && windowElapsed - ring[head] >= WINDOW_SECONDS) {
      windowElapsed -= ring[head];
      head = (head + 1) % RING_CAPACITY;
      count -= 1;
    }

    headRef.current = head;
    countRef.current = count;
    windowElapsedRef.current = windowElapsed;

    if (windowElapsed >= WINDOW_SECONDS) {
      const rollingFps = count / windowElapsed;
      if (rollingFps < MIN_FPS_THRESHOLD) {
        state.setRenderTier("lite-2d");
      }
    }
  });

  return null;
}
