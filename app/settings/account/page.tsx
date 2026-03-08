import { User } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAuthSession } from "@/lib/auth-session";
import { currentUserContext } from "@/lib/user-context";

export default async function AccountSettingsPage() {
  const session = await requireAuthSession("/settings/account");
  const { user } = await currentUserContext({ userId: session.userId });

  return (
    <div className="space-y-8 pt-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Account Settings</h1>
        <p className="mt-1 text-muted-foreground">Manage your profile and preferences</p>
      </div>
      <Card className="accent-top-emerald">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/10">
              <User className="size-5 text-emerald-500" />
            </div>
            <div>
              <CardTitle>Profile</CardTitle>
              <CardDescription>Session-backed account details from Better Auth.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <dl className="space-y-3">
            {([
              ["User ID", user.id],
              ["Email", session.email ?? "Not available"],
              ["Name", session.name ?? "Not available"],
              ["Locale", user.locale],
              ["Plan", user.plan],
            ] as const).map(([label, value]) => (
              <div key={label} className="flex items-center justify-between rounded-xl border px-4 py-3 text-sm transition-colors hover:bg-accent/50">
                <span className="text-muted-foreground">{label}</span>
                {label === "Plan" ? (
                  <span className="rounded-full bg-emerald-500/10 px-3 py-0.5 text-xs font-semibold text-emerald-600 ring-1 ring-inset ring-emerald-500/20 dark:text-emerald-400">{value}</span>
                ) : (
                  <span className="font-medium text-foreground">{value}</span>
                )}
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
