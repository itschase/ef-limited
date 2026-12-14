import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

export function EmbedAccent({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label>Accent Color (Hex)</Label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label="Accent color"
          value={/^#[0-9A-F]{6}$/i.test(value) ? value : "#F59E0B"}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="h-9 w-10 cursor-pointer rounded border border-border bg-zinc-950 p-0.5"
        />
        <Input
          value={value}
          aria-label="Hex color"
          maxLength={7}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="h-9 font-mono text-xs"
        />
      </div>
    </div>
  );
}

export function SectionBody({
  value,
  onChange,
  onFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  onFocus?: React.FocusEventHandler<HTMLTextAreaElement>;
}) {
  return (
    <div className="space-y-1">
      <Label className="text-[11px]">Section Body</Label>
      <textarea
        aria-label="Section body"
        rows={2}
        value={value}
        maxLength={1000}
        onChange={(e) => onChange(e.target.value)}
        onFocus={onFocus}
        className="w-full rounded-md border border-border bg-zinc-950 p-2 font-mono text-xs text-zinc-100 focus:outline-none focus:ring-2 focus:ring-ring"
      />
    </div>
  );
}
