"use client";

import { ScanForm } from "@/components/seo/scan-form";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

/** The audit form in a dialog; on a phone it rises from the bottom, next to the thumb. */
export function NewAudit({ children }: { children: React.ReactNode }) {
  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="gap-0 rounded-2xl p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:max-w-xl max-sm:top-auto max-sm:bottom-0 max-sm:max-w-none max-sm:translate-y-0 max-sm:rounded-b-none max-sm:border-x-0 max-sm:border-b-0 max-sm:data-[state=open]:slide-in-from-bottom">
        <DialogTitle className="font-display text-2xl font-normal tracking-tight">New audit</DialogTitle>
        <DialogDescription className="mt-1 mb-5 pr-6 text-base">Enter the address of a page anyone can open.</DialogDescription>
        <ScanForm />
      </DialogContent>
    </Dialog>
  );
}
