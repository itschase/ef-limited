import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatLocalDateTime } from "@/lib/utils";

export function SavedArchiveNotice({ savedAt, fetching, onRetry, title, message, retryLabel }: {
  title?: string;
  message?: string;
  retryLabel?: string;
  savedAt?: number;
  fetching: boolean;
  onRetry: () => void;
}) {
  return (
    <Card className="my-4 flex flex-wrap items-center justify-between gap-3 p-4" role="status">
      <div>
        <p className="text-sm font-medium">{title ?? "Showing the saved archive"}</p>
        <p className="text-xs text-muted-foreground">
          {message ?? "Live history is temporarily unavailable. Newer releases may be missing."}
          {savedAt ? ` Saved ${formatLocalDateTime(savedAt)}.` : ""}
        </p>
      </div>
      <Button variant="outline" size="sm" disabled={fetching} onClick={onRetry}>{fetching ? "Checking…" : (retryLabel ?? "Retry live history")}</Button>
    </Card>
  );
}
