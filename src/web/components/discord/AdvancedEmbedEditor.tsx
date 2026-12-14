import { useId } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { PlatformEmbed } from "../../../shared/platformServer";

export function EmbedInput({
  label,
  value,
  max,
  change,
  multiline = false,
}: {
  label: string;
  value: string;
  max: number;
  change: (value: string) => void;
  multiline?: boolean;
}) {
  const id = useId();
  const props = {
    id,
    value,
    maxLength: max,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => change(e.target.value),
  };
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {multiline ? (
        <textarea
          {...props}
          rows={3}
          className="block w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm focus-visible:ring-1 focus-visible:ring-ring"
        />
      ) : (
        <Input {...props} />
      )}
    </div>
  );
}

export function AdvancedEmbedEditor({
  value: e,
  onChange,
}: {
  value: PlatformEmbed;
  onChange: (value: PlatformEmbed) => void;
}) {
  const update = (changes: Partial<PlatformEmbed>) => onChange({ ...e, ...changes });
  const move = (index: number, step: number) => {
    const fields = [...e.fields];
    fields.splice(index + step, 0, ...fields.splice(index, 1));
    update({ fields });
  };
  const input = (
    label: string,
    value: string,
    max: number,
    change: (v: string) => void,
    multiline = false,
  ) => <EmbedInput {...{ label, value, max, change, multiline }} />;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[1fr_5rem] gap-3">
        {input("Title", e.title, 256, (title) => update({ title }))}
        <label className="space-y-2 text-sm">
          Accent
          <Input
            type="color"
            className="cursor-pointer p-1"
            value={e.color}
            onChange={(event) => update({ color: event.target.value })}
          />
        </label>
      </div>
      {input("Description", e.description, 4096, (description) => update({ description }), true)}
      <details className="rounded-md border p-3">
        <summary className="cursor-pointer text-sm font-medium">Author, links and images</summary>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {input("Author", e.author.name, 256, (name) => update({ author: { ...e.author, name } }))}
          {input("Author icon URL", e.author.iconUrl, 2048, (iconUrl) =>
            update({ author: { ...e.author, iconUrl } }),
          )}
          {input("Author URL", e.author.url, 2048, (url) => update({ author: { ...e.author, url } }))}
          {input("Title URL", e.url, 2048, (url) => update({ url }))}
          {input("Thumbnail URL", e.thumbnailUrl, 2048, (thumbnailUrl) => update({ thumbnailUrl }))}
          {input("Image URL", e.imageUrl, 2048, (imageUrl) => update({ imageUrl }))}
        </div>
      </details>
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">Fields · {e.fields.length}/25</span>
        <Button
          variant="outline"
          size="sm"
          disabled={e.fields.length >= 25}
          onClick={() => update({ fields: [...e.fields, { name: "", value: "", inline: false }] })}
        >
          <Plus />
          Add field
        </Button>
      </div>
      {e.fields.map((field, i) => {
        const patch = (changes: Partial<typeof field>) =>
          update({ fields: e.fields.map((f, j) => (i === j ? { ...field, ...changes } : f)) });
        return (
          <fieldset key={i} className="min-w-0 space-y-3 rounded-md border p-3">
            <legend className="sr-only">Field {i + 1}</legend>
            <div className="flex items-center gap-1">
              <Switch
                aria-label={"Inline field " + (i + 1)}
                checked={field.inline}
                onCheckedChange={(inline) => patch({ inline })}
              />
              <span className="mr-auto text-xs">Inline</span>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Move up"
                disabled={!i}
                onClick={() => move(i, -1)}
              >
                <ArrowUp />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Move down"
                disabled={i === e.fields.length - 1}
                onClick={() => move(i, 1)}
              >
                <ArrowDown />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Remove field"
                onClick={() => update({ fields: e.fields.filter((_, j) => i !== j) })}
              >
                <Trash2 />
              </Button>
            </div>
            {input("Name", field.name, 256, (name) => patch({ name }))}
            {input("Value", field.value, 1024, (value) => patch({ value }), true)}
          </fieldset>
        );
      })}
      <div className="grid gap-3 sm:grid-cols-2">
        {input("Footer", e.footer.text, 2048, (text) => update({ footer: { ...e.footer, text } }))}
        {input("Footer icon URL", e.footer.iconUrl, 2048, (iconUrl) =>
          update({ footer: { ...e.footer, iconUrl } }),
        )}
      </div>
      <div className="flex items-center gap-2 text-sm">
        <Switch
          aria-label="Show timestamp"
          checked={e.timestamp}
          onCheckedChange={(timestamp) => update({ timestamp })}
        />
        Show timestamp
      </div>
    </div>
  );
}
