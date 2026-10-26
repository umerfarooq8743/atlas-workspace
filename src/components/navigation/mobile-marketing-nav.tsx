"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MARKETING_LINKS } from "@/config/navigation";

export function MobileMarketingNav() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="icon-sm" variant="ghost" className="md:hidden" aria-label="Open menu" onClick={() => setOpen(true)}>
        <Menu />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Menu</DialogTitle>
            <DialogDescription className="sr-only">Site navigation</DialogDescription>
          </DialogHeader>
          <nav aria-label="Mobile" className="px-3 pb-5">
            <ul className="space-y-1">
              {[...MARKETING_LINKS, { label: "My Documents", href: "/documents/", icon: MARKETING_LINKS[0]!.icon }].map((l) => (
                <li key={l.href}>
                  <Link href={l.href} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium hover:bg-accent">
                    <l.icon className="size-4 text-muted-foreground" aria-hidden />
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </DialogContent>
      </Dialog>
    </>
  );
}
