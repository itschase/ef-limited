import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type CopyValueProps = {
  label: string;
  value: string;
  action?: string;
  inline?: boolean;
};

export function CopyValue({ label, value, action, inline }: CopyValueProps) {
  const [copied, setCopied] = useState<string | null>(null);
  const done = copied === value;
  useEffect(() => {
    if (copied === null) return;
    const timer = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      toast.success(label + " copied to clipboard.");
    } catch {
      setCopied(null);
      toast.error("Could not copy " + label + ". Allow clipboard access or copy the text manually.");
    }
  }

  const Icon = done ? Check : Copy;
  return (
    <Button
      type="button"
      size="sm"
      variant={inline ? "ghost" : "outline"}
      className={cn(
        "h-auto min-w-0 max-w-full shrink gap-2 whitespace-normal py-2",
        inline && "gap-1 px-1 py-1 align-middle text-inherit",
        !inline && !action && "w-full justify-between bg-zinc-950",
      )}
      aria-label={done ? label + " copied" : "Copy " + label}
      title={done ? "Copied" : "Copy " + label}
      disabled={!value}
      onClick={copy}
    >
      {!action && <span className="min-w-0 select-text break-all text-left font-mono">{value}</span>}
      <span className="inline-flex shrink-0 items-center gap-1.5">
        <Icon aria-hidden="true" className="h-3.5 w-3.5" />
        {!inline && (done ? "Copied" : action || "Copy")}
      </span>
    </Button>
  );
}
