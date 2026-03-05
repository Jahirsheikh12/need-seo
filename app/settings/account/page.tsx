import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAuthSession } from "@/lib/auth-session";
import { currentUserContext } from "@/lib/user-context";

export default async function AccountSettingsPage() {
  const session = await requireAuthSession("/settings/account");
  const { user } = await currentUserContext({ userId: session.userId });

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold text-slate-900">Account Settings</h1>
      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
          <CardDescription>Session-backed account details from Better Auth.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-1 text-sm text-slate-700">
          <p>User ID: {user.id}</p>
          <p>Email: {session.email ?? "Not available"}</p>
          <p>Name: {session.name ?? "Not available"}</p>
          <p>Locale: {user.locale}</p>
          <p>Plan: {user.plan}</p>
        </CardContent>
      </Card>
    </div>
  );
}
