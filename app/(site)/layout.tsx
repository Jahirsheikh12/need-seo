import { SiteFooter } from "@/components/seo/site-footer";
import { SiteHeader } from "@/components/seo/site-header";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main id="content" className="wrap min-h-[70svh] pt-28 pb-20 sm:pt-36 sm:pb-28">{children}</main>
      <SiteFooter />
    </>
  );
}
