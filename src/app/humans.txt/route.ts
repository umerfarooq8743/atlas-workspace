import { APP_CONFIG } from "@/config/app-config";
import { buildHumansTxt } from "@/config/author";

// Static export: generated once at build time from the author config.
export const dynamic = "force-static";

export function GET() {
  const body = buildHumansTxt({ site: APP_CONFIG.name, stack: ["Next.js", "React", "TypeScript", "Tailwind CSS"] });
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
