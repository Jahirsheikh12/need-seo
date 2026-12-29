import type { Metadata } from "next";
import { SignOutButton } from "@/components/seo/sign-out-button";
import { requireAuthSession } from "@/lib/auth-session";
import { currentUserContext } from "@/lib/user-context";

export const metadata: Metadata = { title: "Account" };

export default async function AccountSettingsPage() {
  const session = await requireAuthSession("/settings/account");
  const { user } = await currentUserContext({ userId: session.userId });

  return (
    <section>
      <h2 className="text-2xl">Your details</h2>
      <dl className="mt-4 divide-y border-y">
        {[["Name", session.name || "Not set"], ["Email", session.email || "Not set"], ["Language", user.locale], ["Account ID", user.id]].map(([label, value]) => (
          <div key={label} className="grid gap-1 py-4 sm:grid-cols-[10rem_1fr] sm:gap-6">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0 break-words">{value}</dd>
          </div>
        ))}
      </dl>
      {/* The sidebar has this on desktop; a phone reaches it here. */}
      <div className="mt-8 lg:hidden"><SignOutButton /></div>
    </section>
  );
}
