import type { Page } from "@playwright/test";

/** Writes records straight into the app's IndexedDB (the app creates the database on load). */
export async function seed(page: Page, store: "resumes" | "notes" | "banners" | "snippets" | "datasets" | "workbooks" | "documents", records: unknown[]) {
  await page.goto("/documents/");
  await page.getByRole("heading", { name: "My Documents" }).waitFor();
  await page.evaluate(
    async ({ store, records }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const r = indexedDB.open("atlas-workspace");
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(store, "readwrite");
        for (const rec of records) tx.objectStore(store).put(rec);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    },
    { store, records },
  );
}

const entry = (id: string, i: number, bullets: number) => ({
  id,
  visible: true,
  title: `Principal Engineer, Platform Reliability ${i}`,
  subtitle: `Ørsted Łódź Société Générale ${i}`,
  field: "",
  location: "Zürich, Schweiz",
  startDate: "2015-03",
  endDate: "2019-11",
  current: false,
  url: "",
  description: "",
  bullets: Array.from({ length: bullets }, (_, b) => `Delivered measurable improvement ${i}.${b + 1} across 14 teams, reducing incidents by ${10 + b}% and saving €${b + 1}20k a year.`),
  tags: [],
});

export function longResume(id = "e2e-long", templateId = "classic") {
  const now = Date.now();
  return {
    id,
    kind: "resume",
    schemaVersion: 1,
    title: "E2E long resume",
    createdAt: now,
    updatedAt: now,
    profile: { fullName: "Zoë Łukasiewicz-Øster", headline: "Staff Engineer", email: "zoe@example.com", phone: "+48 22 123 45 67", location: "Kraków, Polska", website: "zoe.dev", linkedin: "linkedin.com/in/zoe", github: "github.com/zoe", portfolio: "" },
    settings: { templateId, accentColor: "#0f6e78", fontPairing: "template", fontScale: 1, pageSize: "A4", margin: "normal", lineHeight: "normal", dateFormat: "MMM YYYY" },
    sections: [
      { id: "s1", type: "summary", title: "Summary", visible: true, content: "Engineer with a long track record of reliable platforms.", items: [] },
      { id: "s2", type: "experience", title: "Experience", visible: true, content: "", items: Array.from({ length: 9 }, (_, i) => entry(`e${i}`, i, 6)) },
      { id: "s3", type: "skills", title: "Skills", visible: true, content: "", items: [{ ...entry("sk", 0, 0), title: "Languages", subtitle: "", location: "", startDate: "", endDate: "", tags: ["Go", "Rust", "SQL"] }] },
    ],
  };
}
