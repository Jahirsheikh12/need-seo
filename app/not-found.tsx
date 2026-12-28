import Link from "next/link";
import { LostCrawlerArt } from "@/components/seo/art";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center py-16 text-center">
      <LostCrawlerArt className="w-full max-w-md" />
      <h1 className="m-rise mt-10 text-4xl font-bold sm:text-5xl">This link goes nowhere</h1>
      <p className="m-rise mt-4 text-muted-foreground" style={{ "--d": "80ms" } as React.CSSProperties}>
        Error 404. The page you are looking for was not found.
      </p>
      <Button asChild size="lg" className="mt-8">
        <Link href="/">Go to home</Link>
      </Button>
    </div>
  );
}
