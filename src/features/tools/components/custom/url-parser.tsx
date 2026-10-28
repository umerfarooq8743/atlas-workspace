"use client";

import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { parseUrl } from "../../transformations/dev";
import { buildQueryString, parseQueryString, type QueryParam } from "../../transformations/parsers";
import { ErrorText } from "./kit";
import { CopyField, Panel } from "./shared";

const SAMPLE = "https://shop.example.com:8443/products/search?q=running+shoes&size=42&color=blue&color=black&utm_source=newsletter#reviews";

export default function UrlParserTool() {
  const [url, setUrl] = useState(SAMPLE);
  const parts = useMemo(() => parseUrl(url), [url]);
  const params = useMemo(() => parseQueryString(url), [url]);
  const query = params.length ? `?${buildQueryString(params)}` : "";

  const setParams = (next: QueryParam[]) => {
    if (!parts) return;
    try {
      const u = new URL(url.trim());
      u.search = buildQueryString(next);
      setUrl(u.toString());
    } catch {
      /* invalid URL: editing disabled */
    }
  };

  return (
    <div className="space-y-4">
      <Panel title="URL">
        <Input value={url} onChange={(e) => setUrl(e.target.value)} className="font-mono text-[13px]" aria-label="URL to parse" spellCheck={false} />
        {url.trim() && !parts && <ErrorText className="mt-3">This is not an absolute URL. Include the scheme, e.g. https://</ErrorText>}
      </Panel>
      {parts && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="Components">
            <div className="space-y-2">
              <CopyField label="Protocol" value={parts.protocol} />
              <CopyField label="Host" value={parts.host} />
              <CopyField label="Port" value={parts.port} />
              <CopyField label="Path" value={parts.pathname} />
              <CopyField label="Query" value={query} />
              <CopyField label="Fragment" value={parts.hash} />
              <CopyField label="Username" value={parts.username} />
            </div>
          </Panel>
          <Panel
            title={`Query parameters (${params.length})`}
            actions={
              <Button size="xs" variant="subtle" onClick={() => setParams([...params, { key: "key", value: "value" }])}>
                <Plus /> Add
              </Button>
            }
          >
            {params.length === 0 ? (
              <p className="text-sm text-muted-foreground">No query string.</p>
            ) : (
              <ul className="space-y-2">
                {params.map((p, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <Input aria-label={`Parameter ${i + 1} name`} value={p.key} onChange={(e) => setParams(params.map((x, j) => (j === i ? { ...x, key: e.target.value } : x)))} className="h-8 w-36 font-mono text-xs" />
                    <span className="text-muted-foreground">=</span>
                    <Input aria-label={`Parameter ${i + 1} value`} value={p.value} onChange={(e) => setParams(params.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} className="h-8 flex-1 font-mono text-xs" />
                    <Button size="icon-xs" variant="subtle" aria-label={`Remove ${p.key}`} onClick={() => setParams(params.filter((_, j) => j !== i))}>
                      <Trash2 />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-muted-foreground">Values are shown decoded; editing rebuilds the URL with correct encoding. Repeated keys are kept.</p>
          </Panel>
        </div>
      )}
    </div>
  );
}
