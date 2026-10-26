"use client";

import { useDeferredValue, useEffect, useState } from "react";
import { renderMarkdown } from "@/lib/markdown";
import { Pane, PaneGrid } from "../pane";
import { useToolInput } from "../tool-context";

const SAMPLE = `# Markdown preview

Write **GitHub-flavoured Markdown** and see the result instantly.

## Features
- [x] Tables, task lists and ~~strikethrough~~
- [ ] Fenced code blocks
- Links like [Atlas Workspace](https://example.com)

| Tool | Category |
| --- | --- |
| JSON Formatter | JSON |
| Case Converter | Text |

\`\`\`ts
const greet = (name: string) => \`Hello, \${name}!\`;
\`\`\`

> HTML in Markdown is sanitised, so <script>alert("x")</script> never runs.
`;

export default function MarkdownPreviewTool() {
  const [input, setInput] = useToolInput(SAMPLE);
  const deferred = useDeferredValue(input);
  const [html, setHtml] = useState("");

  useEffect(() => {
    let cancelled = false;
    void renderMarkdown(deferred).then((h) => !cancelled && setHtml(h));
    return () => {
      cancelled = true;
    };
  }, [deferred]);

  return (
    <PaneGrid>
      <Pane id="md-input" label="Markdown" value={input} onChange={setInput} language="markdown" onSample={() => setInput(SAMPLE)} onClear={() => setInput("")} upload=".md,.markdown,text/markdown,text/plain" download={{ filename: "document", format: "md" }} />
      <Pane id="md-preview" label="Preview" value={html} copy download={{ filename: "document", format: "html" }} footer={<span>Rendered locally and sanitised with DOMPurify.</span>}>
        {/* Sanitised HTML; see renderMarkdown(). */}
        <div className="prose-atlas scrollbar-thin h-full overflow-auto px-5 py-4" dangerouslySetInnerHTML={{ __html: html }} />
      </Pane>
    </PaneGrid>
  );
}
