"use client";

import * as React from "react";
import { ContextMenu as Menu } from "radix-ui";
import { cn } from "@/lib/utils";

/* Right-click / long-press menu with the same look as DropdownMenu. */

export const ContextMenu = Menu.Root;
export const ContextMenuTrigger = Menu.Trigger;

export const ContextMenuContent = React.forwardRef<React.ComponentRef<typeof Menu.Content>, React.ComponentPropsWithoutRef<typeof Menu.Content>>(function ContextMenuContent({ className, ...props }, ref) {
  return (
    <Menu.Portal>
      <Menu.Content
        ref={ref}
        className={cn("z-[var(--z-popover)] min-w-52 overflow-hidden rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg data-[state=open]:animate-scale-in", className)}
        {...props}
      />
    </Menu.Portal>
  );
});

export const ContextMenuItem = React.forwardRef<React.ComponentRef<typeof Menu.Item>, React.ComponentPropsWithoutRef<typeof Menu.Item> & { destructive?: boolean; shortcut?: string }>(function ContextMenuItem(
  { className, destructive, shortcut, children, ...props },
  ref,
) {
  return (
    <Menu.Item
      ref={ref}
      className={cn(
        "relative flex cursor-default select-none items-center gap-2 rounded-md px-2 py-1.5 text-[13px] outline-none transition-colors data-[highlighted]:bg-accent data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground",
        destructive && "text-destructive data-[highlighted]:bg-destructive-soft [&_svg]:text-destructive",
        className,
      )}
      {...props}
    >
      {children}
      {shortcut && <span className="ml-auto pl-4 text-[11px] tracking-wide text-muted-foreground">{shortcut}</span>}
    </Menu.Item>
  );
});

export function ContextMenuSeparator({ className }: { className?: string }) {
  return <Menu.Separator className={cn("-mx-1 my-1 h-px bg-border", className)} />;
}
