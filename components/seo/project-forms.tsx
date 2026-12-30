"use client";

import { type FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Download, LoaderCircle, RefreshCw } from "lucide-react";
import { isWebAddress, lines } from "@/components/seo/tool-specs";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { authClient } from "@/lib/auth-client";
import type { SitePage } from "@/lib/contracts";
import { downloadText, toCsv } from "@/lib/csv";
import { sendJson } from "@/lib/post-json";
import { SEARCH_CONSOLE_SCOPE } from "@/lib/search-console-scope";

/** One request at a time, with its error to show. */
function useRequest() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(task: () => Promise<void>) {
    setPending(true);
    setError(null);
    try {
      await task();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "That didn't work. Try again.");
    } finally {
      setPending(false);
    }
  }
  return { pending, error, setError, run };
}

const Problem = ({ text }: { text: string | null }) => (text ? <p role="alert" className="mt-3 font-medium text-destructive">{text}</p> : null);

export function AddProject() {
  const router = useRouter();
  const { pending, error, setError, run } = useRequest();
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const url = String(new FormData(event.currentTarget).get("url") ?? "");
    if (!isWebAddress(url)) return setError("Enter a site address, such as yoursite.com.");
    void run(async () => {
      const { projectId } = await sendJson<{ projectId: string }>("/api/projects", { url });
      router.push(`/projects/${projectId}`);
    });
  }
  return (
    <form onSubmit={onSubmit} noValidate className="max-w-2xl">
      <label htmlFor="project-url" className="mb-2 block text-[15px] font-medium">Site address</label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input id="project-url" name="url" inputMode="url" autoComplete="url" autoCapitalize="none" spellCheck={false} placeholder="yoursite.com" aria-invalid={error ? true : undefined} className="h-12 sm:flex-1" />
        <Button type="submit" size="lg" disabled={pending}>{pending ? "Adding" : "Add site"}{pending ? <LoaderCircle className="animate-spin" /> : <ArrowRight />}</Button>
      </div>
      <Problem text={error} />
    </form>
  );
}

export function ProjectControls({ projectId, running, weekly, canCheckWeekly }: { projectId: string; running: boolean; weekly: boolean; canCheckWeekly: boolean }) {
  const router = useRouter();
  const { pending, error, run } = useRequest();
  const [on, setOn] = useState(weekly);

  // The page itself knows when the audit is done, so ask it again
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => router.refresh(), 4_000);
    return () => clearInterval(timer);
  }, [running, router]);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Button disabled={pending || running} onClick={() => run(async () => { await sendJson(`/api/projects/${projectId}/audit`); router.refresh(); })}>
          {running ? <LoaderCircle className="animate-spin" /> : <RefreshCw />}{running ? "Reading the site" : "Audit again"}
        </Button>
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <Switch
            checked={on && canCheckWeekly}
            disabled={!canCheckWeekly || pending}
            onCheckedChange={(next) => run(async () => { await sendJson(`/api/projects/${projectId}`, { weekly: next }, "PATCH"); setOn(next); })}
          />
          <span>Check every week<span className="block text-sm text-muted-foreground">{canCheckWeekly ? "We email you only when something gets worse." : "Comes with a paid plan."}</span></span>
        </label>
      </div>
      <Problem text={error} />
    </div>
  );
}

export function DeleteProject({ projectId, site }: { projectId: string; site: string }) {
  const router = useRouter();
  const { pending, error, run } = useRequest();
  return (
    <Dialog>
      <DialogTrigger asChild><Button variant="outline">Delete this project</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {site}?</DialogTitle>
          <DialogDescription>This removes its audits and history for good. Your website isn&apos;t touched.</DialogDescription>
        </DialogHeader>
        <Button variant="destructive" disabled={pending} onClick={() => run(async () => { await sendJson(`/api/projects/${projectId}`, undefined, "DELETE"); router.push("/projects"); router.refresh(); })}>
          {pending ? "Deleting" : "Delete project"}
        </Button>
        <Problem text={error} />
      </DialogContent>
    </Dialog>
  );
}

export function AiAnswersForm({ projectId, brand, questions }: { projectId: string; brand: string; questions: string[] }) {
  const router = useRouter();
  const { pending, error, setError, run } = useRequest();
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const asked = lines(String(form.get("questions")));
    if (!String(form.get("brand")).trim()) return setError("Enter your brand's name.");
    if (!asked.length || asked.length > 3) return setError("Enter one to three questions, one per line.");
    void run(async () => {
      await sendJson(`/api/projects/${projectId}/ai-answers`, { brand: form.get("brand"), questions: asked });
      router.refresh();
    });
  }
  return (
    <form onSubmit={onSubmit} noValidate className="rounded-2xl border bg-card p-5 sm:p-7">
      <label htmlFor="ai-brand" className="block text-[15px] font-medium">Brand name</label>
      <Input id="ai-brand" name="brand" defaultValue={brand} maxLength={80} className="mt-2" />
      <label htmlFor="ai-questions" className="mt-6 block text-[15px] font-medium">Questions a customer might ask</label>
      <Textarea id="ai-questions" name="questions" rows={3} defaultValue={questions.join("\n")} aria-describedby="ai-questions-note" placeholder={"What are the best trail running shoes for mud?\nWhere can I buy trail shoes online?"} className="mt-2" />
      <p id="ai-questions-note" className="mt-2 text-sm text-muted-foreground">One per line, up to three. Leave your brand out of them. Uses one AI credit.</p>
      <Button type="submit" disabled={pending} className="mt-6">{pending ? "Asking" : "Ask the AI"}{pending ? <LoaderCircle className="animate-spin" /> : <ArrowRight />}</Button>
      <Problem text={error} />
    </form>
  );
}

export function ConnectSearchConsole({ label = "Connect Search Console" }: { label?: string }) {
  const { pending, error, run } = useRequest();
  const connect = () => run(async () => {
    const back = window.location.pathname;
    const { error: refused } = await authClient.linkSocial({
      provider: "google",
      scopes: [SEARCH_CONSOLE_SCOPE],
      callbackURL: back,
      errorCallbackURL: `${back}?search=refused`,
      // Google only sends the key for later visits when it asks for consent
      additionalParams: { access_type: "offline", prompt: "consent select_account" },
    });
    if (refused) throw new Error("Google sign-in didn't open. Try again.");
  });
  return <div><Button variant="outline" disabled={pending} onClick={connect}>{label}</Button><Problem text={error} /></div>;
}

export function PagesCsv({ pages, site }: { pages: SitePage[]; site: string }) {
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => downloadText(`${site}.csv`, toCsv([["Page", "Score", "Title", "Description", "Hidden from search", "Links in"], ...pages.map((page) => [page.url, page.score, page.title, page.description, page.noindex ? "Yes" : "No", page.linksIn])]), "text/csv;charset=utf-8")}
    >
      <Download />CSV
    </Button>
  );
}
