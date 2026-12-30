import type { ReportBrand } from "@/lib/brand";

/** The report owner's own logo and name. */
export function BrandHeader({ brand }: { brand: ReportBrand }) {
  return (
    <div className="mb-8 flex items-center gap-4 border-b-4 pb-5" style={{ borderColor: brand.color ?? "var(--primary)" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a data address has nothing to optimise */}
      {brand.logo ? <img src={brand.logo} alt={brand.name ? "" : "Logo"} className="max-h-14 max-w-48 object-contain" /> : null}
      {brand.name ? <p className="font-display text-2xl tracking-tight">{brand.name}</p> : null}
    </div>
  );
}
