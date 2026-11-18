import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/menu";

describe("DropdownMenuItem", () => {
  it("renders an asChild link as the menu item itself (regression: Slot got two children)", () => {
    render(
      <DropdownMenu open>
        <DropdownMenuTrigger>Open</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem asChild>
            <a href="/invoices/?new=quote">New quotation</a>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    const item = screen.getByRole("menuitem", { name: "New quotation" });
    expect(item.tagName).toBe("A");
    expect(item.getAttribute("href")).toBe("/invoices/?new=quote");
  });

  it("still shows a keyboard shortcut on regular items", () => {
    render(
      <DropdownMenu open>
        <DropdownMenuTrigger>Open</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem shortcut="Ctrl+D">Duplicate</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    expect(screen.getByRole("menuitem").textContent).toBe("DuplicateCtrl+D");
  });
});
