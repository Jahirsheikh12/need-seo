"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { authClient, signOutCurrentSession } from "@/lib/auth-client";

/** The signed-in user, sign out, and sign-in links that return to the current page. */
export function useAccount() {
  const router = useRouter();
  const pathname = usePathname();
  const [signingOut, setSigningOut] = useState(false);
  const current = authClient.useSession();
  // The session can resolve before hydration; match the server's pending state until then.
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  const next = !pathname || pathname === "/" || pathname.startsWith("/sign-") ? "/dashboard" : pathname;

  async function signOut() {
    setSigningOut(true);
    try {
      await signOutCurrentSession();
      router.refresh();
      router.push("/");
    } finally {
      setSigningOut(false);
    }
  }

  return {
    user: hydrated ? (current.data?.user ?? null) : null,
    pending: !hydrated || current.isPending,
    signOut,
    signingOut,
    signInHref: `/sign-in?next=${encodeURIComponent(next)}`,
    signUpHref: `/sign-up?next=${encodeURIComponent(next)}`,
  };
}
