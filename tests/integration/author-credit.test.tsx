import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AuthorCredit, AuthorSidebarCredit, AuthorSpotlight } from "@/components/common/author-credit";
import { author, authorLinkLabel } from "@/config/author";

const expectNewTab = (link: HTMLElement, rel: string) => {
  expect(link).toHaveAttribute("target", "_blank");
  expect(link).toHaveAttribute("rel", rel);
};

describe("AuthorCredit", () => {
  it("names the author and links every profile with an accessible name", () => {
    render(<AuthorCredit />);
    expect(screen.getByText(/designed & engineered by/i)).toBeInTheDocument();

    const name = screen.getByRole("link", { name: "Umer Farooq" });
    expect(name).toHaveAttribute("href", "https://dev-umerfarooq.vercel.app");
    expectNewTab(name, "author noopener");

    const list = screen.getByRole("list", { name: "Umer Farooq online" });
    expect(within(list).getAllByRole("link").map((l) => l.getAttribute("href"))).toEqual(author.profiles.map((p) => p.href));
    expectNewTab(within(list).getByRole("link", { name: "Umer Farooq’s portfolio (opens in a new tab)" }), "author noopener");
    expectNewTab(within(list).getByRole("link", { name: "Umer Farooq on GitHub (opens in a new tab)" }), "noopener noreferrer");
    expectNewTab(within(list).getByRole("link", { name: "Umer Farooq on LinkedIn (opens in a new tab)" }), "noopener noreferrer");
  });
});

describe("AuthorSidebarCredit", () => {
  it("links the portfolio and announces the new tab", () => {
    render(<AuthorSidebarCredit />);
    const link = screen.getByRole("link", { name: "Umer Farooq’s portfolio (opens in a new tab)" });
    expect(link).toHaveAttribute("href", "https://dev-umerfarooq.vercel.app");
    expectNewTab(link, "author noopener");
  });
});

describe("AuthorSpotlight", () => {
  it("renders a labelled section with the credit sentence and three profile cards", () => {
    render(<AuthorSpotlight />);
    const section = screen.getByRole("region", { name: "Umer Farooq" });
    expect(within(section).getByRole("heading", { level: 2, name: "Umer Farooq" })).toBeInTheDocument();
    expect(within(section).getByText("Full-stack software engineer")).toBeInTheDocument();
    expect(
      within(section).getByText(
        "Toolnest — every tool, studio and template — is designed and built end to end by Umer Farooq, a full-stack software engineer who builds business platforms, integrations and AI features.",
      ),
    ).toBeInTheDocument();
    for (const profile of author.profiles) {
      const card = within(section).getByRole("link", { name: authorLinkLabel(profile) });
      expect(card).toHaveAttribute("href", profile.href);
      expect(card).toHaveTextContent(profile.handle);
    }
  });
});
