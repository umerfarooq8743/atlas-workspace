"use client";

import { useLayoutEffect } from "react";
import { ArrowRight } from "lucide-react";
import { LogoMark } from "@/components/common/logo";
import { homeIntroStartScript, prepareHomeIntro, startHomeIntro } from "./home-intro-script";

/** Server-rendered first; the native dialog opens before hydration. */
export function HomeIntro() {
  useLayoutEffect(() => {
    prepareHomeIntro();
    startHomeIntro();
    document.documentElement.removeAttribute("data-intro-boot");
    return () => {
      if (window.location.pathname !== "/") document.documentElement.removeAttribute("data-home-intro");
    };
  }, []);
  return <>
    <dialog id="toolnest-home-intro" aria-labelledby="intro-title" aria-describedby="intro-description" suppressHydrationWarning className="atlas-intro fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none flex-col items-center justify-center overflow-hidden border-0 p-6 text-center text-white outline-none">
      <div aria-hidden className="atlas-intro-orbit" />
      <LogoMark className="atlas-intro-mark size-24 rounded-3xl" />
      <h2 id="intro-title" className="relative mt-8 font-display text-4xl">Tool<span className="text-indigo-300">nest</span></h2>
      <p id="intro-description" className="relative mt-3 text-sm text-indigo-100/70">Your everyday tools. One thoughtful workspace.</p>
      <div aria-hidden className="atlas-intro-progress mt-8 h-px w-32 overflow-hidden bg-white/10" />
      <button type="button" autoFocus className="absolute bottom-10 inline-flex min-h-11 items-center gap-3 rounded-full border border-white/20 px-5 text-xs text-indigo-100 transition-colors hover:bg-white/10">Skip intro <ArrowRight className="size-3.5" aria-hidden /><span className="text-white/50">Esc</span></button>
    </dialog>
    <script dangerouslySetInnerHTML={{ __html: homeIntroStartScript }} />
  </>;
}
