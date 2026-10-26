"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Segmented, Slider } from "@/components/ui/primitives";
import { downloadBlob, downloadText } from "@/lib/export/download";
import { Panel } from "./shared";

type Kind = "url" | "text" | "wifi" | "email" | "vcard";

function escapeWifi(s: string) {
  return s.replace(/([\\;,:"])/g, "\\$1");
}

export default function QrGeneratorTool() {
  const [kind, setKind] = useState<Kind>("url");
  const [url, setUrl] = useState("https://example.com");
  const [text, setText] = useState("Hello from Atlas Workspace");
  const [wifi, setWifi] = useState({ ssid: "Office", password: "", security: "WPA", hidden: false });
  const [email, setEmail] = useState({ to: "hello@example.com", subject: "Hi", body: "" });
  const [vcard, setVcard] = useState({ name: "Zoë Okafor", org: "Atlas", title: "Designer", phone: "+44 20 7946 0321", email: "zoe@example.com", url: "https://zoe.design" });
  const [ecl, setEcl] = useState<"L" | "M" | "Q" | "H">("M");
  const [size, setSize] = useState(320);
  const [fg, setFg] = useState("#111827");
  const [bg, setBg] = useState("#ffffff");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState<string | null>(null);

  const payload = useMemo(() => {
    switch (kind) {
      case "url":
        return url.trim();
      case "text":
        return text;
      case "wifi":
        return `WIFI:T:${wifi.security};S:${escapeWifi(wifi.ssid)};${wifi.security !== "nopass" ? `P:${escapeWifi(wifi.password)};` : ""}${wifi.hidden ? "H:true;" : ""};`;
      case "email":
        return `mailto:${email.to}?${new URLSearchParams({ subject: email.subject, body: email.body }).toString().replace(/\+/g, "%20")}`;
      case "vcard":
        return ["BEGIN:VCARD", "VERSION:3.0", `FN:${vcard.name}`, `ORG:${vcard.org}`, `TITLE:${vcard.title}`, `TEL:${vcard.phone}`, `EMAIL:${vcard.email}`, `URL:${vcard.url}`, "END:VCARD"].join("\n");
    }
  }, [kind, url, text, wifi, email, vcard]);

  useEffect(() => {
    let cancelled = false;
    void import("qrcode").then((QR) => {
      if (cancelled || !canvasRef.current) return;
      if (!payload) {
        setError("Enter some content to encode.");
        return;
      }
      QR.toCanvas(canvasRef.current, payload, { errorCorrectionLevel: ecl, width: size, margin: 2, color: { dark: fg, light: bg } }, (err) => {
        if (!cancelled) setError(err ? (/too big|code length overflow/i.test(err.message) ? "Too much data for a QR code. Shorten the content or lower the error correction." : err.message) : null);
      });
    });
    return () => {
      cancelled = true;
    };
  }, [payload, ecl, size, fg, bg]);

  const field = (label: string, value: string, onChange: (v: string) => void, type = "text") => (
    <label className="block text-[13px] font-medium">
      {label}
      <Input type={type} value={value} onChange={(e) => onChange(e.target.value)} className="mt-1" />
    </label>
  );

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_24rem]">
      <Panel title="Content">
        <Segmented
          className="mb-4 flex-wrap"
          label="QR type"
          value={kind}
          onValueChange={setKind}
          options={[
            { value: "url", label: "URL" },
            { value: "text", label: "Text" },
            { value: "wifi", label: "Wi-Fi" },
            { value: "email", label: "Email" },
            { value: "vcard", label: "Contact" },
          ]}
        />
        <div className="space-y-3">
          {kind === "url" && field("URL", url, setUrl, "url")}
          {kind === "text" && (
            <label className="block text-[13px] font-medium">
              Text
              <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} className="mt-1" />
            </label>
          )}
          {kind === "wifi" && (
            <>
              {field("Network name (SSID)", wifi.ssid, (v) => setWifi((w) => ({ ...w, ssid: v })))}
              <label className="block text-[13px] font-medium">
                Security
                <NativeSelect value={wifi.security} onChange={(e) => setWifi((w) => ({ ...w, security: e.target.value }))} className="mt-1">
                  <option value="WPA">WPA/WPA2/WPA3</option>
                  <option value="WEP">WEP</option>
                  <option value="nopass">None</option>
                </NativeSelect>
              </label>
              {wifi.security !== "nopass" && field("Password", wifi.password, (v) => setWifi((w) => ({ ...w, password: v })), "password")}
            </>
          )}
          {kind === "email" && (
            <>
              {field("To", email.to, (v) => setEmail((e) => ({ ...e, to: v })), "email")}
              {field("Subject", email.subject, (v) => setEmail((e) => ({ ...e, subject: v })))}
              {field("Body", email.body, (v) => setEmail((e) => ({ ...e, body: v })))}
            </>
          )}
          {kind === "vcard" && (
            <div className="grid gap-3 sm:grid-cols-2">
              {(Object.keys(vcard) as Array<keyof typeof vcard>).map((k) => (
                <div key={k}>{field(k[0]!.toUpperCase() + k.slice(1), vcard[k], (v) => setVcard((c) => ({ ...c, [k]: v })))}</div>
              ))}
            </div>
          )}
        </div>
        <div className="mt-5 grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
          <label className="block text-[13px] font-medium">
            Error correction
            <NativeSelect value={ecl} onChange={(e) => setEcl(e.target.value as "M")} className="mt-1">
              <option value="L">Low (7%)</option>
              <option value="M">Medium (15%)</option>
              <option value="Q">Quartile (25%)</option>
              <option value="H">High (30%)</option>
            </NativeSelect>
          </label>
          <div>
            <span id="qr-size" className="text-[13px] font-medium">
              Size · {size}px
            </span>
            <Slider aria-labelledby="qr-size" thumbLabel="Size" min={128} max={1024} step={16} value={[size]} onValueChange={([v]) => setSize(v ?? 320)} className="mt-3" />
          </div>
          {[
            ["Foreground", fg, setFg],
            ["Background", bg, setBg],
          ].map(([label, value, set]) => (
            <label key={label as string} className="flex items-center gap-2 text-[13px] font-medium">
              <span className="relative size-8 overflow-hidden rounded-md border border-border" style={{ background: value as string }}>
                <input type="color" value={value as string} onChange={(e) => (set as (v: string) => void)(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" aria-label={`${label} colour`} />
              </span>
              {label as string}
            </label>
          ))}
        </div>
      </Panel>
      <Panel title="QR code">
        <div className="checkerboard flex aspect-square items-center justify-center overflow-hidden rounded-lg border border-border">
          <canvas ref={canvasRef} className="max-h-full max-w-full" style={{ imageRendering: "pixelated" }} aria-label="Generated QR code" role="img" />
        </div>
        {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
        <div className="mt-4 flex gap-2">
          <Button
            variant="primary"
            className="flex-1"
            disabled={Boolean(error)}
            onClick={() => canvasRef.current?.toBlob((b) => (b ? downloadBlob(b, "qr-code.png") : toast.error("Export failed")), "image/png")}
          >
            <Download /> PNG
          </Button>
          <Button
            variant="secondary"
            className="flex-1"
            disabled={Boolean(error)}
            onClick={async () => {
              const QR = await import("qrcode");
              const svg = await QR.toString(payload, { type: "svg", errorCorrectionLevel: ecl, margin: 2, color: { dark: fg, light: bg } });
              downloadText(svg, "qr-code", "svg");
            }}
          >
            <Download /> SVG
          </Button>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Test the code with your phone before printing. Strong contrast (dark on light) scans best.</p>
      </Panel>
    </div>
  );
}
