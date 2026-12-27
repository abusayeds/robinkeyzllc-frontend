"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppSelector } from "@/lib/store/hooks";
import { landingFor } from "@/lib/store/features/authSlice";

/** True when the token's own expiry has passed, or it cannot be read. */
function isExpired(token: string): boolean {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(atob(part)) as { exp?: number };
    return typeof exp === "number" && exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

/**
 * Sends an account that is still signed in past the intro, login and sign-up
 * screens to where a fresh login would land. Opening the installed app starts
 * on the intro, so without this a saved session looked like a logout.
 *
 * Returns true once it is redirecting, so the page can draw nothing meanwhile.
 * It waits for mount because the saved session is only in the browser: the
 * server always renders the signed-out page, and the first client render has
 * to match it.
 */
export function useRedirectIfSignedIn(): boolean {
  const router = useRouter();
  const { isAuthenticated, token, user } = useAppSelector((s) => s.auth);
  const [mounted, setMounted] = useState(false);

  const signedIn =
    mounted && isAuthenticated && Boolean(user) && !!token && !isExpired(token);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (signedIn) router.replace(landingFor(user));
  }, [signedIn, user, router]);

  return signedIn;
}
