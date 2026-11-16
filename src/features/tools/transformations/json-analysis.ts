import { describeParseError, parseJson, queryJsonPath, type PathMatch } from "./json";

export type JsonAnalysisRequest = { kind: "path"; data: string; expression: string } | { kind: "schema"; data: string; schema: string };
export type JsonAnalysisResponse =
  | { ok: false; error: string }
  | { ok: true; kind: "path"; matches: PathMatch[] }
  | { ok: true; kind: "schema"; valid: boolean; issues: Array<{ path: string; message: string }> };

export function jsonAnalysisLimit(request: JsonAnalysisRequest): string | null {
  if (request.data.length > 250000) return "JSON input is too large. Use up to 250,000 characters.";
  if (request.kind === "path" && request.expression.length > 1000) return "Use a JSONPath expression of up to 1,000 characters.";
  if (request.kind === "schema" && request.schema.length > 100000) return "Schema is too large. Use up to 100,000 characters.";
  return null;
}

/** Runs only in a terminable worker in the UI: regexes and schemas are untrusted. */
export async function analyzeJson(request: JsonAnalysisRequest): Promise<JsonAnalysisResponse> {
  const limit = jsonAnalysisLimit(request);
  if (limit) return { ok: false, error: limit };
  try {
    const data = parseJson(request.data);
    if (!data.ok) return { ok: false, error: `Data: ${describeParseError(data.error)}` };
    if (request.kind === "path") {
      const matches = queryJsonPath(data.value, request.expression);
      let outputSize = 0;
      for (const match of matches) {
        outputSize += JSON.stringify(match).length;
        if (outputSize > 2000000) return { ok: false, error: "Matches are too large to display. Narrow the JSONPath expression." };
      }
      return { ok: true, kind: "path", matches };
    }
    const schema = parseJson(request.schema);
    if (!schema.ok) return { ok: false, error: `Schema: ${describeParseError(schema.error)}` };
    const [{ default: Ajv }, { addBasicFormats }] = await Promise.all([import("ajv"), import("../components/custom/ajv-formats")]);
    const ajv = new Ajv({ allErrors: true, strict: false });
    addBasicFormats(ajv);
    const validate = ajv.compile(schema.value as object);
    const valid = Boolean(validate(data.value));
    return {
      ok: true, kind: "schema", valid,
      issues: (validate.errors ?? []).slice(0, 200).map((e) => ({
        path: e.instancePath || "(root)",
        message: `${e.message ?? "is invalid"}${"additionalProperty" in e.params ? `: "${String(e.params.additionalProperty)}"` : "allowedValues" in e.params ? `: ${JSON.stringify(e.params.allowedValues)}` : ""}`,
      })),
    };
  } catch (error) { return { ok: false, error: error instanceof Error ? error.message : String(error) }; }
}
