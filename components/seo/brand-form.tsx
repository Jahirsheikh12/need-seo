"use client";

import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ReportBrand } from "@/lib/brand";

export function BrandForm({ brand }: { brand: ReportBrand }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    setStatus(null);
    try {
      const response = await fetch("/api/settings/brand", { method: "POST", body: new FormData(form) });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "That didn't work. Try again.");
      form.querySelector<HTMLInputElement>("#brand-logo")!.value = "";
      setStatus({ ok: true, text: "Saved" });
      router.refresh();
    } catch (cause) {
      setStatus({ ok: false, text: cause instanceof TypeError ? "We couldn't reach the server. Try again." : cause instanceof Error ? cause.message : "That didn't work. Try again." });
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div className="grid gap-6 sm:grid-cols-[1fr_8rem]">
        <div>
          <label htmlFor="brand-name" className="block text-[15px] font-medium">Name</label>
          <Input id="brand-name" name="name" defaultValue={brand.name} maxLength={80} autoComplete="organization" className="mt-2" />
        </div>
        <div>
          <label htmlFor="brand-color" className="block text-[15px] font-medium">Colour</label>
          <input id="brand-color" name="color" type="color" defaultValue={brand.color ?? "#1a4be0"} className="mt-2 h-11 w-full cursor-pointer rounded-md border border-input bg-background p-1" />
        </div>
      </div>
      <div>
        <label htmlFor="brand-logo" className="block text-[15px] font-medium">Logo</label>
        {brand.logo ? (
          <div className="mt-3 flex flex-wrap items-center gap-6">
            {/* eslint-disable-next-line @next/next/no-img-element -- a data address has nothing to optimise */}
            <img src={brand.logo} alt="Your logo now" className="max-h-14 max-w-48 rounded-md bg-white object-contain p-1" />
            <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="removeLogo" value="1" className="size-4 accent-primary" />Remove it</label>
          </div>
        ) : null}
        <input id="brand-logo" name="logo" type="file" accept="image/png,image/jpeg" aria-describedby="brand-logo-note" className="mt-3 block w-full text-[15px] file:mr-4 file:h-11 file:cursor-pointer file:rounded-md file:border file:border-input file:bg-background file:px-4 file:font-medium" />
        <p id="brand-logo-note" className="mt-2 text-sm text-muted-foreground">PNG or JPEG, under 300 KB.</p>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={pending} className="max-sm:w-full">{pending ? <LoaderCircle className="animate-spin" /> : null}{pending ? "Saving" : "Save brand"}</Button>
        {status ? <p role={status.ok ? "status" : "alert"} className={status.ok ? "text-good" : "text-destructive"}>{status.text}</p> : null}
      </div>
    </form>
  );
}
