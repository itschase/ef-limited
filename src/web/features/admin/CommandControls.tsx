import { CopyValue } from "@/components/common/CopyValue";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api";
import { AdvancedEmbedEditor, EmbedInput } from "@/components/discord/AdvancedEmbedEditor";
import { DiscordRichText } from "@/components/discord/DiscordMessagePreview";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DEFAULT_PLATFORM_EMBED } from "../../../shared/platformServer";
import {
  replies,
  renderReply,
  validateReply,
  type ReplyId,
  type ReplyTemplate,
} from "../../../shared/commandReplies";

const samples = {
  channel: "#vehicle-alerts",
  role: "@Drivers",
  roles: "@Drivers  @Collectors",
  cadence: "Every 5 minutes",
  count: "2",
  notice: " All drops already posted.",
  error: "Missing permissions.",
  missing: "Embed Links",
  message: "123456789012345678",
  link: "https://discord.com",
  result: "Notifications enabled.",
};
type Saved = { override: ReplyTemplate | null };

function Preview({ data }: { data: ReturnType<typeof renderReply> }) {
  const e = data.embeds[0];
  return (
    <div className="space-y-2 break-words rounded-md bg-[#313338] p-4 text-sm text-white [overflow-wrap:anywhere]">
      <strong>Everfall Limited Watcher</strong>
      {data.content && <DiscordRichText content={data.content} />}
      {e && (
        <div
          className="space-y-3 rounded border-l-4 bg-[#2b2d31] p-3"
          style={{ borderColor: "#" + e.color.toString(16).padStart(6, "0") }}
        >
          {e.thumbnail && (
            <img
              className="float-right ml-2 size-16 rounded object-cover"
              alt=""
              src={e.thumbnail.url}
              referrerPolicy="no-referrer"
            />
          )}
          {e.author && (
            <div className="flex items-center gap-2 text-xs">
              {e.author.icon_url && (
                <img
                  className="size-5 rounded-full"
                  alt=""
                  src={e.author.icon_url}
                  referrerPolicy="no-referrer"
                />
              )}
              {e.author.name}
            </div>
          )}
          {e.title && <strong className="block">{e.title}</strong>}
          {e.description && <DiscordRichText content={e.description} />}
          <div className="grid clear-both grid-cols-2 gap-3">
            {e.fields.map((f, i) => (
              <div key={i} className={f.inline ? "min-w-0" : "col-span-2"}>
                <strong className="text-xs">{f.name}</strong>
                <DiscordRichText content={f.value} />
              </div>
            ))}
          </div>
          {e.image && (
            <img className="max-h-64 rounded" alt="" src={e.image.url} referrerPolicy="no-referrer" />
          )}
          <div className="flex items-center gap-2 text-xs">
            {e.footer?.icon_url && (
              <img
                className="size-5 rounded-full"
                alt=""
                src={e.footer.icon_url}
                referrerPolicy="no-referrer"
              />
            )}
            {e.footer?.text} {e.timestamp && "Today at 12:00 PM"}
          </div>
        </div>
      )}
    </div>
  );
}

export function CommandControls() {
  const [id, select] = useState<ReplyId>("help");
  const [drafts, setDrafts] = useState<Partial<Record<ReplyId, ReplyTemplate>>>({});
  const [hidden, setHidden] = useState<Partial<Record<ReplyId, ReplyTemplate>>>({});
  const client = useQueryClient();
  const path = "/api/admin/command-replies/" + id;
  const query = useQuery({ queryKey: [path], queryFn: () => apiFetch<Saved>(path) });
  const save = useMutation({
    mutationFn: (override: ReplyTemplate | null) =>
      apiFetch<Saved>(path, { method: "PUT", body: JSON.stringify({ override }) }),
    onSuccess: (data) => {
      client.setQueryData([path], data);
      setDrafts((prev) => ({ ...prev, [id]: undefined }));
      setHidden((prev) => ({ ...prev, [id]: undefined }));
      toast.success("Response saved.");
    },
    onError: (error) => toast.error(error.message),
  });
  const definition = replies[id];
  const saved = query.data?.override ?? definition.template;
  const draft = drafts[id] ?? saved;
  const update = (next: ReplyTemplate) => setDrafts((prev) => ({ ...prev, [id]: next }));
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  let preview, problem;
  try {
    preview = renderReply(validateReply(id, draft), samples);
  } catch (error) {
    problem = error instanceof Error ? error.message : "Invalid response.";
  }
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Command responses</CardTitle>
          <CardDescription>
            Customize private replies across all servers. Saving affects future interactions only.
          </CardDescription>
          <Select value={id} disabled={save.isPending} onValueChange={(value) => select(value as ReplyId)}>
            <SelectTrigger aria-label="Command and outcome" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-80">
              {(Object.keys(replies) as ReplyId[]).map((key) => (
                <SelectItem key={key} value={key}>
                  {replies[key].label}
                  {drafts[key] ? " *" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent>
          {query.error ? (
            <p role="alert">
              {query.error.message} <Button onClick={() => query.refetch()}>Retry</Button>
            </p>
          ) : !query.data ? (
            <p>Loading response…</p>
          ) : (
            <fieldset key={id} disabled={save.isPending} className="min-w-0 space-y-4">
              {definition.variables.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  Copy a variable
                  {definition.variables.map((name) => (
                    <CopyValue inline key={name} label={name} value={"{" + name + "}"} />
                  ))}
                </div>
              )}
              <EmbedInput
                label="Message text"
                max={2000}
                multiline
                value={draft.content}
                change={(content) => update({ ...draft, content })}
              />
              <div className="flex items-center justify-between border-t pt-4 text-sm font-medium">
                Advanced embed
                <Switch
                  aria-label="Advanced embed"
                  checked={!!draft.embed}
                  onCheckedChange={(enabled) => {
                    if (!enabled) {
                      setHidden((prev) => ({ ...prev, [id]: draft }));
                      update({
                        content: draft.content || draft.embed?.description || draft.embed?.title || "",
                        embed: null,
                      });
                      return;
                    }
                    const previous = hidden[id];
                    if (previous?.embed) {
                      const original = previous.content || previous.embed.description || previous.embed.title;
                      update(draft.content === original ? previous : { ...previous, content: draft.content });
                    } else {
                      update({
                        content: "",
                        embed: { ...DEFAULT_PLATFORM_EMBED, title: "", description: draft.content },
                      });
                    }
                  }}
                />
              </div>
              {draft.embed && (
                <AdvancedEmbedEditor value={draft.embed} onChange={(embed) => update({ ...draft, embed })} />
              )}
            </fieldset>
          )}
        </CardContent>
      </Card>
      {query.data && (
        <Card className="min-w-0 xl:sticky xl:top-4">
          <CardHeader>
            <CardTitle>Discord preview</CardTitle>
            <CardDescription>
              Sample data ·{" "}
              {dirty ? "Unsaved changes" : query.data.override ? "Custom response" : "Default response"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {preview ? (
              <Preview data={preview} />
            ) : (
              <p role="alert" className="text-sm text-destructive">
                {problem}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              Buttons and permissions stay the same. Role mentions won’t ping anyone.
            </p>
            {id === "preview" && (
              <p className="text-xs">
                The live board follows the widget template in{" "}
                <a href="/admin/embeds" className="underline">
                  Embeds
                </a>
                . If both embeds exceed Discord’s limits, the default prompt appears.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={!dirty || !preview || save.isPending}
                onClick={() =>
                  save.mutate(JSON.stringify(draft) === JSON.stringify(definition.template) ? null : draft)
                }
              >
                Save response
              </Button>
              <Button
                variant="outline"
                disabled={save.isPending}
                onClick={() => {
                  setHidden((prev) => ({ ...prev, [id]: undefined }));
                  update(definition.template);
                }}
              >
                Restore default
              </Button>
              {dirty && (
                <Button
                  variant="ghost"
                  disabled={save.isPending}
                  onClick={() => {
                    setHidden((prev) => ({ ...prev, [id]: undefined }));
                    setDrafts((prev) => ({ ...prev, [id]: undefined }));
                  }}
                >
                  Discard
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
