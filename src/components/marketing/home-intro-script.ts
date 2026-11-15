/** Runs in the root head before content can paint; does not depend on React. */
export function prepareHomeIntro() {
  try {
    if (location.pathname !== "/") return;
    const root = document.documentElement;
    if (root.dataset.homeIntro === "active" || root.dataset.reduceMotion === "true" || matchMedia("(prefers-reduced-motion: reduce)").matches || sessionStorage.getItem("toolnest.home-intro.seen")) return;
    sessionStorage.setItem("toolnest.home-intro.seen", "1");
    root.dataset.homeIntro = "active";
    root.dataset.introStarted = String(Date.now());
    setTimeout(() => {
      const dialog = document.getElementById("toolnest-home-intro") as HTMLDialogElement | null;
      if (dialog?.open) dialog.close();
      root.removeAttribute("data-home-intro");
    }, 4500);
  } catch { document.documentElement.removeAttribute("data-home-intro"); }
}
export const homeIntroInitScript = `(${prepareHomeIntro.toString()})();`;

/** Also called on hydration; idempotent, so it never opens an intro a second time. */
export function startHomeIntro() {
  const root = document.documentElement;
  const dialog = document.getElementById("toolnest-home-intro") as HTMLDialogElement | null;
  if (!dialog || root.dataset.homeIntro !== "active" || dialog.dataset.bound) return;
  dialog.dataset.bound = "true";
  const finish = () => { if (dialog.open) dialog.close(); root.removeAttribute("data-home-intro"); };
  const remaining = 3500 - (Date.now() - Number(root.dataset.introStarted || 0));
  if (remaining <= 0 || matchMedia("(prefers-reduced-motion: reduce)").matches || root.dataset.reduceMotion === "true") { finish(); return; }
  dialog.addEventListener("close", () => root.removeAttribute("data-home-intro"));
  dialog.addEventListener("click", finish);
  dialog.addEventListener("cancel", finish);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const onMotion = () => { if (motion.matches) finish(); };
  motion.addEventListener("change", onMotion);
  try { dialog.showModal(); } catch { finish(); return; }
  setTimeout(() => { finish(); motion.removeEventListener("change", onMotion); }, remaining);
}

export const homeIntroStartScript = `(${startHomeIntro.toString()})();`;
