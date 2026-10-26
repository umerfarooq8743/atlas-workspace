"use client";

import { useRef } from "react";
import { ArrowDown, ArrowUp, GripVertical, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/primitives";
import { inputBaseClass } from "@/components/ui/input";
import { cn, moveItem } from "@/lib/utils";
import { analyzeBullet } from "../services/quality";

/**
 * Editable list of achievement bullets. Enter adds a new bullet below,
 * Backspace on an empty bullet removes it, and pasting multiple lines
 * splits them into separate bullets.
 */
export function BulletEditor({
  id,
  bullets,
  onChange,
  label,
}: {
  id: string;
  bullets: string[];
  onChange: (bullets: string[], group?: string) => void;
  label: string;
}) {
  const refs = useRef<Array<HTMLTextAreaElement | null>>([]);
  const focus = (index: number) => requestAnimationFrame(() => {
    const el = refs.current[index];
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  });

  const update = (index: number, text: string) => {
    const next = [...bullets];
    next[index] = text.replace(/\n/g, " ");
    onChange(next, `${id}-bullet-${index}`);
  };

  const insertAfter = (index: number, text = "") => {
    const next = [...bullets];
    next.splice(index + 1, 0, text);
    onChange(next);
    focus(index + 1);
  };

  const remove = (index: number) => {
    onChange(bullets.filter((_, i) => i !== index));
    focus(Math.max(0, index - 1));
  };

  return (
    <div className="space-y-2" role="group" aria-label={label}>
      {bullets.map((bullet, index) => {
        const hints = analyzeBullet(bullet);
        return (
          <div key={index} className="group/bullet relative flex items-start gap-1.5">
            <GripVertical className="mt-2.5 size-3.5 shrink-0 text-muted-foreground/40" aria-hidden />
            <div className="min-w-0 flex-1">
              <textarea
                ref={(el) => {
                  refs.current[index] = el;
                }}
                id={index === 0 ? id : `${id}-${index}`}
                aria-label={`${label} ${index + 1}`}
                rows={1}
                value={bullet}
                placeholder="Led a team of 5 to launch… increasing conversion by 12%"
                onChange={(e) => update(index, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    insertAfter(index);
                  } else if (e.key === "Backspace" && bullet === "" && bullets.length > 0) {
                    e.preventDefault();
                    remove(index);
                  } else if (e.altKey && e.key === "ArrowUp" && index > 0) {
                    e.preventDefault();
                    onChange(moveItem(bullets, index, index - 1));
                    focus(index - 1);
                  } else if (e.altKey && e.key === "ArrowDown" && index < bullets.length - 1) {
                    e.preventDefault();
                    onChange(moveItem(bullets, index, index + 1));
                    focus(index + 1);
                  }
                }}
                onPaste={(e) => {
                  const text = e.clipboardData.getData("text");
                  const lines = text
                    .split(/\r?\n/)
                    .map((l) => l.replace(/^\s*([-*•▪●◦]|\d+[.)])\s+/, "").trim())
                    .filter(Boolean);
                  if (lines.length > 1) {
                    e.preventDefault();
                    const next = [...bullets];
                    // Replace an empty bullet, otherwise insert the pasted lines after it.
                    next.splice(bullet ? index + 1 : index, bullet ? 0 : 1, ...lines);
                    onChange(next);
                  }
                }}
                className={cn(inputBaseClass, "field-sizing-content min-h-9 resize-none py-[7px] leading-snug")}
              />
              {hints.length > 0 && bullet.length > 12 && <p className="mt-1 text-xs text-muted-foreground">{hints[0]}</p>}
            </div>
            <div className="flex shrink-0 items-center opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within/bullet:opacity-100 sm:group-hover/bullet:opacity-100">
              <Tooltip content="Move up" shortcut="Alt ↑">
                <Button size="icon-xs" variant="subtle" disabled={index === 0} onClick={() => onChange(moveItem(bullets, index, index - 1))} aria-label={`Move bullet ${index + 1} up`}>
                  <ArrowUp />
                </Button>
              </Tooltip>
              <Tooltip content="Move down" shortcut="Alt ↓">
                <Button size="icon-xs" variant="subtle" disabled={index === bullets.length - 1} onClick={() => onChange(moveItem(bullets, index, index + 1))} aria-label={`Move bullet ${index + 1} down`}>
                  <ArrowDown />
                </Button>
              </Tooltip>
              <Tooltip content="Remove bullet">
                <Button size="icon-xs" variant="subtle" onClick={() => remove(index)} aria-label={`Remove bullet ${index + 1}`}>
                  <Trash2 />
                </Button>
              </Tooltip>
            </div>
          </div>
        );
      })}
      <Button size="sm" variant="ghost" className="text-primary" onClick={() => insertAfter(bullets.length - 1)}>
        <Plus /> Add bullet
      </Button>
      {bullets.length > 0 && <p className="text-xs text-muted-foreground">Enter adds a bullet · Alt + ↑/↓ reorders · paste a list to split it</p>}
    </div>
  );
}
