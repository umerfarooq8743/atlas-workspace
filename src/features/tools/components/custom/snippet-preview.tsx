"use client";

import { useDeferredValue } from "react";
import { Pane } from "../pane";
import { useToolInput } from "../tool-context";
import { SandboxFrame } from "./sandbox-frame";

const HTML = `<div class="stack">
  <span class="pill">New</span>
  <h1>Hello, Toolnest</h1>
  <p>Edit the HTML and CSS panes; the preview updates instantly.</p>
  <button class="btn">Primary action</button>
</div>`;

const CSS = `.stack { display: grid; gap: 12px; max-width: 420px; font-family: system-ui, sans-serif; }
.pill { justify-self: start; padding: 2px 10px; border-radius: 999px; background: #e0f2f1; color: #0f6e78; font-size: 12px; font-weight: 600; }
h1 { margin: 0; font-size: 32px; letter-spacing: -0.02em; }
p { margin: 0; color: #555; }
.btn { justify-self: start; padding: 10px 16px; border: 0; border-radius: 10px; background: #0f6e78; color: white; font-weight: 600; }`;

export default function SnippetPreviewTool() {
  const [html, setHtml] = useToolInput(HTML, "input");
  const [css, setCss] = useToolInput(CSS, "secondary");
  const h = useDeferredValue(html);
  const c = useDeferredValue(css);
  return (
    <div className="grid gap-4 lg:h-[max(32rem,calc(100dvh-18rem))] lg:grid-cols-[1fr_1fr_1.2fr]">
      <Pane id="sp-html" label="HTML" value={html} onChange={setHtml} language="html" onClear={() => setHtml("")} onSample={() => setHtml(HTML)} />
      <Pane id="sp-css" label="CSS" value={css} onChange={setCss} language="css" onClear={() => setCss("")} onSample={() => setCss(CSS)} />
      <Pane id="sp-preview" label="Preview" value={`<style>${css}</style>\n${html}`} copy download={{ filename: "snippet", format: "html" }} footer={<span>Sandboxed: scripts and network requests are blocked.</span>}>
        <SandboxFrame html={h} css={c} title="Snippet preview" />
      </Pane>
    </div>
  );
}
