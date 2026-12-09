"use client";

import { useEffect, useState } from "react";
import { FiShare, FiX } from "react-icons/fi";
import { isIos, isStandalone } from "./push-client";

const KEY = "avora:ios-home-screen-prompt";

/**
 * Client answer 5: iPhone push needs AVORA on the Home Screen, so iPhone and
 * iPad users see this once (dismissing it is remembered on the device).
 */
export default function IosHomeScreenPrompt() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      if (isIos() && !isStandalone() && !window.localStorage.getItem(KEY)) setShow(true);
    } catch {
      // Storage refused (private mode): don't nag.
    }
  }, []);

  if (!show) return null;
  const close = () => {
    try {
      window.localStorage.setItem(KEY, String(Date.now()));
    } catch {
      // Nothing to remember it in.
    }
    setShow(false);
  };

  return (
    <div className="fixed inset-x-3 bottom-20 z-[70] rounded-xl border border-brand-border bg-white p-4 shadow-xl md:hidden">
      <button type="button" aria-label="Dismiss" onClick={close} className="absolute right-2 top-2 rounded p-1 text-brand-muted">
        <FiX className="h-4 w-4" />
      </button>
      <p className="pr-6 text-sm font-semibold text-brand-dark">Get free agency alerts on your iPhone</p>
      <p className="mt-1 text-sm text-brand-muted">
        Tap <FiShare className="inline h-4 w-4 align-text-bottom" /> Share, then <span className="font-medium">Add to Home
        Screen</span>. Open AVORA from the Home Screen and turn on push in Settings → Profile.
      </p>
      <button type="button" onClick={close} className="mt-3 rounded-lg bg-brand-cta px-3 py-1.5 text-sm font-semibold text-white">
        Got it
      </button>
    </div>
  );
}
