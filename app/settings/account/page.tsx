import { DetailList } from "@/components/seo/detail-list";
import { requireAuthSession } from "@/lib/auth-session";
import { currentUserContext } from "@/lib/user-context";

export default async function AccountSettingsPage() {
  const session = await requireAuthSession("/settings/account");
  const { user } = await currentUserContext({ userId: session.userId });
  const name = session.name ?? session.email ?? "";

  return (
    <div className="m-rise space-y-8">
      <div className="flex items-center gap-5">
        <span aria-hidden className="m-pop grid size-16 shrink-0 place-items-center rounded-2xl bg-primary text-2xl font-bold uppercase text-primary-foreground">
          {name.charAt(0) || "?"}
        </span>
        <div>
          <h1 className="text-3xl font-bold">Account Settings</h1>
          <p className="mt-1 text-muted-foreground">Manage your profile and preferences</p>
        </div>
      </div>
      <DetailList
        rows={[
          ["Name", session.name ?? "Not available"],
          ["Email", session.email ?? "Not available"],
          ["Locale", user.locale],
          ["Plan", user.plan],
          ["User ID", user.id],
        ]}
      />
    </div>
  );
}
