export const RECIPES = [
  {
    id: "resume-health",
    name: "Resume Health Check",
    category: "Career",
    kind: "resume",
    description: "Reuse resume quality checks and completeness guidance.",
    changes: false,
  },
  {
    id: "clean-dataset",
    name: "Clean My Dataset",
    category: "Data",
    kind: "dataset",
    description:
      "Preview selected cleaning rules and save a new copy. Original stays untouched.",
    changes: true,
  },
  {
    id: "spreadsheet-audit",
    name: "Spreadsheet Audit",
    category: "Data",
    kind: "workbook",
    description: "Inspect populated cells, formulas and repeated rows locally.",
    changes: false,
  },
  {
    id: "organizer",
    name: "Document Organizer",
    category: "Workspace",
    kind: "all",
    description:
      "Suggest names from document type and saved date. Approve a renamed copy per item.",
    changes: true,
  },
  {
    id: "workspace-cleanup",
    name: "Workspace Cleanup",
    category: "Workspace",
    kind: "all",
    description:
      "Read-only review of matching content, empty records and large items.",
    changes: false,
  },
  {
    id: "business-report",
    name: "Business Data Report",
    category: "Data",
    kind: "dataset",
    description:
      "Calculate statistics, profile columns and recommend charts from saved data.",
    changes: false,
  },
  {
    id: "completeness",
    name: "Document Completeness Audit",
    category: "Workspace",
    kind: "all",
    description:
      "Run supported completeness rules with explicit coverage limits.",
    changes: false,
  },
] as const;
export type RecipeId = (typeof RECIPES)[number]["id"];
