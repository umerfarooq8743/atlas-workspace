"use client";

import { NativeSelect } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/**
 * Cross-browser month/year picker (Safari and Firefox lack consistent
 * `<input type="month">` support). Value format: "", "YYYY" or "YYYY-MM".
 */
export function MonthYearPicker({
  id,
  value,
  onChange,
  disabled,
  label,
  invalid,
  className,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  label: string;
  invalid?: boolean;
  className?: string;
}) {
  const [year = "", month = ""] = value ? value.split("-") : [];
  const currentYear = new Date().getFullYear();
  const years: number[] = [];
  for (let y = currentYear + 6; y >= currentYear - 70; y--) years.push(y);

  const emit = (y: string, m: string) => onChange(y ? (m ? `${y}-${m}` : y) : "");

  return (
    <div className={cn("grid grid-cols-[1.3fr_1fr] gap-2", className)} role="group" aria-label={label}>
      <NativeSelect
        id={`${id}-month`}
        aria-label={`${label}: month`}
        value={month}
        disabled={disabled || !year}
        aria-invalid={invalid || undefined}
        onChange={(e) => emit(year, e.target.value)}
      >
        <option value="">{year ? "Month (optional)" : "Month"}</option>
        {MONTHS.map((m, i) => (
          <option key={m} value={String(i + 1).padStart(2, "0")}>
            {m}
          </option>
        ))}
      </NativeSelect>
      <NativeSelect id={id} aria-label={`${label}: year`} value={year} disabled={disabled} aria-invalid={invalid || undefined} onChange={(e) => emit(e.target.value, e.target.value ? month : "")}>
        <option value="">Year</option>
        {years.map((y) => (
          <option key={y} value={String(y)}>
            {y}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}
