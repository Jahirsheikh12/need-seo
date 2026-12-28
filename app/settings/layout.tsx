import { SettingsNav } from "@/components/seo/settings-nav";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl pt-10 sm:pt-14">
      <SettingsNav />
      {children}
    </div>
  );
}
