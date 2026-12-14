import { CopyValue } from "@/components/common/CopyValue";
import { useSession } from "@/features/auth/useAuthActions";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmbedAccent, SectionBody } from "@/components/discord/EmbedFields";
import {
  DiscordButtonChip,
  DiscordRichText,
} from "@/components/discord/DiscordMessagePreview";
import { apiFetch } from "@/lib/api";
import {
  buildSetupMessage,
  defaultMessage,
  defaultAutomation,
  autoKinds,
  type AutoKind,
  type Overview,
  type Message,
  type Server,
} from "../../../shared/onboarding";

const url = "/api/admin/onboarding";
const post = <T,>(body: unknown) =>
  apiFetch<T>(url, { method: "POST", body: JSON.stringify(body) });
const date = (at: number) => new Date(at).toLocaleString();
const panel = "rounded-xl border bg-card p-4 space-y-4";
function Preview({
  message,
  name,
  origin,
  test,
  serverId,
}: {
  message: Message;
  name: string;
  origin: string;
  test: boolean;
  serverId?: string;
}) {
  try {
    const payload = buildSetupMessage(message, name, origin, test, serverId);
    const embed = payload.embeds[0];
    return (
      <div className="space-y-3 rounded-lg bg-[#313338] p-4 text-sm text-zinc-100 [overflow-wrap:anywhere]">
        <strong>Everfall Limited Watcher</strong>
        {payload.content && <p>{payload.content}</p>}
        <div
          className="space-y-3 whitespace-pre-wrap rounded border-l-4 bg-[#2b2d31] p-3"
          style={{ borderColor: message.accentColor }}
        >
          <h3 className="font-bold">
            <DiscordRichText content={embed.title} />
          </h3>
          <DiscordRichText content={embed.description} />
          {embed.fields.map((field, i) => (
            <div key={i}>
              <div className="font-semibold">{field.name}</div>
              <DiscordRichText content={field.value} />
            </div>
          ))}
          <div className="text-xs">{embed.footer.text}</div>
        </div>
        <a
          href={payload.components[0].components[0].url}
          target="_blank"
          rel="noopener noreferrer"
        >
          <DiscordButtonChip btn={payload.components[0].components[0]} />
        </a>
      </div>
    );
  } catch (e) {
    return <p role="alert">{(e as Error).message}</p>;
  }
}

export function OnboardingPage() {
  const { data: session } = useSession();
  const query = useQuery({
    queryKey: ["onboarding", session?.user?.id],
    enabled: !!session?.user?.isAdmin,
    queryFn: () => apiFetch<Overview>(url),
    retry: false,
    refetchOnWindowFocus: false,
  });
  return (
    <AppShell
      requireAdmin
      title="Onboarding"
      description="Review missing alert channels and send authorized setup instructions privately."
    >
      {query.error ? (
        <p role="alert">{query.error.message}</p>
      ) : query.data ? (
        <Workspace data={query.data} refresh={() => query.refetch()} />
      ) : (
        <p>Loading servers…</p>
      )}
    </AppShell>
  );
}

function Workspace({
  data,
  refresh,
}: {
  data: Overview;
  refresh: () => Promise<unknown>;
}) {
  const events = useMutation({
    mutationFn: (action: "checkEvents" | "connectEvents") =>
      post<{ connected: boolean }>({ action }),
  });
  const [draft, setDraft] = useState(data.settings);
  const [filter, setFilter] = useState("No channel");
  const [search, setSearch] = useState("");
  const [selected, select] = useState<Server | null>(null);
  const [target, choose] = useState<"installer" | "owner">("installer");
  const [testServerId, setTestServerId] = useState("");
  const testServer = data.testServers.find((s) => s.id === testServerId);
  const [test, setTest] = useState(false);
  const [repeat, acknowledge] = useState(false);
  const [directPermission, confirmDirectPermission] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(data.settings);
  const [template, setTemplate] = useState<"manual" | AutoKind>("reminder");
  const [dispatch, setDispatch] = useState<"manual" | AutoKind>("reminder");
  const saved =
    dispatch === "manual"
      ? data.settings.message
      : data.settings.automation[dispatch].message;
  const auto = draft.automation;
  const message =
    template === "manual" ? draft.message : auto[template].message;
  const patch = (change: Partial<Message>) => {
    const next = { ...message, ...change };
    if (template === "manual") setDraft({ ...draft, message: next });
    else
      setDraft({
        ...draft,
        automation: {
          ...auto,
          [template]: { ...auto[template], message: next },
        },
      });
  };
  const fields = message.customSections;
  const contact = test ? data.admin : selected?.[target];
  const token = contact && selected?.grants[contact.id];
  const invitePermission = token?.startsWith("invite:reminder:") === true;
  const canAttest = !test && !token && !!contact && selected?.directPermissionAvailable === true && dispatch === "reminder";
  const previous = data.history.filter(
    (h) =>
      Boolean(h.test) === test &&
      (test ? h.recipient === contact?.id : !invitePermission && h.guild === selected?.id),
  );
  const prior = previous.find((h) => h.status === "Accepted");
  const uncertain = previous.find((h) =>
    ["Pending", "Uncertain"].includes(h.status),
  );
  const warned = !!(prior || uncertain);
  const close = () => {
    select(null);
    setTest(false);
    acknowledge(false);
    confirmDirectPermission(false);
  };
  const review = useMutation({
    mutationFn: async (server: Server) => ({
      ...server,
      ...(await post<Partial<Server>>({ action: "review", guild: server.id })),
    }),
    onSuccess: (server) => {
      choose(
        server.installer &&
          (server.grants[server.installer.id] ||
            !server.owner ||
            !server.grants[server.owner.id])
          ? "installer"
          : "owner",
      );
      setDispatch("reminder");
      confirmDirectPermission(false);
      select(server);
      void refresh();
    },
    onError: (e) => toast.error(e.message),
  });
  const submit = useMutation({
    mutationFn: (action: "test" | "send" | "save") =>
      post<{ status?: string }>({
        action,
        message:
          action === "test"
            ? message
            : action === "send"
              ? saved
              : draft.message,
        ...(action === "save"
          ? { enabled: draft.enabled, automation: auto }
          : action === "test"
            ? { repeat, testServerId: testServer?.id }
            : {
                target,
                guild: selected?.id,
                review: { id: contact?.id, token, name: selected?.name },
                ...(canAttest && directPermission ? { directPermission: true } : {}),
                template: dispatch,
              }),
      }),
    onSuccess: ({ status }) => {
      if (!status) toast.success("Settings saved. No message sent.");
      else if (status === "Accepted")
        toast.success("Discord accepted the DM for " + contact?.name);
      else toast.error("Delivery status • " + status);
    },
    onError: (e) => toast.error(e.message),
    onSettled: async () => {
      close();
      await refresh();
    },
  });
  const busy = review.isPending || submit.isPending;
  const servers = data.servers.filter(
    (s) =>
      (!filter ||
        s.status === filter ||
        (filter === "Requested" && s.requested)) &&
      (s.name + " " + s.id + " " + (s.installer?.name || ""))
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const name = test
    ? testServer?.name || "Sample server"
    : selected?.name || "Sample server";
  return (
    <div className="space-y-5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span>
          {data.settings.enabled
            ? "Manual delivery enabled"
            : "Manual delivery paused"}
          {autoKinds.map(
            (kind) =>
              data.settings.automation[kind].enabled && (
                <span key={kind}> · {kind} on</span>
              ),
          )}{" "}
          · {data.servers.filter((s) => s.status === "No channel").length}{" "}
          missing a channel
        </span>
        <Button variant="outline" disabled={busy} onClick={() => setTest(true)}>
          Test DM to {data.admin.name}
        </Button>
      </div>
      <Tabs defaultValue="servers">
        <TabsList>
          <TabsTrigger value="servers">Servers</TabsTrigger>
          <TabsTrigger value="message">Message & delivery</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>
        <TabsContent value="servers" className={panel}>
          <div className="flex flex-wrap gap-2">
            <Input
              className="max-w-sm"
              placeholder="Search servers, IDs or installers"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              aria-label="Setup status"
              className="rounded-md border bg-background px-3 py-2"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="">All servers</option>
              <option value="Requested">
                Eligible recipients (
                {data.servers.filter((s) => s.requested).length})
              </option>
              {["No channel", "Optional role", "Configured", "Test server"].map(
                (v) => (
                  <option key={v}>{v}</option>
                ),
              )}
            </select>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => void refresh()}
            >
              Refresh
            </Button>
          </div>
          <p className="text-muted-foreground">
            A due reminder authorized when inviting the bot is ready without
            another request. Older installations can request one DM in /help.
            Review checks the current recipient and permission before sending.
          </p>
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-medium">Webhook Events URL</h3>
              <span className="text-xs text-muted-foreground">
                Application{" "}
                <CopyValue
                  inline
                  label="Application ID"
                  value={data.applicationId}
                />
              </span>
            </div>
            <CopyValue
              label="Webhook Events URL"
              value={new URL("/discord/events", data.origin).href}
            />
          </div>
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={events.isPending}
                onClick={() => events.mutate("checkEvents")}
              >
                Check connection
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={events.isPending || events.data?.connected}
                onClick={() => events.mutate("connectEvents")}
              >
                Connect events
              </Button>
            </div>
            <p className="text-xs text-muted-foreground" role="status">
              {events.isPending
                ? "Waiting for Discord…"
                : events.error?.message ||
                  (events.data?.connected
                    ? "Discord confirmed the URL and both subscriptions."
                    : (events.data ? "Setup incomplete. " : "") +
                      "Connect events registers this URL and enables authorization and deauthorization events. No DM is sent.")}
            </p>
          </div>
          <details className="text-muted-foreground">
            <summary className="cursor-pointer">
              Which Discord events should I subscribe to?
            </summary>
            <p className="mt-2 break-words">
              In the Discord Developer Portal, use the URL above and select both
              events.
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>
                <strong>Application Authorized</strong> identifies who installed
                the bot for future setup requests.
              </li>
              <li>
                <strong>Application Deauthorized</strong> cancels the user's
                pending setup requests across servers when they revoke access.
                Server settings stay intact.
              </li>
            </ul>
            <p className="mt-2">
              For older installs we check available bot-add audit records. If no
              record is available, only a verified owner can receive a requested
              message.
            </p>
          </details>
          {!servers.length && <p>No matching servers.</p>}
          {servers.map((server) => {
            const last = data.history.find(
              (h) =>
                !h.test &&
                h.guild === server.id &&
                ["Accepted", "Pending", "Uncertain"].includes(h.status),
            );
            return (
              <div
                key={server.id}
                className="flex flex-wrap items-center justify-between gap-3 border-t pt-4"
              >
                <div className="min-w-0 flex-1 break-words">
                  <strong>{server.name}</strong>
                  {server.requested && (
                    <p className="text-sm font-medium">Setup DM permission available</p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    <CopyValue inline label="Server ID" value={server.id} /> ·{" "}
                    {server.status}
                  </p>
                </div>
                <div className="min-w-48 flex-1">
                  <div>
                    {server.installer
                      ? "Installer · " + server.installer.name
                      : "Installer unconfirmed"}
                  </div>
                  {last ? (
                    <p className="text-amber-400">
                      {last.status === "Accepted"
                        ? "Sent to"
                        : last.status + " ·"}{" "}
                      {last.name} · {date(last.at)}
                    </p>
                  ) : (
                    <p className="text-muted-foreground">No confirmed send</p>
                  )}
                </div>
                <Button
                  variant="outline"
                  disabled={busy || (!!last && !server.requested) || server.status !== "No channel"}
                  onClick={() => review.mutate(server)}
                >
                  {last && !server.requested ? "Dispatch locked" : "Review recipient"}
                </Button>
              </div>
            );
          })}
        </TabsContent>
        <TabsContent value="message" className="grid gap-4 lg:grid-cols-2">
          <div className={panel}>
            <label className="flex items-center gap-3">
              <Switch
                checked={draft.enabled}
                onCheckedChange={(enabled) => setDraft({ ...draft, enabled })}
              />
              Allow manual delivery
            </label>
            <section className="space-y-3 border-y py-4">
              <h3 className="font-semibold">Automatic delivery</h3>
              {autoKinds.map((kind) => (
                <label className="flex items-center gap-3" key={kind}>
                  <Switch
                    checked={auto[kind].enabled}
                    onCheckedChange={(enabled) =>
                      setDraft({
                        ...draft,
                        automation: {
                          ...auto,
                          [kind]: { ...auto[kind], enabled },
                        },
                      })
                    }
                  />
                  {kind === "welcome"
                    ? "Welcome DM after installation"
                    : "Incomplete setup reminder"}
                </label>
              ))}
              <label className="block">
                Reminder delay in minutes
                <Input
                  type="number"
                  min={5}
                  max={8640}
                  value={auto.delayMinutes || ""}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      automation: {
                        ...auto,
                        delayMinutes: Number(e.target.value),
                      },
                    })
                  }
                />
              </label>
              <p className="text-xs text-muted-foreground">
                Choose 5 minutes to 6 days. The note next to Invite Bot describes
                the enabled setup DMs before the installer clicks. The welcome
                sends when Discord confirms the join.
              </p>
              <p className="text-xs text-muted-foreground">
                The reminder checks for an alert channel after the delay.
                Each message can send once per installation. Disabling a
                message cancels its pending delivery. Delay changes apply to new invites.
              </p>
              <Button
                disabled={!dirty || busy}
                onClick={() => submit.mutate("save")}
              >
                Save delivery & templates
              </Button>
            </section>
            <label className="block">
              Template to edit and test
              <select
                className="mt-2 block w-full rounded-md border bg-background p-2"
                value={template}
                onChange={(e) => setTemplate(e.target.value as typeof template)}
              >
                <option value="manual">Manual setup</option>
                <option value="welcome">Welcome DM</option>
                <option value="reminder">Incomplete setup reminder</option>
              </select>
            </label>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setTest(true)}
            >
              Test this template
            </Button>
            <p className="text-muted-foreground">
              Use {"{server_name}"} for the selected server. Saving never sends
              a DM.
            </p>
            <EmbedAccent
              value={message.accentColor}
              onChange={(accentColor) => patch({ accentColor })}
            />
            <label className="block">
              Title
              <Input
                value={message.titlePrefix}
                onChange={(e) => patch({ titlePrefix: e.target.value })}
              />
            </label>
            <label className="block">
              Description
              <textarea
                className="mt-1 block w-full rounded-md border bg-background p-2"
                rows={4}
                value={message.customDescription}
                onChange={(e) => patch({ customDescription: e.target.value })}
              />
            </label>
            {fields.map((field, i) => (
              <div key={i} className="space-y-2 rounded-md border p-3">
                <Input
                  aria-label="Section heading"
                  value={field.title}
                  onChange={(e) =>
                    patch({
                      customSections: fields.map((f, j) =>
                        i === j ? { ...f, title: e.target.value } : f,
                      ),
                    })
                  }
                />
                <SectionBody
                  value={field.content}
                  onChange={(content) =>
                    patch({
                      customSections: fields.map((f, j) =>
                        i === j ? { ...f, content } : f,
                      ),
                    })
                  }
                />
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={!i}
                  onClick={() => {
                    const copy = [...fields];
                    copy.splice(i - 1, 0, ...copy.splice(i, 1));
                    patch({ customSections: copy });
                  }}
                >
                  Move up
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    patch({ customSections: fields.filter((_, j) => i !== j) })
                  }
                >
                  Remove
                </Button>
              </div>
            ))}
            <Button
              variant="outline"
              disabled={fields.length >= 8}
              onClick={() =>
                patch({
                  customSections: [
                    ...fields,
                    { title: "Instructions", content: "" },
                  ],
                })
              }
            >
              Add section
            </Button>
            <label className="block">
              Footer
              <Input
                value={message.footerText}
                onChange={(e) => patch({ footerText: e.target.value })}
              />
            </label>
            <label className="block">
              Dashboard button
              <Input
                value={message.storeButtonLabel}
                onChange={(e) => patch({ storeButtonLabel: e.target.value })}
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={!dirty || busy}
                onClick={() => submit.mutate("save")}
              >
                Save settings
              </Button>
              <Button
                variant="ghost"
                onClick={() =>
                  patch(
                    template === "manual"
                      ? defaultMessage
                      : defaultAutomation[template].message,
                  )
                }
              >
                Restore template
              </Button>
            </div>
          </div>
          <div>
            <Preview
              message={message}
              name="Sample server"
              origin={data.origin}
              test={false}
            />
          </div>
        </TabsContent>
        <TabsContent value="history" className={panel}>
          <p>
            Accepted means Discord received the message. Read status is
            unavailable.
          </p>
          {data.queue.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-semibold">Automatic requests</h3>
              {data.queue.map((row) => (
                <div
                  key={row.token}
                  className="flex flex-wrap justify-between gap-2"
                >
                  <span>
                    {data.servers.find((s) => s.id === row.guild)?.name ||
                      row.guild}{" "}
                    · {row.kind} ·{" "}
                    <CopyValue
                      inline
                      label="Recipient ID"
                      value={row.recipient}
                    />
                  </span>
                  <span>
                    {row.due ? date(row.due) : "Waiting for installation"}
                  </span>
                </div>
              ))}
            </div>
          )}
          {!data.history.length && <p>No attempts recorded.</p>}
          {data.history.map((h, i) => (
            <div
              key={i}
              className="flex flex-wrap justify-between gap-2 border-t pt-3"
            >
              <div>
                <strong>
                  {h.test
                    ? "Admin test"
                    : data.servers.find((s) => s.id === h.guild)?.name ||
                      h.guild}
                </strong>
                <p>
                  {h.name} ·{" "}
                  <CopyValue inline label="Recipient ID" value={h.recipient} />
                </p>
              </div>
              <div>
                {h.kind || (h.test ? "Test" : "Manual")} · {h.status}
                <p className="text-muted-foreground">{date(h.at)}</p>
              </div>
            </div>
          ))}
        </TabsContent>
      </Tabs>
      <Dialog
        open={test || !!selected}
        onOpenChange={(open) => {
          if (!open && !busy) close();
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogTitle>
            {test
              ? "Review administrator test · " + template
              : "Setup DM for " + name}
          </DialogTitle>
          <DialogDescription>
            {test
              ? "Only your configured primary administrator receives the draft."
              : "Choose one verified contact. No fallback message is sent."}
          </DialogDescription>
          {test && (
            <label className="grid gap-2 text-sm">
              Server for the test
              <select
                className="min-w-0 w-full rounded-md border bg-background p-2"
                value={testServer?.id || ""}
                onChange={(e) => {
                  setTestServerId(e.target.value);
                  acknowledge(false);
                }}
              >
                <option value="">Sample server · general dashboard</option>
                {data.testServers.map((server) => (
                  <option key={server.id} value={server.id}>
                    {server.name} · {server.id}
                  </option>
                ))}
              </select>
              <span className="text-xs text-muted-foreground">
                {testServer
                  ? "Open dashboard will go to Channel & roles for this server."
                  : "Choose an installed server you manage to test its settings link."}
              </span>
            </label>
          )}
          {selected && (
            <label className="grid gap-2 text-sm">
              Saved message to send
              <select
                className="w-full rounded-md border bg-background p-2"
                value={dispatch}
                onChange={(e) => { setDispatch(e.target.value as typeof dispatch); confirmDirectPermission(false); }}
              >
                <option value="reminder">Incomplete setup reminder</option>
                <option value="welcome" disabled={invitePermission}>Welcome DM</option>
                <option value="manual" disabled={invitePermission}>Manual setup</option>
              </select>
              <span className="text-xs text-muted-foreground">
                {invitePermission
                  ? "The installer already authorized this reminder. Sending now uses the same one-time delivery as the scheduled send."
                  : "One live message per server. Sending locks further manual setup DMs."}
              </span>
            </label>
          )}
          {selected &&
            (["installer", "owner"] as const).map((role) => {
              const person = selected[role];
              return (
                <label key={role} className="flex gap-2 rounded-md border p-3">
                  <input
                    type="radio"
                    name="recipient"
                    checked={target === role}
                    disabled={!person}
                    onChange={() => {
                      choose(role);
                      if (person && selected.grants[person.id]?.startsWith("invite:reminder:")) setDispatch("reminder");
                      acknowledge(false);
                      confirmDirectPermission(false);
                    }}
                  />
                  <span>
                    {role === "owner" ? "Owner" : "Installer"} ·{" "}
                    {person
                      ? person.name + " (" + person.id + ") · " + person.source
                      : "Unknown"}
                    {person && (
                      <span className="block text-xs">
                        {selected.grants[person.id]
                          ? "Permission on file"
                          : "No active permission"}
                      </span>
                    )}
                  </span>
                </label>
              );
            })}
          {canAttest && (
            <label className="flex items-start gap-2 rounded-md border p-3 text-sm">
              <input type="checkbox" className="mt-1" checked={directPermission}
                onChange={(event) => confirmDirectPermission(event.target.checked)} />
              <span>I received this recipient’s explicit permission to send this one-time setup DM, verbally or in writing.</span>
            </label>
          )}
          {contact && (
            <strong>
              To {contact.name} ·{" "}
              <CopyValue inline label="Recipient ID" value={contact.id} />
            </strong>
          )}
          <Preview
            message={test ? message : saved}
            origin={data.origin}
            name={name}
            serverId={test ? testServer?.id : selected?.id}
            test={test}
          />
          {warned && (
            <div
              className="space-y-2 rounded-md border border-amber-500/50 p-3 text-amber-300"
              role="alert"
            >
              {prior && (
                <p>
                  Already sent to {prior.name} ({prior.recipient}) on{" "}
                  {date(prior.at)} for {prior.guild}.
                </p>
              )}
              {uncertain && (
                <p>
                  Another attempt may have reached {uncertain.name} on{" "}
                  {date(uncertain.at)}.
                </p>
              )}
              {test ? (
                <label>
                  <input
                    type="checkbox"
                    checked={repeat}
                    onChange={(e) => acknowledge(e.target.checked)}
                  />{" "}
                  I want to send another private test.
                </label>
              ) : (
                <p>Further delivery is locked for this server.</p>
              )}
            </div>
          )}
          {!test && (dirty || !data.settings.enabled) && (
            <p>
              Save your settings with manual delivery enabled before sending.
            </p>
          )}
          <Button
            disabled={
              busy ||
              !contact ||
              (warned && (!test || !repeat)) ||
              (!test && ((!token && !(canAttest && directPermission)) || dirty || !data.settings.enabled))
            }
            onClick={() => submit.mutate(test ? "test" : "send")}
          >
            {test ? "Send test to me" : "Send selected DM once"}
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
