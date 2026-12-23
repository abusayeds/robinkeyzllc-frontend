"use client";

import { useRef } from "react";
import { Provider } from "react-redux";
import { makeStore, type AppStore } from "./store";

// One store per browser tab. React's development double render runs this
// component twice on mount, and a second store made then was never used but
// still listened for focus and visibility changes: on the next one it wrote
// its stale copy back to localStorage, so a switched league reverted on reload.
let browserStore: AppStore | undefined;

function getStore(): AppStore {
  // The server keeps a store per request, never a shared one.
  if (typeof window === "undefined") return makeStore();
  browserStore ??= makeStore();
  return browserStore;
}

export default function StoreProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const storeRef = useRef<AppStore | null>(null);

  if (!storeRef.current) {
    storeRef.current = getStore();
  }

  return <Provider store={storeRef.current}>{children}</Provider>;
}
