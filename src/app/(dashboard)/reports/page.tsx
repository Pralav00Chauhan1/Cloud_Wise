import { ModulePlaceholder } from "@/components/modules/module-placeholder";

export default function ReportsPage() {
  return (
    <ModulePlaceholder
      eyebrow="Module 9"
      title="Reports"
      description="Generate executive architecture and TCO advisory reports with JSON, CSV, and print-ready PDF exports."
      stage="Stage 5"
      deliverables={[
        "Executive report builder for any saved or active scenario",
        "Downloadable structured JSON and spreadsheet-ready CSV exports",
        "Clean print-to-PDF layout for hackathon judges & stakeholders",
        "Export history persisted in PostgreSQL ReportExport table",
      ]}
    />
  );
}
