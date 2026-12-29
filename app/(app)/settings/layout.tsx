import { SettingsNav } from "@/components/seo/settings-nav";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="max-w-3xl">
      <h1 className="text-4xl sm:text-5xl">Settings</h1>
      <SettingsNav />
      {children}
    </div>
  );
}
