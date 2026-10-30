// Copies browser assets that ship inside npm packages into public/vendor/,
// so the static export serves them from the same origin (nothing is loaded
// from a CDN). Runs automatically before `dev` and `build`; the copies are
// git-ignored and always match the installed package versions.
//  - pdf.js worker (PDF text extraction runs off the main thread)
//  - Liberation Sans fonts (SIL Open Font License) for Unicode PDF output
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pdfjs = join(root, "node_modules", "pdfjs-dist");
const out = join(root, "public", "vendor");

const files = [
  [join(pdfjs, "build", "pdf.worker.min.mjs"), join(out, "pdfjs", "pdf.worker.min.mjs")],
  ...["Regular", "Bold", "Italic", "BoldItalic"].map((s) => [join(pdfjs, "standard_fonts", `LiberationSans-${s}.ttf`), join(out, "fonts", `LiberationSans-${s}.ttf`)]),
  [join(pdfjs, "standard_fonts", "LICENSE_LIBERATION"), join(out, "fonts", "LICENSE_LIBERATION.txt")],
];

for (const [from, to] of files) {
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
}
console.log(`Copied ${files.length} vendor assets to public/vendor/`);
