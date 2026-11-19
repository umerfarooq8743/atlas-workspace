"use client";

import { AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignHorizontalDistributeCenter, AlignHorizontalJustifyCenter, AlignStartHorizontal, AlignStartVertical, AlignVerticalDistributeCenter, AlignVerticalJustifyCenter, ArrowDownToLine, ArrowUpToLine, Bold, Copy, Eye, EyeOff, Italic, Lock, LockOpen, MoveHorizontal, MoveVertical, Trash2 } from "lucide-react";
import { FONTS, FONT_IDS, type FontId } from "@/config/fonts";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { Segmented, Slider, Tooltip } from "@/components/ui/primitives";
import { commonValue, MIXED, type AlignTarget } from "../canvas/selection";
import type { AlignMode } from "../canvas/elements";
import type { BannerElement, EllipseElement, LineElement, RectElement, TextElement } from "../schemas/banner";
import { ColorInput, NumberInput, Section } from "./properties-panel";

/*
 * Properties for a multi-selection: arrange the layers relative to each
 * other or to the canvas, and edit what they share in one go (fonts,
 * colours, opacity, visibility). Mixed values are shown as "Mixed" and
 * only change when the user picks a new value.
 */

export interface MultiActions {
  align: (target: AlignTarget) => void;
  alignToCanvas: (mode: AlignMode) => void;
  distribute: (axis: "horizontal" | "vertical") => void;
  matchSize: (dimension: "width" | "height") => void;
  /** Apply the same patch to every selected layer of the given types (all when omitted). */
  patchAll: (patch: Partial<BannerElement>, group?: string, types?: Array<BannerElement["type"]>) => void;
  reorder: (to: "front" | "back") => void;
  duplicate: () => void;
  remove: () => void;
}

const ALIGN: Array<{ target: AlignTarget; label: string; icon: typeof AlignStartVertical }> = [
  { target: "left", label: "Align left edges", icon: AlignStartVertical },
  { target: "center", label: "Align horizontal centres", icon: AlignCenterVertical },
  { target: "right", label: "Align right edges", icon: AlignEndVertical },
  { target: "top", label: "Align top edges", icon: AlignStartHorizontal },
  { target: "middle", label: "Align vertical middles", icon: AlignCenterHorizontal },
  { target: "bottom", label: "Align bottom edges", icon: AlignEndHorizontal },
];

const CANVAS: Array<{ mode: AlignMode; label: string; icon: typeof AlignStartVertical }> = [
  { mode: "center", label: "Centre group horizontally on canvas", icon: AlignHorizontalJustifyCenter },
  { mode: "middle", label: "Centre group vertically on canvas", icon: AlignVerticalJustifyCenter },
];

const asNumber = (v: unknown, fallback: number) => (typeof v === "number" ? v : fallback);

export function MultiProperties({ elements, actions }: { elements: BannerElement[]; actions: MultiActions }) {
  const texts = elements.filter((e): e is TextElement => e.type === "text");
  const shapes = elements.filter((e): e is RectElement | EllipseElement => e.type === "rect" || e.type === "ellipse");
  const lines = elements.filter((e): e is LineElement => e.type === "line");
  const allLocked = elements.every((e) => e.locked);
  const allHidden = elements.every((e) => e.hidden);
  const opacity = commonValue(elements, "opacity");

  const font = commonValue(texts, "fontId");
  const size = commonValue(texts, "fontSize");
  const weight = commonValue(texts, "fontWeight");
  const color = commonValue(texts, "color");
  const textAlign = commonValue(texts, "align");
  const italic = commonValue(texts, "italic");
  const fill = commonValue(shapes, "fill");
  const stroke = commonValue(lines, "stroke");
  const onlyText: Array<BannerElement["type"]> = ["text"];

  return (
    <div>
      <Section title={`${elements.length} layers selected`}>
        <p className="-mt-1 text-[11px] text-muted-foreground">Shift or Ctrl + click to add or remove · drag on empty canvas to box-select · Ctrl A selects all</p>
        <div>
          <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">Align to each other</p>
          <div className="grid grid-cols-6 gap-1">
            {ALIGN.map((a) => (
              <Tooltip key={a.target} content={a.label}>
                <Button size="icon-xs" variant="secondary" aria-label={a.label} onClick={() => actions.align(a.target)}>
                  <a.icon />
                </Button>
              </Tooltip>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">Distribute</p>
            <div className="flex gap-1">
              <Tooltip content={elements.length < 3 ? "Select 3 or more layers" : "Equal horizontal spacing"}>
                <Button size="icon-xs" variant="secondary" aria-label="Distribute horizontally" disabled={elements.length < 3} onClick={() => actions.distribute("horizontal")}>
                  <AlignHorizontalDistributeCenter />
                </Button>
              </Tooltip>
              <Tooltip content={elements.length < 3 ? "Select 3 or more layers" : "Equal vertical spacing"}>
                <Button size="icon-xs" variant="secondary" aria-label="Distribute vertically" disabled={elements.length < 3} onClick={() => actions.distribute("vertical")}>
                  <AlignVerticalDistributeCenter />
                </Button>
              </Tooltip>
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">Group on canvas</p>
            <div className="flex gap-1">
              {CANVAS.map((c) => (
                <Tooltip key={c.mode} content={c.label}>
                  <Button size="icon-xs" variant="secondary" aria-label={c.label} onClick={() => actions.alignToCanvas(c.mode)}>
                    <c.icon />
                  </Button>
                </Tooltip>
              ))}
            </div>
          </div>
        </div>
        <div className="flex gap-1.5">
          <Button size="xs" variant="secondary" onClick={() => actions.matchSize("width")}>
            <MoveHorizontal /> Match width
          </Button>
          <Button size="xs" variant="secondary" onClick={() => actions.matchSize("height")}>
            <MoveVertical /> Match height
          </Button>
        </div>
      </Section>

      {texts.length > 0 && (
        <Section title={texts.length === elements.length ? "Text" : `Text (${texts.length} of ${elements.length})`}>
          <NativeSelect
            aria-label="Font for selected text"
            value={font === MIXED ? "" : String(font)}
            onChange={(e) => {
              const fontId = e.target.value as FontId;
              if (!fontId) return;
              // Keep each layer on a weight the new font really has.
              const weights = FONTS[fontId].weights;
              actions.patchAll({ fontId } as Partial<BannerElement>, undefined, onlyText);
              if (typeof weight === "number" && !weights.includes(weight)) actions.patchAll({ fontWeight: weights.includes(600) ? 600 : weights[weights.length - 1] } as Partial<BannerElement>, undefined, onlyText);
            }}
            className="h-8 text-xs"
          >
            {font === MIXED && <option value="">Mixed fonts</option>}
            {FONT_IDS.map((id) => (
              <option key={id} value={id}>
                {FONTS[id].label}
              </option>
            ))}
          </NativeSelect>
          <div className="grid grid-cols-2 gap-2">
            <NumberInput label={size === MIXED ? "Size (mixed)" : "Size"} value={asNumber(size, texts[0]!.fontSize)} min={4} max={800} onChange={(fontSize) => actions.patchAll({ fontSize: Math.round(fontSize) } as Partial<BannerElement>, "multi-size", onlyText)} suffix="px" />
            <NativeSelect aria-label="Weight for selected text" value={weight === MIXED ? "" : String(weight)} onChange={(e) => e.target.value && actions.patchAll({ fontWeight: Number(e.target.value) } as Partial<BannerElement>, undefined, onlyText)} className="h-8 text-xs">
              {weight === MIXED && <option value="">Mixed</option>}
              {[300, 400, 500, 600, 700, 800].map((w) => (
                <option key={w} value={w}>
                  Weight {w}
                </option>
              ))}
            </NativeSelect>
          </div>
          <ColorInput label={color === MIXED ? "Colour (mixed)" : "Colour"} value={typeof color === "string" ? color : texts[0]!.color} onChange={(c) => actions.patchAll({ color: c } as Partial<BannerElement>, "multi-color", onlyText)} />
          <div className="flex items-center gap-2">
            <Segmented
              label="Text alignment"
              size="xs"
              value={(textAlign === MIXED ? "" : textAlign) as "left" | "center" | "right"}
              onValueChange={(align) => actions.patchAll({ align } as Partial<BannerElement>, undefined, onlyText)}
              options={[
                { value: "left", label: "Left" },
                { value: "center", label: "Centre" },
                { value: "right", label: "Right" },
              ]}
            />
            <Tooltip content="Bold">
              <Button size="icon-xs" variant={weight === 700 ? "soft" : "secondary"} aria-label="Bold" onClick={() => actions.patchAll({ fontWeight: weight === 700 ? 400 : 700 } as Partial<BannerElement>, undefined, onlyText)}>
                <Bold />
              </Button>
            </Tooltip>
            <Tooltip content="Italic">
              <Button size="icon-xs" variant={italic === true ? "soft" : "secondary"} aria-label="Italic" onClick={() => actions.patchAll({ italic: italic !== true } as Partial<BannerElement>, undefined, onlyText)}>
                <Italic />
              </Button>
            </Tooltip>
          </div>
        </Section>
      )}

      {(shapes.length > 0 || lines.length > 0) && (
        <Section title="Colour">
          {shapes.length > 0 && <ColorInput label={fill === MIXED ? `Fill (${shapes.length}, mixed)` : `Fill (${shapes.length})`} value={typeof fill === "string" ? fill : shapes[0]!.fill} onChange={(f) => actions.patchAll({ fill: f } as Partial<BannerElement>, "multi-fill", ["rect", "ellipse"])} />}
          {lines.length > 0 && <ColorInput label={stroke === MIXED ? `Lines (${lines.length}, mixed)` : `Lines (${lines.length})`} value={typeof stroke === "string" ? stroke : lines[0]!.stroke} onChange={(s) => actions.patchAll({ stroke: s } as Partial<BannerElement>, "multi-stroke", ["line"])} />}
        </Section>
      )}

      <Section title="Layers" className="border-b-0">
        <div>
          <span id="multi-opacity" className="text-xs font-medium">
            Opacity · {opacity === MIXED ? "mixed" : `${Math.round(asNumber(opacity, 1) * 100)}%`}
          </span>
          <Slider aria-labelledby="multi-opacity" thumbLabel="Opacity" min={0} max={1} step={0.01} value={[asNumber(opacity, 1)]} onValueChange={([v]) => actions.patchAll({ opacity: v ?? 1 }, "multi-opacity")} className="mt-1.5" />
        </div>
        <div className="flex flex-wrap gap-1">
          <Tooltip content="Bring to front">
            <Button size="icon-xs" variant="secondary" aria-label="Bring to front" onClick={() => actions.reorder("front")}>
              <ArrowUpToLine />
            </Button>
          </Tooltip>
          <Tooltip content="Send to back">
            <Button size="icon-xs" variant="secondary" aria-label="Send to back" onClick={() => actions.reorder("back")}>
              <ArrowDownToLine />
            </Button>
          </Tooltip>
          <Tooltip content={allLocked ? "Unlock all" : "Lock all"}>
            <Button size="icon-xs" variant="secondary" aria-label={allLocked ? "Unlock all" : "Lock all"} onClick={() => actions.patchAll({ locked: !allLocked })}>
              {allLocked ? <LockOpen /> : <Lock />}
            </Button>
          </Tooltip>
          <Tooltip content={allHidden ? "Show all" : "Hide all"}>
            <Button size="icon-xs" variant="secondary" aria-label={allHidden ? "Show all" : "Hide all"} onClick={() => actions.patchAll({ hidden: !allHidden })}>
              {allHidden ? <Eye /> : <EyeOff />}
            </Button>
          </Tooltip>
          <Tooltip content="Duplicate" shortcut="Ctrl D">
            <Button size="icon-xs" variant="secondary" aria-label="Duplicate selected" onClick={actions.duplicate}>
              <Copy />
            </Button>
          </Tooltip>
          <Tooltip content="Delete" shortcut="Del">
            <Button size="icon-xs" variant="destructive-ghost" aria-label="Delete selected" onClick={actions.remove}>
              <Trash2 />
            </Button>
          </Tooltip>
        </div>
      </Section>
    </div>
  );
}
