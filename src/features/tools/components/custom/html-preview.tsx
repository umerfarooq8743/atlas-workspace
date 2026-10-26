"use client";

import { useDeferredValue, useState } from "react";
import { Monitor, Smartphone, Tablet } from "lucide-react";
import { Segmented, Switch } from "@/components/ui/primitives";
import { Pane, PaneGrid } from "../pane";
import { useToolInput } from "../tool-context";
import { SandboxFrame } from "./sandbox-frame";

const SAMPLE = `<style>
  .card { max-width: 420px; padding: 24px; border-radius: 16px; background: linear-gradient(135deg,#0f6e78,#14b8a6); color: white; font-family: system-ui; }
  .card h2 { margin: 0 0 8px; }
</style>
<div class="card">
  <h2>Sandboxed preview</h2>
  <p>Scripts are blocked, so this alert never runs:</p>
  <button onclick="alert('blocked')">Try me</button>
</div>
<script>document.body.innerHTML = 'scripts are disabled';</script>`;

const WIDTHS = { desktop: "100%", tablet: "768px", mobile: "375px" } as const;

export default function HtmlPreviewTool() {
  const [input, setInput] = useToolInput(SAMPLE);
  const deferred = useDeferredValue(input);
  const [device, setDevice] = useState<keyof typeof WIDTHS>("desktop");
  const [remote, setRemote] = useState(false);

  return (
    <PaneGrid>
      <Pane id="hp-input" label="HTML" value={input} onChange={setInput} language="html" onSample={() => setInput(SAMPLE)} onClear={() => setInput("")} upload=".html,.htm,text/html" />
      <Pane
        id="hp-preview"
        label="Preview"
        value={input}
        toolbar={
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground" title="Allow images, fonts and styles from the internet">
              <Switch checked={remote} onCheckedChange={setRemote} aria-label="Allow remote assets" /> Remote assets
            </label>
            <Segmented
              size="xs"
              label="Preview width"
              value={device}
              onValueChange={setDevice}
              options={[
                { value: "desktop", label: "", icon: <Monitor />, title: "Desktop" },
                { value: "tablet", label: "", icon: <Tablet />, title: "Tablet (768px)" },
                { value: "mobile", label: "", icon: <Smartphone />, title: "Mobile (375px)" },
              ]}
            />
          </div>
        }
        footer={<span>Scripts, forms and network requests are blocked{remote ? " (except remote assets)" : ""}.</span>}
      >
        <div className="checkerboard flex h-full justify-center overflow-auto">
          <div className="h-full bg-white shadow-sm" style={{ width: WIDTHS[device], maxWidth: "100%" }}>
            <SandboxFrame html={deferred} allowRemote={remote} title="HTML preview" />
          </div>
        </div>
      </Pane>
    </PaneGrid>
  );
}
