"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PageFixes } from "@/lib/contracts";

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Built here rather than by the model, so it is always valid. `<` is escaped: a page's text can't close the script tag. */
export function schemaFor({ schemaType, title, description, faq }: PageFixes): string {
  const graph = [
    { "@type": schemaType, ...(schemaType === "Article" ? { headline: title } : { name: title }), description },
    ...(faq.length ? [{ "@type": "FAQPage", mainEntity: faq.map(({ question, answer }) => ({ "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer } })) }] : []),
  ];
  return `<script type="application/ld+json">\n${JSON.stringify({ "@context": "https://schema.org", "@graph": graph }, null, 2).replace(/</g, "\\u003c")}\n</script>`;
}

function Fix({ label, text, code, note }: { label: string; text: string; code?: boolean; note?: string }) {
  const [state, setState] = useState<"copied" | "blocked" | null>(null);
  async function copy() {
    setState(await navigator.clipboard.writeText(text).then(() => "copied" as const, () => "blocked" as const));
    setTimeout(() => setState(null), 1800);
  }
  return (
    <li className="border-t pt-4">
      <div className="flex items-center justify-between gap-3">
        <h4 className="font-medium">{label}{note ? <span className="ml-2 text-sm font-normal text-muted-foreground">{note}</span> : null}</h4>
        <Button variant="outline" size="sm" onClick={copy} aria-label={`Copy ${label.toLowerCase()}`}>{state === "copied" ? <Check className="text-good" /> : <Copy />}{state === "copied" ? "Copied" : state === "blocked" ? "Select and copy" : "Copy"}</Button>
      </div>
      {code ? <pre tabIndex={0} aria-label={label} className="mt-3 max-h-64 overflow-auto rounded-lg bg-muted p-4 font-mono text-[13px] leading-relaxed">{text}</pre> : <p className="mt-2 break-words">{text}</p>}
    </li>
  );
}

export function AiFixes({ fixes }: { fixes: PageFixes }) {
  const { title, description, heading, faq } = fixes;
  return (
    <section aria-label="Ready to paste">
      <h3 className="text-xl">Ready to paste</h3>
      <ul className="mt-4 space-y-4">
        <Fix label="Title" text={title} note={`${title.length} characters`} />
        <Fix label="Description" text={description} note={`${description.length} characters`} />
        <Fix label="Main heading" text={heading} />
        <Fix label="Title and description tags" code text={`<title>${escape(title)}</title>\n<meta name="description" content="${escape(description)}">`} />
        {faq.length ? <Fix label="Questions and answers" code text={faq.map(({ question, answer }) => `${question}\n${answer}`).join("\n\n")} /> : null}
        <Fix label="Schema markup" code text={schemaFor(fixes)} />
      </ul>
    </section>
  );
}
