"use client";
import { Button } from "@/components/ui/button";
export default function IntelligenceError({ reset }: { reset: () => void }) {
  return (
    <section className="m-6 rounded-2xl border border-border bg-surface p-6">
      <h2 className="text-lg font-semibold">Intelligence could not open</h2>
      <p className="my-3 text-sm text-muted-foreground">
        Your saved documents remain in browser storage. Retry to reopen this
        view.
      </p>
      <Button onClick={reset}>Try again</Button>
    </section>
  );
}
