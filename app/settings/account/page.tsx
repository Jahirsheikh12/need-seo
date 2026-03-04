import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { currentUserContext } from "@/lib/user-context";

export default async function AccountSettingsPage() {
  const { user } = await currentUserContext();

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold text-slate-900">Account Settings</h1>
      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
          <CardDescription>Better Auth API route is wired at /api/auth. UI auth flows can be layered next.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-1 text-sm text-slate-700">
          <p>User ID: {user.id}</p>
          <p>Locale: {user.locale}</p>
          <p>Plan: {user.plan}</p>
        </CardContent>
      </Card>
    </div>
  );
}
