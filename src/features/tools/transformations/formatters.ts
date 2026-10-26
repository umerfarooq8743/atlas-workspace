/*
 * Code formatters. Prettier and sql-formatter are large, so they are
 * imported only when a formatting tool actually runs.
 */

export type PrettierParser = "html" | "vue" | "css" | "scss" | "less" | "babel" | "typescript" | "markdown";

export interface FormatOutcome {
  output: string;
  error?: { message: string; line?: number };
}

export async function prettierFormat(
  code: string,
  parser: PrettierParser,
  options: { tabWidth?: number; useTabs?: boolean; printWidth?: number; semi?: boolean; singleQuote?: boolean } = {},
): Promise<FormatOutcome> {
  if (!code.trim()) return { output: "" };
  const prettier = await import("prettier/standalone");
  const plugins = await Promise.all(
    parser === "html" || parser === "vue"
      ? [import("prettier/plugins/html"), import("prettier/plugins/postcss"), import("prettier/plugins/babel"), import("prettier/plugins/estree")]
      : parser === "css" || parser === "scss" || parser === "less"
        ? [import("prettier/plugins/postcss")]
        : parser === "typescript"
          ? [import("prettier/plugins/typescript"), import("prettier/plugins/estree")]
          : parser === "markdown"
            ? [import("prettier/plugins/markdown")]
            : [import("prettier/plugins/babel"), import("prettier/plugins/estree")],
  );
  try {
    const output = await prettier.format(code, {
      parser,
      plugins: plugins.map((p) => ("default" in p && p.default ? p.default : p)) as never,
      tabWidth: options.tabWidth ?? 2,
      useTabs: options.useTabs ?? false,
      printWidth: options.printWidth ?? 80,
      semi: options.semi ?? true,
      singleQuote: options.singleQuote ?? false,
    });
    return { output };
  } catch (error) {
    const e = error as { message?: string; loc?: { start?: { line?: number; column?: number } } };
    const line = e.loc?.start?.line;
    const first = (e.message ?? String(error)).split("\n")[0] ?? "Could not format input";
    return { output: "", error: { message: first.replace(/\s*\(\d+:\d+\)$/, "") + (line ? ` (line ${line}, column ${e.loc?.start?.column ?? 0})` : ""), line } };
  }
}

export const SQL_DIALECTS = [
  { value: "sql", label: "Standard SQL" },
  { value: "postgresql", label: "PostgreSQL" },
  { value: "mysql", label: "MySQL" },
  { value: "mariadb", label: "MariaDB" },
  { value: "sqlite", label: "SQLite" },
  { value: "tsql", label: "SQL Server (T-SQL)" },
  { value: "plsql", label: "Oracle PL/SQL" },
  { value: "bigquery", label: "BigQuery" },
  { value: "snowflake", label: "Snowflake" },
  { value: "redshift", label: "Redshift" },
] as const;

export async function formatSql(sql: string, opts: { dialect: string; tabWidth: number; keywordCase: "preserve" | "upper" | "lower" }): Promise<FormatOutcome> {
  if (!sql.trim()) return { output: "" };
  const { format } = await import("sql-formatter");
  try {
    return { output: format(sql, { language: opts.dialect as never, tabWidth: opts.tabWidth, keywordCase: opts.keywordCase }) };
  } catch (error) {
    const message = error instanceof Error ? error.message.split("\n")[0]! : String(error);
    const line = /line (\d+)/i.exec(message)?.[1];
    return { output: "", error: { message, line: line ? Number(line) : undefined } };
  }
}
