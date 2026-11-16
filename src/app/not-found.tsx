import Link from "next/link";
import { Compass } from "lucide-react";
import { Logo } from "@/components/common/logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <Logo />
      <Compass className="mt-12 size-10 text-primary" aria-hidden />
      <h1 className="mt-4 font-display text-5xl tracking-tight">Off the map</h1>
      <p className="mt-3 max-w-md text-muted-foreground">This page doesn&apos;t exist. If you were opening a document, it lives in the browser where you created it.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button asChild variant="primary">
          <Link href="/">Go home</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/documents/">My Documents</Link>
        </Button>
      </div>
    </main>
  );
}
