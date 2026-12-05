"use client";

import { useEffect, useState } from "react";
import { LoadingMark } from "./loading-mark";

const KEY = "cognicsa-intro-seen";
const SHOW_MS = 2500;
const FADE_MS = 500;

/**
 * Full-screen intro on the first page load of a browser session. Click to skip.
 * Hidden for reduced motion and without JavaScript, so it can never trap the page.
 */
export function IntroScreen() {
  const [phase, setPhase] = useState<"show" | "fade" | "done">("show");

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem(KEY) === "1";
    } catch {
      // Storage can be blocked; the intro then simply plays again.
    }
    const wait = seen || window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : SHOW_MS;
    const fade = setTimeout(() => setPhase(wait ? "fade" : "done"), wait);
    const done = setTimeout(() => {
      setPhase("done");
      try {
        sessionStorage.setItem(KEY, "1");
      } catch {}
    }, wait + FADE_MS);
    return () => {
      clearTimeout(fade);
      clearTimeout(done);
    };
  }, []);

  if (phase === "done") return null;

  return (
    <div
      data-intro
      onClick={() => setPhase("done")}
      style={{ zIndex: 100 }}
      className={`fixed inset-0 bg-white transition-opacity duration-500 motion-reduce:hidden ${phase === "fade" ? "pointer-events-none opacity-0" : ""}`}
    >
      <noscript>
        <style>{`[data-intro]{display:none}`}</style>
      </noscript>
      <LoadingMark loop={false} className="h-full w-full" />
    </div>
  );
}
