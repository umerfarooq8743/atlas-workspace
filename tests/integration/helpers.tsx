import { vi } from "vitest";
import type { ReactNode } from "react";
import { Providers } from "@/components/providers";

export const router = { push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn(), refresh: vi.fn(), forward: vi.fn() };
export let searchParams = new URLSearchParams();

export function setSearchParams(value: string) {
  searchParams = new URLSearchParams(value);
}

vi.mock("next/navigation", () => ({
  useRouter: () => router,
  useSearchParams: () => searchParams,
  usePathname: () => "/",
}));

export function Wrapper({ children }: { children: ReactNode }) {
  return <Providers>{children}</Providers>;
}
