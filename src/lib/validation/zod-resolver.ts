import type { FieldErrors, FieldValues, Resolver } from "react-hook-form";
import type { z } from "zod";

/**
 * Minimal React Hook Form resolver for Zod 4 schemas.
 * (Avoids a dependency whose peer ranges currently conflict with Zod 4.)
 */
export function zodResolver<T extends FieldValues>(schema: z.ZodType<T>): Resolver<T> {
  return async (values) => {
    const result = await schema.safeParseAsync(values);
    if (result.success) return { values: result.data, errors: {} };
    const errors: Record<string, unknown> = {};
    for (const issue of result.error.issues) {
      const path = issue.path.map(String);
      if (!path.length) continue;
      let cursor = errors;
      path.forEach((key, i) => {
        if (i === path.length - 1) {
          if (!cursor[key]) cursor[key] = { type: issue.code, message: issue.message };
        } else {
          cursor[key] = (cursor[key] as Record<string, unknown>) ?? {};
          cursor = cursor[key] as Record<string, unknown>;
        }
      });
    }
    return { values: {}, errors: errors as FieldErrors<T> };
  };
}
