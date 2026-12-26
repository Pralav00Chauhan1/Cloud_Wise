import Link from "next/link";
import { ArrowRight, Layers, CheckCircle2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function ModulePlaceholder({
  eyebrow,
  title,
  description,
  stage,
  deliverables,
  nextHref = "/dashboard",
  nextLabel = "Back to Dashboard",
}: {
  eyebrow: string;
  title: string;
  description: string;
  stage: string;
  deliverables: string[];
  nextHref?: string;
  nextLabel?: string;
}) {
  return (
    <div>
      <PageHeader
        eyebrow={eyebrow}
        title={title}
        description={description}
        actions={
          <Badge variant="primary">
            <Layers className="h-3 w-3" />
            {stage}
          </Badge>
        }
      />

      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle>Module Foundation Ready</CardTitle>
          <CardDescription>
            This route is wired into the persistent CloudWise enterprise shell, centralized config,
            and shared TypeScript domain types. Full interactive implementation follows in{" "}
            {stage}.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <ul className="space-y-2.5">
            {deliverables.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-sm text-slate-700">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="pt-2 flex flex-wrap gap-2.5">
            <Link href={nextHref}>
              <Button variant="outline">
                {nextLabel}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
