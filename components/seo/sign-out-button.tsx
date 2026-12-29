"use client";

import { useAccount } from "@/components/seo/use-account";
import { Button } from "@/components/ui/button";

export function SignOutButton() {
  const { signOut, signingOut } = useAccount();
  return <Button variant="outline" onClick={signOut} disabled={signingOut}>{signingOut ? "Signing out" : "Sign out"}</Button>;
}
