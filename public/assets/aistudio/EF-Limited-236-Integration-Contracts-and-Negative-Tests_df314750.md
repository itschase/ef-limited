# EF Limited Editor — 236 item-by-item integration contracts

This supplement pairs with the original 236-idea backlog and the three-phase prompts. Every idea gets its own implementation contract and a negative test. These are requirements to verify, not implementation results. Existing page contents stay unchanged; all perturbation drills use safe fixtures.

## Track A

### A01 · Explicit blank route

**Integration contract:** E05 checkpoints carry a tri-state initialization marker so an intentional blank survives conversion and validation independently of exact original content stored in the baseline.

**Break-it test:** Prepare activation from a blank checkpoint while another draft still has the old Home tree. Reject any merge that materializes those legacy children or changes untouched text.

### A02 · Independent shell assignment

**Integration contract:** E07 evaluates shell reference edges independently of body revisions so scope decisions can compare exact preexisting copy and URLs.

**Break-it test:** Promote an About body revision with a private shell edit pending. If a Navbar label or existing link changes outside the selected dependency closure, reject before activation.

### A03 · Nested shell regions

**Integration contract:** G28 compositions retain security and HTTP logic outside the editable shell. Preserve exact baseline labels as independent authored nodes, including skip links.

**Break-it test:** Delete a shell region containing the selected skip destination; block publication with an explicit repair until a valid target exists rather than restoring a hidden wrapper.

### A04 · Independent route path rename

**Integration contract:** E08 binds links to route IDs while the alias registry keeps historical path choices. Do not revise visible legacy link wording during path migration.

**Break-it test:** Attempt two rename candidates from the same base in opposite submission order. The stale candidate must not steal an alias or change a referenced label.

### A05 · Registered route collision check

**Integration contract:** G29 and F02 evaluate reserved routing and audience at the resolver rather than inside authored content; all original visible labels remain literal.

**Break-it test:** Try an encoded or case-equivalent slug against protected routes. Any normalization ambiguity is rejected before rendering rather than relying on a safe-looking fallback page.

### A06 · Legacy Home visibility disposition

**Integration contract:** Phase-one migration fixtures preserve flag precedence and existing hidden nodes with their exact values without treating missing legacy keys as an instruction to reseed.

**Break-it test:** Import a hidden section with authored empty body beside a deleted extension twice. Assert both dispositions and child IDs remain stable, including through draft export.

### A07 · Legacy Features decomposition

**Integration contract:** G02 binds Features to typed demonstration inputs while preserving exact current labels and descriptions as independently authored nodes.

**Break-it test:** Remove a local preview caption and activate that scope; if copy on a second page or a live Discord template changes, fail the dependency diff.

### A08 · About article block extraction

**Integration contract:** B command history and the rich-text serializer share a transaction containing the moved block, anchor, marks and exact original caption text.

**Break-it test:** Reject a cross-document move into an incompatible inline-only slot after the paste preflight. Neither document nor the original selection may reflect half of the move.

### A09 · Creator card deconstruction

**Integration contract:** A30 exposes visual parts while G07 preserves discoverable existing contact pathways and legal copy exactly. Binding identity is separate from surrounding copy nodes.

**Break-it test:** Remove an avatar with an empty optional alt value; no generic replacement text may appear or take the contact control's accessible name.

### A10 · Governed support contact composition

**Integration contract:** G08 preserves Privacy contact semantics and text independently of Terms, while A10 retains the original email string and associated controls.

**Break-it test:** Replace the visible icon-only affordance and switch input methods during preview. A failed selection must not substitute clipboard behavior or select an adjacent profile URL.

### A11 · History dual-shell binding

**Integration contract:** F02 compares resolver and renderer audience ownership while G04–G06 keep distinct route layout revisions and original role-specific wording.

**Break-it test:** Revoke a membership while a previously authorized archive tab is cached. Changing the shell cannot expose private details or replay signed-in copy after the guard denies.

### A12 · Detail atom reachability

**Integration contract:** F09 and the dialog registry link authorable controls to the actual portal controller, retaining preexisting visible and accessible labels in migrated nodes.

**Break-it test:** Delete the opening gallery trigger while the portal is open. Close and focus recovery must find a valid surviving location without resurrecting or duplicating the old label.

### A13 · Responsive navigation split

**Integration contract:** F06 validates collapsed and desktop navigation in the shared renderer. Preserve original link text where the variants intentionally differ and retain canonical destinations.

**Break-it test:** Move a desktop navigation group during a narrow preview. Saving must not repopulate the mobile hierarchy or merge labels solely because two links share a destination.

### A14 · Service form atomicity

**Integration contract:** G12 and E09 retain the registered action, schema, and authorization independently of exact author-owned fields and labels.

**Break-it test:** Reparent the visible submit while the original form is waiting on validation. Stale responses must not attach to a different field, and no change may execute a second submit.

### A15 · Preview versus service decomposition

**Integration contract:** G16 and G22 isolate authored fixtures from sent artifacts. Record which original sample copy belongs to the website versus actual Discord output.

**Break-it test:** Replace the preview footer label with its sealed legacy fixture and disconnect the demo source; the page may show its own fallback but must never query or send production messages.

### A16 · Detached definition fidelity

**Integration contract:** E07 treats detachment as removing a dependency edge while materializing the exact effective original text and safe resource references at that revision.

**Break-it test:** Detach from an outdated instance concurrently with a staged master label change. The system must ask which effective revision to retain rather than silently picking the newest.

### A17 · Independent slot overrides

**Integration contract:** A19 resolves authored state before style or audience conditions while retaining baseline slot contents for reset.

**Break-it test:** Import an explicit blank from an older instance whose shared default now contains a label. The next save must not assign a default to blank or confuse it with hidden.

### A18 · Slot removal salvage

**Integration contract:** E03 recovery records the orphan's original path and exact content separately from publication history so restoring local text does not resurrect a shared slot.

**Break-it test:** Remove a slot, restore its contents elsewhere, then replay an old draft. Do not publish both copies or silently choose the stale ownership as authoritative.

### A19 · Named slot contract editing

**Integration contract:** A29 navigates contracts by stable slot ID, not by display labels; changing a slot name cannot rewrite its existing contents or default labels.

**Break-it test:** Change a slot from multiple children to one with three legacy text blocks present. Reject silent truncation and expose all three in the repair preview.

### A20 · Cycle detection across definitions

**Integration contract:** A24 performs cycle checks against the combined import and existing dependency graph while retaining rejected fragment text in private context for repair.

**Break-it test:** Import definitions that are individually acyclic but refer to each other through already-linked indirect slots. No partial linkage, public candidate, or data loss may result.

### A21 · Linked wrapper conversion

**Integration contract:** A16 and A23 separate definition-local IDs from the original local link semantics and exact authored text when converting siblings.

**Break-it test:** Extract a group containing both a section anchor and link from outside the selection to that anchor. Refuse any conversion that breaks the external incoming link.

### A22 · Cross-document move ownership

**Integration contract:** E02 validates per-document revision preconditions in a cross-document move while retaining original order and text in a shared receipt.

**Break-it test:** Change the destination in another tab between preflight and commit. Keep the source intact and neither create the destination subset nor replay its old parent index.

### A23 · Clipboard local link remap

**Integration contract:** A24 manifest enumerates local anchors, canonical record links, and outside links independently; original visible jump text does not change just because the target ID changes.

**Break-it test:** Paste twice into an editor with a preexisting anchor name collision; either remap each internal pair or reject without changing any preexisting href.

### A24 · Portable fragment qualification

**Integration contract:** E06 distinguishes safe unresolved draft states from activatable content. Preserve exact clipboard and template text in the private repair artifact.

**Break-it test:** Import a known visual control with an unknown action identifier. The candidate must fail activation rather than substituting a similarly named action or erasing button text.

### A25 · Per-route migration closure ledger

**Integration contract:** F01 records route plus audience plus state plus render identity with sealed copy evidence; missing instances remain findings, never blanket exclusions.

**Break-it test:** Run the ledger audit after opening a denied dialog and a mobile menu; a portal found in only one combination still fails closure without a documented disposition.

### A26 · Editor-independent website recovery shell

**Integration contract:** G24 separates editor recovery entry from site shell dependencies; preserving the authored site's exact copy does not require injecting recovery wording into it.

**Break-it test:** Disable the preview shell and introduce an invalid visible dependency. Verify owner recovery remains reachable and no editor links or generic repair notices are substituted into public layout.

### A27 · Migration of audience-specific fallback copy

**Integration contract:** F02 keeps public, denied and unavailable copy distinct even when rendered by shared components; retain the original literal variants as separate sealed references.

**Break-it test:** Serve two identical response envelopes with different audience decisions. Cache keys and route guards must keep one audience's fallback content from replacing the other's.

### A28 · Route directory reparent without renumbering

**Integration contract:** G09 keeps folder membership as authoring metadata. Link targets and exact labels continue to resolve by stable route identity and current explicit aliases.

**Break-it test:** Move a private editorial draft under a public folder name. Its access and original copy must not become public merely because the outline looks public.

### A29 · Open nested reusable definitions from usage

**Integration contract:** A31 reveals exact currently effective scope and resource revision while preserving the visible text in instances that are not included in the change.

**Break-it test:** Navigate to a nested definition from an old linked instance, then another tab promotes the root definition. Returning must show scope conflict, not redirect editing to the newer checkout.

### A30 · Part replacement with preserved exterior references

**Integration contract:** A10 and F09 require part replacement to preserve existing link and accessible-name semantics, not necessarily a component's old internal DOM identity.

**Break-it test:** Try replacing the email selection node with an incompatible link to a different protocol. Fail with a repair choice so no old contact text or action disappears.

### A31 · Family-wide slot usage preview

**Integration contract:** E07 compares affected routes against the exact revision graph and gathers original variants without confusing detached copies or same-name classes.

**Break-it test:** Change a nested shared slot with hidden instance content; a dependency report that omits its hidden use or includes a detached copy fails reconciliation.

### A32 · Unwrap while retaining authored children

**Integration contract:** A22 command infrastructure lifts exact children and anchor references with deterministic order while preserving ledger semantics for headings and copy.

**Break-it test:** Unwrap a nested group containing a field label tied to another node. If the new semantic parent cannot preserve the association, keep the original wrapper and surface an explanation.

### A33 · Route-scoped migrations for action presentation

**Integration contract:** G12, G15 and E09 keep Form command authority and editable feedback separate with exact untouched copy preserved by migration.

**Break-it test:** Migrate a fixture that accidentally renders the same registered operation twice; fixture invocation may not dispatch twice or silently drop the second presentation without a reported decision.

## Track B

### B01 · Paint-stack editor

**Integration contract:** Persist independently identified ordered fills with explicit clip and paint origin, so saving a local image replacement updates its layer without reserializing the component's other authored fills.

**Break-it test:** Remove a middle layer while another editor reorders the stack; stale saves must conflict instead of applying to the now-occupied index.

### B02 · Gradient stop interpolation

**Integration contract:** Store stop IDs and positions separately with deterministic ordering for ties; export the interpolation mode and compatibility fallback as a paired declaration without modifying the original gradient's colors.

**Break-it test:** Import two same-position stops into a reduced renderer; the hard edge stays present and the inspector reports fallback without repairing the source.

### B03 · Color gamut preview

**Integration contract:** Keep authored color coordinates with a separately derived output fallback, including gamut and alpha processing; serialization and shared-token versioning must ignore conversions made only for preview.

**Break-it test:** Switch the same editor between wide-gamut and constrained previews, then save another property; the original token bytes and all linked instances must remain unchanged.

### B04 · Foreground and surface pairing

**Integration contract:** Evaluate text/surface pairs after the active role, state and placement crop resolve; uncertain gradients and artwork need an explicit review outcome separate from numerical contrast measurements.

**Break-it test:** Overlay a light title across a black-to-white gradient and resize until it crosses the light end; a satisfactory average must not produce a pass.

### B05 · Forced colors semantics

**Integration contract:** Limit forced-colors overrides to intended semantic surfaces and affordances, and retain status labels that distinguish states without relying on a brand hue or the visual presence of an icon.

**Break-it test:** Set identical authored stock colors then activate forced colors; status labels and keyboard focus must remain independently identifiable when backgrounds disappear.

### B06 · Shape independent of border

**Integration contract:** Define clipping on the media presentation layer and stroke on the frame, using logical edges with an explicit choice for physical corners; focus belongs to the interactive wrapper.

**Break-it test:** Set zero stroke, round only inline-start, flip direction and focus the linked image; the corners must mirror while the focus outline remains intact.

### B07 · Layered elevation

**Integration contract:** Use named ordered shadow declarations and separate the effect's actual target from focus outlines and z-index; provide computed overflow diagnostics at the clipping ancestor rather than alarm on every shadow.

**Break-it test:** Animate card shadow under a clipped parent, then remove the shadow; outline and overlay stacking must not get removed or migrate with the effect.

### B08 · Fluid type envelope

**Integration contract:** Store fluid size as typed clamp endpoints, function unit, and explicit basis; preview should report container availability, zoomed effective size and unresolved references rather than computing a replacement literal.

**Break-it test:** Reparent text outside its named reference and zoom to 200 percent; fallback must be visible and the editor shall not persist the transient computed size.

### B09 · Variable font designer

**Integration contract:** Map exposed axes to the actual active font face and keep unavailable values dormant when fonts change; don’t reinterpret optical size, width, or weight as arbitrary settings on a static face.

**Break-it test:** Switch from variable to static and back under delayed font loading; controls cannot falsely report active width and the former axis choice must return.

### B10 · Text layout versus semantics

**Integration contract:** Keep semantic role and heading rank in the structural model; style presets affect font treatment only, with distinct controls for wrapping, clamping, and exposure of the full label.

**Break-it test:** Apply compact styling and line clamp to a translated H2; accessibility navigation retains H2 semantics and users can reach full content by keyboard.

### B11 · Logical spacing and edge inspector

**Integration contract:** Normalize property addresses to logical edges while retaining explicit physical declarations and a displayed percentage reference; keep changes isolated to the selected direction or linked group.

**Break-it test:** In an RTL fixture, set one physical edge and one logical edge then switch direction; only the logical declaration should move to the opposite side.

### B12 · Intrinsic and content-fit geometry

**Integration contract:** Track each box's intrinsic width, shrinking control and content constraints without inserting accessibility-harming clipping; the inspector can show the child responsible when no-fit outcomes appear.

**Break-it test:** Load a long unbroken title beside a compact badge; compare wrap, overflow and shrink variants and verify no unexpected document-level horizontal scroll.

### B13 · Named container assignment

**Integration contract:** Assign query-container identity to eligible ancestor nodes and record the selector's intended name, not a screenshot width. Report the actual nearest match and the no-match behavior.

**Break-it test:** Move a card between two nested duplicate names and then into an unmarked parent; a changed match must be visible and must not orphan overrides.

### B14 · Conditional style winner

**Integration contract:** Keep author precedence deterministic per property; computed browser view identifies injection, user overrides or ineffective declarations separately from the authored winner. Reset targets one rule ID.

**Break-it test:** Trigger hover, focus, narrow container and viewport simultaneously with user styling present; inspector must explain the discrepancy without mutating earlier authorship.

### B15 · Adaptive grid tracks

**Integration contract:** Model adaptive tracks plus explicit spans and a safe fallback, with container thresholds interpreted against the owning layout. Warn when a child's minimum or oversize span prevents the intended arrangement.

**Break-it test:** Add a two-track card to a parent that fits one track; it must fall back or show a repairable constraint rather than overflow silently.

### B16 · Sticky and overlay geometry

**Integration contract:** Distinguish scroll ancestor, positioning root and stacking context in diagnostics; registered overlays retain separate anchoring and focus behavior, even when the visual appearance of the sticky control is altered.

**Break-it test:** Nest a sticky toolbar in two overflow parents and open its popover near the edge; geometry must follow the trigger and never obscure keyboard focus.

### B17 · Portal style bridge

**Integration contract:** Pass tokens, density and locale to the portal root by declared component ownership. Ancestor container rules do not automatically follow an overlay, and theme scope should not bleed back to siblings.

**Break-it test:** Open dialogs from differently themed neighboring cards, then close one; the survivor keeps its theme, direction and appropriate focus return.

### B18 · Component shadcn slots

**Integration contract:** Define styleable shadcn parts through a versioned semantic slot registry rather than internal selectors. Preserve accessible naming, error associations, initial focus, selection and dismissal across slot moves and variant changes.

**Break-it test:** Move select help text below a sibling panel and customize option styles; accessible descriptions and correct keyboard selection must continue intact.

### B19 · Token context switching

**Integration contract:** Store authored theme context independently of workspace/recovery styling, with token revision analysis and local override visibility. Preview the chosen context without using a global root mutation.

**Break-it test:** Choose a background token matching default text, then open the editor’s revert dialog; site canvas shows the draft but recovery chrome stays usable.

### B20 · Art-directed images

**Integration contract:** Separate art direction source choice from shared media identity, cropping, and semantic labeling. Conditions set aspect fallback before decode; edited placement variants do not rewrite asset metadata.

**Break-it test:** Remove a portrait variant in a slow-device fixture; landscape fallback must retain expected proportions and the unrelated social share image must stay unchanged.

### B21 · Decorative media contract

**Integration contract:** Require placement-level alt or decorative intent independently from media titles. Action wrappers own an accessible name even when their image becomes decorative; notify rather than invent a label.

**Break-it test:** Convert the only image in a linked graphic to decorative with no text; preflight should name the missing link label instead of passing silently.

### B22 · Poster and motion alternatives

**Integration contract:** Bind poster and static alternatives to authored placements and give runtime media failures an accessible fallback. No transition, autoplay behavior or available codec is assumed to reveal essential controls or copy.

**Break-it test:** Block video delivery and autoplay under reduced motion; the intended static content, action and meaningful description remain focusable with no empty unreachable state.

### B23 · Effect phase and interruption

**Integration contract:** Effects describe compatible visual state transitions with duration, cancellation and motion preference; do not treat preview animations as business state or make essential visibility depend on transition completion.

**Break-it test:** Rapidly hover, focus and detach a repeated card mid-transition; no timers or invisible focusable content survive unmount and reduced motion remains still.

### B24 · Blend and filter isolation

**Integration contract:** Keep blend and filter effects on explicitly isolated layers, with published scope and output shown against the actual backdrop; allow text and focus rings to remain in an unfiltered layer.

**Break-it test:** Move an overlay between differently colored backgrounds; adjacent cards and text must not inherit the blend, and unsupported filters fall back predictably.

### B25 · Print-specific appearance

**Integration contract:** Represent print rules as a context over the same content graph, not an alternate unguarded page. Provide author control of print visibility without broadening the underlying audience projection.

**Break-it test:** Request print styling anonymously and with an authorized member; styled archive omits private fields for the first and still shows readable permitted fields for the second.

### B26 · Icon plate and optical alignment

**Integration contract:** Use independent icon box geometry, baseline inset and label gap mapped to a named button slot; passive icons remain separate from the interactive hit region and accessible naming.

**Break-it test:** Swap a 16px mark for a tall multicolor icon, use a long label and keyboard focus; hit area and name stay unchanged despite optical adjustment.

### B27 · Subgrid field alignment

**Integration contract:** Expose shared row-track participation for eligible History cards, with diagnosable parent requirements and explicit isolated fallback. Do not simulate shared rows with fixed heights that suppress legitimate content growth.

**Break-it test:** Detach a verbose card and move into a non-grid sidebar; it uses local sizing and doesn't retain inherited tracks or clip its action.

### B28 · Type baseline and script fallback

**Integration contract:** Declare script-specific typography stacks in the component or theme scope without rewriting copy. Use measured fallback metrics and preserve semantic headings and mixed-direction behavior during font swaps.

**Break-it test:** Block the preferred Latin face and load a mixed Arabic title late; inspect clipping, scroll jump and reading order before and after availability.

### B29 · Surface gutters and safe-area ownership

**Integration contract:** Compute safe-area contributions per shell edge and identify the sole declared inset owner when nested sticky controls are present. Keep base padding and dynamic insets independently adjustable and inspectable.

**Break-it test:** Rotate a phone with an open drawer and bottom action; nested ownership cannot double the inset or leave the button beneath the home indicator.

### B30 · Full-bleed nested section

**Integration contract:** Separate a full-bleed background track from constrained foreground tracks and retain resolved gutter ownership; model overflow explicitly instead of padding or margin hacks that depend on page order.

**Break-it test:** Set a large hero background under a root with clipped overflow; it paints to the intended bounds while keyboard traversal and page width stay stable.

### B31 · Mobile drawer size and scroll states

**Integration contract:** Treat drawer height, scroll body and footer positions as styleable slots without moving primitive-managed focus, dismissal and inertness responsibilities. Test short height and enlarged text separately from the wide canvas.

**Break-it test:** Open an oversized menu under zoom, tab to the last item and dismiss; content scrolls and focus returns to the same trigger.

### B32 · Stateful table reading density

**Integration contract:** Density controls map row heights, cell wrapping, numeric alignment and sticky behavior to table semantics without duplicating hidden rows or replacing headers with purely visual labels.

**Break-it test:** Switch density while a row action is focused beneath sticky headers; the focused row remains visible with identical accessible cell/header associations.

### B33 · Ordered mask and clip controls

**Integration contract:** Implement masks and clip shapes as artwork-layer effects with explicit unsupported fallbacks and boundaries; focus outline and interactivity are separate from clipped pixels. Do not obscure authored content or labels.

**Break-it test:** Remove mask support and navigate the artwork action by keyboard; decorative styling degrades but the whole actionable region remains perceivable.

### B34 · Fallback-aware viewport units

**Integration contract:** Store viewport units with fallback and the intended browser viewport behavior, so preview can distinguish actual dynamic changes from emulation and preserve the authored preference.

**Break-it test:** Toggle mobile browser toolbar availability and focus text entry; verify the declared fallback is used when needed without jumping a pinned action off-screen.

### B35 · Breakout placement with independent content width

**Integration contract:** Keep breakout width and internal text measure independent from DOM order; expose track/span eligibility and safe fallback at narrow size without using visual reorder to disguise document sequence.

**Break-it test:** Move a two-track callout into a one-track region and tab through neighboring links; it stacks, keeps readable measure, and preserves the expected reading order.

## Track C

### C01 · Mode-safe shortcuts

**Integration contract:** Capture active command owner at keydown and dispatch once; completion restores the invoking focus target without broadcasting the keystroke to workspace or iframe.

**Break-it test:** Close a popover while the key remains pressed. The same repeat must not become a graph delete and existing page labels must remain exact.

### C02 · IME-safe inspector

**Integration contract:** Checkpoint composed text only at an explicit field commit, pairing the local edit epoch with the current owned node; queued saves do not replace its input selection.

**Break-it test:** Move focus to a different component while conversion awaits confirmation. The old input either commits to its original field or recovers, never overwriting the new selection.

### C03 · Keyboard command finder

**Integration contract:** Command results carry role, eligibility, and stale-candidate reason; invoking an action rechecks those against current context before taking focus.

**Break-it test:** Revoke editor permissions while a command result remains highlighted. Activation produces a persistent denial and returns focus without mutating graph or copy.

### C04 · Touch move picker

**Integration contract:** Capture the source selection and destination slot generation in the move dialog; after confirmation restore focus by stable moved node identity.

**Break-it test:** Delete the destination while a touch menu is open. Confirm must show the vanished slot without dropping the source into its previous array position.

### C05 · Nested drag edge scroll

**Integration contract:** Keep one drag session and frame loop per pointer; recompute eligible scroller after reparenting overlays and write document state only on a valid drop.

**Break-it test:** Scroll reaches a portal boundary and owner switches browser tab. Returning must not resume movement or move a draft node.

### C06 · Click-through selection ladder

**Integration contract:** Resolve a visual occurrence up to an authored identifier before opening the selection ladder; selection updates the crumb, never invokes public event handlers.

**Break-it test:** Pick an overlapping text node beneath a guarded button; verify label focus resolves correctly without sending any real action or changing button text.

### C07 · Lock-aware selection

**Integration contract:** Store manual lock as a reversible node property, separate from inherited permissions; selected lock warnings identify the governing owner.

**Break-it test:** Try unlocking a child through keyboard while its parent is protected by role. The command must explain the inherited restriction and preserve both flags.

### C08 · Reveal in outline

**Integration contract:** Restore viewport around selected structure row without committing scroll state to the page or changing its active author breakpoint.

**Break-it test:** Reveal a hidden dependent node while comparing a second audience; only the intended outline pane moves, and no hidden content becomes visitor-visible.

### C09 · Selection restoration

**Integration contract:** Determine focus fallback from graph neighbors before transaction, then resolve the surviving ID after commit or inverse; announce only committed changes.

**Break-it test:** Delete the focused row while a peer deletes its proposed fallback. Focus must reach a surviving ancestor, not browser body or a trapped removed control.

### C10 · Quick scope breadcrumb

**Integration contract:** On entering definition scope, carry occurrence and route as history breadcrumbs; exiting returns to the last authorized occurrence, not the first matching template.

**Break-it test:** Detach the occurrence in another tab. Scope breadcrumb cannot resolve the detached node as the old shared definition or edit another route’s copy.

### C11 · Add palette aliases

**Integration contract:** Palette transactions record selected component and chosen parent/slot, render prerequisites before confirmation, and focus inserted node only on successful insertion.

**Break-it test:** Remove a required source permission after palette search produces a result. Stale insert must not silently bind an alternative provider or alter a page label.

### C12 · Mixed-value multi-edit

**Integration contract:** Freeze the exact eligible ID list with per-field prior values and stable draft base; inverse restores only edited properties for accepted instances.

**Break-it test:** One node moves to a different active component scope during review. The batch is rejected or narrowed explicitly, never crossing from local to linked definitions.

### C13 · Atomic sibling grouping

**Integration contract:** Represent group as one transaction with wrapper identity and original position map; inverse restores local anchors, sibling indexes and selection.

**Break-it test:** Group a label with an unrelated portal-owned disclosure trigger. Reject invalid semantics without orphaning labels or replacing either object's copy.

### C14 · Selection bookmarks

**Integration contract:** Bookmarks store private logical ID and last explicit context, checking current route access before attempting to center it; they produce no document command.

**Break-it test:** Demote the maintainer account before returning to an administrator-only bookmark. Jump fails without leaking the protected breadcrumb title or opening another view.

### C15 · Dual-pane comparison

**Integration contract:** Each preview pane has its own identity, audience, focus stack and browser dimensions but shares the deliberately pinned candidate; compare events cannot mutate author graph.

**Break-it test:** Force comparison state transitions and keyboard Esc on opposite panes. No action changes active design scope or activates a visitor-only hostile fixture.

### C16 · Canvas fit and reset

**Integration contract:** Camera controls transform only the editor view; record zoom and pan in private session state and preserve a reachable reset even after a resize.

**Break-it test:** Open inspector on a phone after zooming into a deep node. Reset works without editing element sizes or changing the user's browser zoom.

### C17 · Compound text paste

**Integration contract:** Translate pasted rich text to approved semantic nodes through one inspectable editor command; on rejection preserve source material and current selection for a plain-text retry.

**Break-it test:** Paste hostile formatting into an existing article; no script or event handler runs, no existing prose is overwritten following a rejected preview.

### C18 · Heading outline assistant

**Integration contract:** Inspect heading level by resolved native semantics and governing component source, with any fix explicit and separate from font or layout commands.

**Break-it test:** Fix level during a competing change to color on the same title. Commit must preserve color and precise copy, or surface the conflict.

### C19 · Link text and destination editor

**Integration contract:** Link dialog carries a stable node, selected text range, and old href; validate both independently and restore focus to the opening trigger on cancel.

**Break-it test:** While modal is open, source text range changes in another tab. Do not apply a previously valid link to a different word.

### C20 · Reusable content snippets

**Integration contract:** Insertion makes a detached clone with new local identities and references mapped by preflight; editor labels it as typed snippet copy.

**Break-it test:** Update a recipe immediately after selecting it but before applying. Confirmation rechecks version and never replaces existing copies or previously authored text.

### C21 · Find replace review

**Integration contract:** Find-and-replace scopes to precise authored string fields, selected matches, and revision, showing shared-source effects before one auditable transaction.

**Break-it test:** A concurrent edit reorders identical phrases. Do not guess which occurrence to replace; keep original copy and surface only unresolved candidates.

### C22 · Asset placement crop helper

**Integration contract:** Store per-occurrence crop, focal region and semantic alt intent separately; changes preserve prior values for one named undo operation.

**Break-it test:** Asset gets replaced while crop editor remains open. Do not apply old pixel coordinates to new content silently or discard other occurrences’ alt strings.

### C23 · Clipboard remap preview

**Integration contract:** Preflight clip fragments against active route context, listing slot, anchor, action and asset map explicitly before one atomic graph insert.

**Break-it test:** Clipboard bundle targets a missing approval action. The paste cannot degrade into an enabled public link or partially apply unrelated children.

### C24 · User-visible undo labels

**Integration contract:** Undo previews scope and transaction label, and the command service reports inverses and focus once; recovery and revision restore remain separate operations.

**Break-it test:** A stale Undo follows a teammate’s move of the target node. Refuse blind reversal and preserve the coherent draft and unchanged copy.

### C25 · Workspace personalization

**Integration contract:** Save panel positions and shortcut pins as user-only preferences with versioned reset; loaded preferences cannot define visible page nodes.

**Break-it test:** Put a keyboard shortcut or dock name outside the current capability set. Reopen studio with safe defaults, leaving appearance and text invariant.

### C26 · Hidden setup-state walkthrough

**Integration contract:** Walkthrough items point to authored slots and fixed-role fixtures; advance by completion checks but preserve active draft and current workspace navigation.

**Break-it test:** Close guided setup while a fixture simulates late permission denial. Resuming must not send a setup action or reuse the previously allowed persona.

### C27 · State-note handoff

**Integration contract:** Attach private notes to stable nodes and state keys; orphan retention is separate from page renderer and annotated text remains exact.

**Break-it test:** Rename and detach a state-bearing component with unresolved notes. Handoff must show old context, not move the note to some same-named public node.

### C28 · Guidance conflict check

**Integration contract:** Guidance checker consumes explicit action/help relationships, showing which variants it checked; repair is a separately approved author command, never automatic text rewriting.

**Break-it test:** Client enters no label because icon-only control has a reviewed accessible name. Rule must recognize that contract rather than inventing placeholder copy.

### C29 · Mobile review to precise edit

**Integration contract:** Send inspector return intent as logical node plus authorized route/state, preserving collapsed drawer selections only after successful focus restoration.

**Break-it test:** Long press over a real link in detached preview. Native Safari behavior remains unchanged and it cannot receive an editor shortcut from the parent.

### C30 · Quick compare for content revisions

**Integration contract:** Compare uses underlying content base and selected paragraph span; restore produces a new field-scoped draft and records a single inverse.

**Break-it test:** Split the paragraph in another session during compare. Do not apply archived text to the adjacent paragraph or wipe punctuation from unchanged headings.

### C31 · Scheduled-copy rehearsal without automation

**Integration contract:** Clock override stays in fixture context and visibly identifies timezone; reset leaves authored timestamps and policy dates untouched.

**Break-it test:** Refresh while simulating month rollover in another locale. No scheduled task is enqueued and simulated date cannot surface in public metadata.

### C32 · Safe task-specific workspace

**Integration contract:** Workspace recipes configure editor panels and default preview contexts separately; role checks run before revealing remembered privileged panels.

**Break-it test:** Open a saved onboarding workspace after role downgrade. Visiting it does not display previous private state, save defaults, or alter website copy.

### C33 · Screen-reader order repair

**Integration contract:** Traversal groups actual semantic relationships and targets corrective architecture commands with focus fallback. Accessibility diagnostics never mutate DOM or visitor content without approval.

**Break-it test:** Two controls share duplicate labels in repeated rows. Diagnosis names each occurrence and must not fix by silently renaming either visible label.

### C34 · Plain-language data copy review

**Integration contract:** Evaluate approved fixture substitutions in read-only context, preserving exact authored punctuation and using explicit missing versus zero behavior.

**Break-it test:** Preview an unexpectedly empty related record while viewing a restricted persona. No substitution exposes privileged values or rewrites current page copy.

## Track D

### D01 · Typed collection designer

**Integration contract:** Retain sealed authored field labels and assign stable field keys independently; persist constraints in a collection schema checked at every write, not just form submission.

**Break-it test:** Rename a populated required field and attempt to save an invalid alias value in another tab. Existing binding and saved value survive the rejected write.

### D02 · Inline array promotion

**Integration contract:** Record each promoted inline row key and exact value in the migration map; transactionally create draft collection and replace only reviewed draft bindings.

**Break-it test:** Modify an inline row after previewing promotion. Apply refuses the stale base and public output retains exact row text and order.

### D03 · Saved editorial worklists

**Integration contract:** Store owner-private worklists as query descriptors separate from authored route and published collection views; validate keys on load.

**Break-it test:** Remove access to a saved filter field and reopen that worklist. It reports that predicate unavailable instead of showing every record or changing public filters.

### D04 · Reference navigator

**Integration contract:** Build reverse references from stable IDs and classify active, draft, template and action consumers separately; never add provider internals to the owner-visible index.

**Break-it test:** Delete an optional draft target while its old revision remains live. The draft reports a missing reference, and the active page still links correctly.

### D05 · Curated release annotations

**Integration contract:** Persist commentary and editorial dates in an owner collection with an external Watcher record ID, never overlaying service fields during serialization.

**Break-it test:** Make a vehicle sell out after annotating it as a favorite. Commentary remains exact, while stock changes without author edits; an absent target cannot bind by title.

### D06 · Pinned and computed results

**Integration contract:** Resolve pins through the same authorized projection as automatic results, preserving approved order and canonical exclusion IDs; fingerprint continuation by effective query and pins.

**Break-it test:** Reorder a pin and downgrade viewer before using its old cursor. Require refresh, without duplicate cards or disclosing inaccessible pin counts.

### D07 · Relationship cardinality inspector

**Integration contract:** Make cardinality and nullable status part of each binding contract; explicit list operations such as a single authorized cover have typed results.

**Break-it test:** Replace an optional cover relation with a photo list. Old scalar usages report incompatibility and do not silently select the first photo.

### D08 · Named lexical row contexts

**Integration contract:** Bind row aliases to unique lexical scopes instead of shared column names, and preserve sample choice independently of the stored node.

**Break-it test:** Move a photo caption to a release-level region with equally named fields. No implicit remap, unrelated provider request, or saved value loss occurs.

### D09 · Group summary aliases

**Integration contract:** Identify group aliases by owning collection and authorized query shape, with a distinct result type from individual records.

**Break-it test:** Remove price access and open a previously grouped price view. It cannot disclose group order, labels or counts from protected cached results.

### D10 · Typed calculated field builder

**Integration contract:** Represent calculations as versioned expressions over registered typed fields and explicit null policy; store authored formula independently of live observations.

**Break-it test:** Feed a verified detection date and absent sellout date into elapsed-time logic. It returns unknown, never zero elapsed or an implied sale.

### D11 · Condition explanation inspector

**Integration contract:** Execute typed conditions only after projection and trace the selection with authorized samples. Copy variants stay app-authored; choosing a branch cannot change data or invoke an action.

**Break-it test:** Delete a condition input and switch to a public audition; trace reports unavailable safely without naming or loading protected branch media.

### D12 · Typed formatter variants

**Integration contract:** Apply locale-sensitive formatters after authorization while retaining exact source value, currency code, timezone and canonical sort keys.

**Break-it test:** Change viewer timezone near midnight and pass a zero-priced fixture. Time ordering stays stable, and zero is formatted rather than replaced by missing-value text.

### D13 · Typed empty value editor

**Integration contract:** Write inherit, blank, unset, false and zero as explicit variants in the author model; migrate exact content before interpreting display fallback.

**Break-it test:** Save an explicit blank, update the shared default, then undo an unrelated property change. The blank stays blank and is not overwritten by defaulting.

### D14 · Owner-approved import mapping

**Integration contract:** Import only against a sealed preview base revision and stable identity map; issue a deterministic operation receipt with row-version guards for undo.

**Break-it test:** Another tab edits a row after dry run. Apply refuses the stale base; retrying an already accepted import cannot duplicate records or override the newer edit.

### D15 · Collection merge assistant

**Integration contract:** Model merges as an explicit survivor and remap table with authorized dependency checks; retain source identity for references not selected for change.

**Break-it test:** Attempt merge while a separate draft updates an inbound relationship. No cross-draft overwrite occurs, and the editor gets an actionable partial-scope conflict.

### D16 · Authenticated query capability map

**Integration contract:** Register allowed operators as well as projected fields per audience, and apply permissions before sort, filter, summaries and cursor generation.

**Break-it test:** A guest uses a member's saved price sort, filter and cursor after entitlement loss. Neither response data nor result order or total disclose prices.

### D17 · Per-server binding context

**Integration contract:** Include authorized server ID in binding signature and expected context in action inputs, invalidating in-flight work when server choice changes.

**Break-it test:** Switch from A to B during a delayed A lookup. Late A response cannot populate B's view or become the implicit recipient for B's controls.

### D18 · Fixture audience switcher

**Integration contract:** Label fixture graphs and substitute them at the adapter boundary without writing them to real providers; retain a separate record of read-only integration proof.

**Break-it test:** Run the same preview as anonymous and manager, then attempt a guarded simulated send. No live lookup or send occurs, and protected sample fields are absent for guests.

### D19 · Reusable filter definitions

**Integration contract:** Version reusable predicates and scope approved parameters separately from each caller; dependency review identifies impacted views before changing a signature.

**Break-it test:** Remove a field used by one shared predicate. Dependent queries stop with a named repair path instead of quietly clearing the filter or expanding results.

### D20 · URL-backed filter views

**Integration contract:** Decode only declared URL parameters and keep canonical defaults with the route manifest; incompatible continuation is invalid if URL filters or audiences change.

**Break-it test:** Reopen an old filtered link with a retired operator and mismatched cursor. The page explains the reset and cannot apply arbitrary provider predicates.

### D21 · Dynamic collection detail routes

**Integration contract:** Use stable record identity and an approved alias map independent of authored slug. Preserve exact existing URLs and HTTP status behavior until migration is reviewed.

**Break-it test:** Rename a private translated entry to collide with a public alias. Reject the collision without leaking the private entry through redirects, metadata or sitemap.

### D22 · Authorized action parameter editor

**Integration contract:** Separate presentational label fields from typed action inputs. The runtime computes actor, subject and authorization; preview sources can supply fixture inputs only.

**Break-it test:** Move a setup action out of server context and rename it. It stays unbound rather than repurposing the original server or choosing a substitute write.

### D23 · Indexed query shape hints

**Integration contract:** Expose query costs against approved indexed operation shapes; preserve the author's chosen query in draft while offering a narrowed alternative.

**Break-it test:** Configure an unsupported whole-archive sort and open the page preview. It surfaces the unsupported query rather than silently fetching all rows or using a different order.

### D24 · Coalesced projection reads

**Integration contract:** Coalesce per-request only by compatible provider, query and audience projection; batch relations without sharing protected supersets across contexts.

**Break-it test:** Render three public cards and one admin specimen with equal IDs. Public reads may merge, but the admin projection cannot satisfy a public response.

### D25 · Cursor compatibility check

**Integration contract:** Bind opaque continuation to query, audience and effective membership generation; specify refresh when a stable browsing snapshot is unavailable.

**Break-it test:** Insert and remove a computed result while changing pin order between pages. No repeated pin, skipped stable generation or reuse of a mismatched token.

### D26 · Localized records and inherited fields

**Integration contract:** Store translated fields as locale-scoped author values linked to stable records; preserve exact original wording and distinguish intentionally blank from inherited translations.

**Break-it test:** Leave a localized subtitle blank, publish a newer source subtitle, and switch audience. Blank remains blank and fallback cannot expose restricted locale copy.

### D27 · First-class event timelines

**Integration contract:** Represent timeline event source and verification independently from authored wording and formatting. Preserve real observation and record chronology rather than sealing runtime events in the template.

**Break-it test:** Add an owner estimate and then ingest a newer verified sale. Both retain provenance, and a verified timestamp cannot be replaced by editorial commentary.

### D28 · Source adapter capability negotiation

**Integration contract:** Record provider capabilities and permitted fields separately from document format version, with reviewed aliases and unavailable markers.

**Break-it test:** Retire a field and reorder exported JSON keys. Existing content imports faithfully, but the obsolete binding cannot silently choose a field with a similar label.

### D29 · Localized route matching and references

**Integration contract:** Resolve links from stable entity ID, locale, route ID and permission; keep aliases independent of authored localized labels and copy.

**Break-it test:** Rename the French route while the English page is unchanged. English links remain exact and an unpublished French variant cannot leak through resolver or metadata.

### D30 · Read model parity across web and service previews

**Integration contract:** Use the same approved read model where useful while preserving each surface's exact original sample copy and declared fixture/live state.

**Break-it test:** Restyle a widget specimen and restore an earlier web layout. The Discord delivery payload, recipient and live event processing remain unchanged.

### D31 · Asset rights inheritance at row level

**Integration contract:** Classify variant and derivative rights through reference resolution; check both media and record authorization before creating public URLs or metadata.

**Break-it test:** Replace a public cover with a derived thumbnail of private gallery media. Anonymous page and share crawler receive approved fallback, never the derivative or source URL.

### D32 · Owner data validation across references

**Integration contract:** Apply declarative cross-record rules at the authoritative write boundary and preserve invalid drafts for correction. Authorized editors receive conflict context scoped to the target dataset.

**Break-it test:** Two tabs independently mark different French records uniquely featured. One write succeeds; the other surfaces a conflict without clipping or discarding the proposed title.

### D33 · Explicitly bounded time-series views

**Integration contract:** Define timezone-aware bucket boundaries, authorized aggregate operands and observed data coverage; separate empty and unsampled periods in the response shape.

**Break-it test:** Truncate collection during a daylight-saving switch and review a protected metric as guest. Missing buckets are not synthesized as zero and no private aggregate appears.

### D34 · Contextual record picker links

**Integration contract:** Project record-picker disambiguators through current owner permissions but persist stable IDs, not titles or sample rows.

**Break-it test:** Delete a record while an identically titled record remains. Editor reports the unresolved link with repair, without replacing it or leaking the deleted record publicly.

### D35 · Projection budget diagnostics

**Integration contract:** Tie budget attribution to source signatures and tested fixture cardinality, showing projected requests separately from observed reads.

**Break-it test:** With three repetitions of a large collection, demonstrate batching or notify excess cost without changing item order, visibility, or promoting sampled fixture records to live sources.

## Track E

### E01 · Crash recovery inbox

**Integration contract:** Recovery entries bind account, document, and base revision; opening recovery loads a side-by-side buffer that has no autosave authority until accepted.

**Break-it test:** Switch accounts after a forced reload with unrecovered About changes; verify the recovery listing and direct retrieval reveal nothing, and the prior published generation and both server drafts remain intact.

### E02 · Same-path conflict resolver

**Integration contract:** Use stable node IDs when comparing source/current/local values and show explicitly whether a conflict came from field edit, node removal, or template change.

**Break-it test:** One editor deletes a container while another edits its caption; compare keeps the orphaned caption recoverable without resurrecting the removed container or producing a new live revision.

### E03 · Undo across autosave

**Integration contract:** Group keyboard and pointer moves using the same transaction boundary and make inverse commands conditional on the affected nodes' latest versions.

**Break-it test:** After autosave, another editor relocates the same item; Undo opens a conflict rather than pulling it from its newer parent, and unrelated dirty About content remains available.

### E04 · Queued offline edits quarantine

**Integration contract:** Persist only private edit commands offline with their original document generation and command IDs; surface divergent parent structure during replay.

**Break-it test:** Try reconnecting after an offline move and a failed Publish click; only the move reaches draft reconciliation, with no release receipt, service action, or anonymous content change.

### E05 · Scoped draft checkpoint

**Integration contract:** Save a checkpoint with exact route drafts and shared dependency pins; restoring stages selected records for confirmation and leaves current unrelated entries in place.

**Break-it test:** Open About checkpoint after its linked Navbar was replaced; declining the proposed remap changes neither Navbar nor About nor the live pointer.

### E06 · Freshness-aware candidate receipt

**Integration contract:** Record approval against one canonical prepared receipt and force renewed review if any of its live base, included dependency, or approved cohort changes.

**Break-it test:** Modify a token revision after review; the old candidate cannot rebuild itself around newly saved values even when its visible title and selected route labels still match.

### E07 · Shared dependency impact card

**Integration contract:** Compute blast radius by traversing pinned linked components, aliases, style tokens and shells; surface closure separately from initially selected routes.

**Break-it test:** Publishing an About copy edit while Home uses a draft Navbar must not advance the Navbar pin or affect Home. Explicitly including that Navbar invalidates the prior impact review.

### E08 · Atomic alias cutover

**Integration contract:** Prepare one route-table pointer carrying redirects and dependent canonicals for the entire affected cohort; preserve reserved endpoints and audience restrictions.

**Break-it test:** Simulate an anonymous alias targeting a restricted History route; preparation fails with unchanged routing, no index entry and no disclosed target through metadata.

### E09 · Publisher permission recheck

**Integration contract:** Require freshly evaluated publisher privilege, candidate identity, and exact route/dependency approval at the switch, not just when preparing the candidate.

**Break-it test:** Revoke publisher role between Prepare and Activate and try the restore and compatibility paths too; every attempt leaves the active pointer fixed and emits no operational effect.

### E10 · Ambiguous activation receipt

**Integration contract:** Keep operation status stable through acknowledged, pending reconciliation, committed, and definitely failed; ensure reloading never silently starts a new write.

**Break-it test:** Drop the client after commit and force a transient direct-read miss; the UI must not claim definitive failure or allow duplicate history entries, service retries, or changed drafts.

### E11 · Delivery confirmation ladder

**Integration contract:** Track origin receipt, warmed edge revision, and old-window media availability independently; show cache delays without relabeling current authority.

**Break-it test:** Warm old output and fail fresh asset delivery in a controlled test; confirmation stays incomplete, rollback does not fire automatically, and all known-good draft and archive references remain available.

### E12 · Restore without draft rewrite

**Integration contract:** Keep restore authorization separate from draft creation and fingerprint unaffected drafts against their current bases; restore can only change approved live editorial closure.

**Break-it test:** Restore Home while About has unsaved and locally recovered work; reopening confirms both private buffers remain and current availability never reverts to historic stock.

### E13 · Renderer version handoff

**Integration contract:** Store renderer capability metadata on immutable publication and supply a compatibility receipt for active, candidate, and rollback snapshots.

**Break-it test:** Simulate old Worker code incapable of reading a new node family; block rollout or code rollback unless a matching manifest is explicitly chosen, rather than substituting legacy defaults.

### E14 · Legacy import dispositions

**Integration contract:** Mark raw inputs and semantic outcomes independently, preserving intentional blank and missing values even where defaults would paint alike.

**Break-it test:** Seed blank heading and hidden release list plus overlength footer; review must identify all three dispositions without trimming, exposing hidden blocks or writing any live or draft record.

### E15 · Repeatable import receipts

**Integration contract:** Base deterministic migration identity on stable source identifiers and target role, not execution time or local path; preserve protected alias and dependency provenance.

**Break-it test:** Re-run matching legacy fixtures on another platform and then interrupt/restart; hashes and object counts stay stable and no active state is touched by the rehearsal.

### E16 · Legacy shadow disagreement report

**Integration contract:** Compare draft and live shadows separately and label expected policy-only differences apart from missing authored content; keep report outputs private.

**Break-it test:** Create an About mismatch isolated to a saved draft and a separate History error-state mismatch; reports name each source correctly and anonymous users see neither shadow.

### E17 · Portable draft dry run

**Integration contract:** Treat manifest parsing, compatibility, asset checks and route collisions as a read-only stage with no reservations, uploads or document saves until approval.

**Break-it test:** Import a bundle referencing a missing image and colliding alias; inspect storage and routing before and after cancelling and confirm identical IDs, counts and pointers.

### E18 · Temporary asset quarantine

**Integration contract:** Assign quarantine IDs independent of public delivery URLs and authorize per owner; only deliver published derivatives with current classification and stable bytes.

**Break-it test:** Send a failed or excessive-size replacement for an existing hero image; direct anonymous access to its staging ID fails and the old image remains unchanged.

### E19 · Asset rollback reachability

**Integration contract:** Use reachability from live, retained, prepared and saved draft roots before considering cleanup and repeat the check immediately before retirement.

**Break-it test:** Prepare one candidate with an older shared image while a cleanup decision is pending; cleanup retains it, and abandoned images alone may become eligible after grace.

### E20 · Revoked asset restore gate

**Integration contract:** Separate retained audit bytes from permission to deliver; public media checks use current withdrawal classification even for historical links.

**Break-it test:** Revoke one old banner, attempt historical restore and direct fetch, then confirm the existing approved route remains and prohibited bytes never become public again.

### E21 · Corrupt live manifest recovery

**Integration contract:** Verify fallback snapshot integrity, source, route compatibility and current protected policies before serving it; expose degraded status only to appropriate operators.

**Break-it test:** Break the active digest and invalidate the previous fallback too; route returns safe unavailable, not factory or private draft content, and recovery UI remains accessible.

### E22 · Preview outbound denial

**Integration contract:** Make preview defaults empty of production credentials and external dispatch capability; use dedicated fixture transports, no scheduler side effects, synthetic audience data, and separate session/cache.

**Break-it test:** Attempt welcome notification and an automated release tick in the preview; no downstream requests, production mutations, or shared-cache writes occur.

### E23 · Independent operations status

**Integration contract:** Represent editorial and service health with separate IDs, permissions and explicit retry scopes; retrying verification or publishing cannot enqueue a delivery.

**Break-it test:** Inject Discord failure after editorial activation and refresh/retry the publication UI; the new public revision persists, draft autosave remains usable and dispatch count does not increase.

### E24 · Outage-resistant operator entry

**Integration contract:** Serve minimal recovery routes from a server-owned entrypoint independent of editable navigation, assets and theme while retaining real session checks.

**Break-it test:** Break the Navbar renderer and remove custom CSS, then attempt recovery with owner and anonymous sessions. Owner gets keyboard-operable access; anonymous sees no draft data.

### E25 · In-flight candidate failure cleanup

**Integration contract:** Record stranded artifact provenance by candidate operation and apply two-stage cleanup after checking active, newer candidate and old-client references again.

**Break-it test:** Interrupt before pointer switch then create a second candidate reusing the first asset; garbage collection must not jeopardize the second candidate or existing publication.

### E26 · Home data outage without fake emptiness

**Integration contract:** Set freshness and role scope on the release section fallback rather than replacing the full Home document; preserve other section layout and authored metadata.

**Break-it test:** Warm last verified list, time out, expire it, then return valid empty; status changes correctly across all three while current Home fingerprint and stock events remain unchanged.

### E27 · History deep-link outage semantics

**Integration contract:** Choose raw status and cache semantics from provider outcome before hydration; use safe unavailable handling when existence or audience cannot be established.

**Break-it test:** Time out lookup for a real public vehicle and then recover; no cached 404 persists and no temporary response reveals hidden records or rewrites metadata.

### E28 · Current availability fails independently

**Integration contract:** Keep archive identity, imagery, and detection time on different read contracts from live availability; hide live availability claims when its freshness cannot be proven.

**Break-it test:** Fail just the inventory read during a known release; archive stays available, stock cannot become guessed sold-out, and the integration emits no Discord change.

### E29 · Legal copy authority failover

**Integration contract:** Provide a verified approved policy fallback without editable shell or media dependencies, and log the delivery generation privately for operator reconciliation.

**Break-it test:** Break full renderer and policy asset service; only approved text/contact can remain public, and no cached draft policy or default replacement is substituted.

### E30 · Features and dashboard preview independence

**Integration contract:** Share renderer behavior but isolate illustrative sample data from guild-scoped operational state and existing setup controls; previews must be read-only.

**Break-it test:** Remove Widget provider for Features and Dashboard and compare two guild personas; neither cross-server values nor real outbound sends appear as substitute preview content.

### E31 · Server Manager settings read outage

**Integration contract:** Bind Server Manager editing enablement to a fresh configuration read for the current guild, and never reinterpret missing response as unconfigured.

**Break-it test:** Simulate a valid session with provider timeout, try saving defaults, then restore provider; existing alert channel and reminder delay remain intact and no DM was created.

### E32 · Discord service partial failure

**Integration contract:** Resolve config, guild membership, channel visibility and delivery receipts on separate tracks; isolate retries from actual Discord dispatch controls.

**Break-it test:** Degrade receipt lookup while membership and config stay healthy; UI shows delivery unknown without hiding current channel or replaying a prior welcome or reminder.

### E33 · Dynamic route cache recovery

**Integration contract:** Distinguish alias resolver outage from verified absence, with audience-safe canonical and indexing behavior that does not promote private targets.

**Break-it test:** Force provider timeout on a public alias pointing to a dynamic record, then change caller role; both attempted responses avoid shared negative-cache pollution and protected metadata.

### E34 · Optional section tripwire

**Integration contract:** Mark optional slots as isolatable only when not responsible for navigation, legal or access and preserve focus/scroll during a local fallback activation.

**Break-it test:** Crash one optional gallery instance while opening the footer; footer navigation continues, diagnostics identify only that node, and there is no whole-page retry loop.

### E35 · Cost-limit fallback without dashboard contagion

**Integration contract:** Cap provider attempts per route/action and honor server budget signals; preserve independent cached editorial layout without replacing privileged data with broader queries.

**Break-it test:** Exhaust synthetic History quota under back-navigation and pagination; request count remains bounded, About and Privacy still work, and no dispatch or scanner activity rises.

## Track F

### F01 · Route scenario manifest

**Integration contract:** Join router exports and editor capability declarations to a versioned inventory keyed by route and actor. Make the evidence collector retain exact source anchors and raw route matcher IDs when a route appears in multiple shells.

**Break-it test:** Remove one declared missing-record fixture and require a row-level coverage error rather than a successful route count.

### F02 · Audience decision parity

**Integration contract:** Generate an actor ledger with server membership, granted capability and intended action for the same URL. Compare GET status, returned fields, visual affordance and action receipts without treating frontend visibility as proof.

**Break-it test:** Give an actor access to a different server only; the original server remains denied even if the rendered component type is identical.

### F03 · Logout back-cache canary

**Integration contract:** Use separate test browser contexts and a unique per-session synthetic string carried in a protected field. Capture pageshow persistence, early snapshots and settled output alongside account switch and routing events.

**Break-it test:** Simulate deliberately stale restored content and require the harness to catch a one-frame marker, even if final validation removes it.

### F04 · Protected derivation oracle

**Integration contract:** Store paired snapshots whose only difference is an inaccessible backing field, including manufactured ties and nulls. Compare observable sequence, section existence, continuation tokens after normalization, and any asset used as a conditional fallback.

**Break-it test:** Force a guest-facing tie-breaker on a restricted field and demonstrate differences are found despite identical visible card text.

### F05 · Repeated semantic identity

**Integration contract:** Track graph node ID, repeated occurrence ID and physical DOM reference independently. Validate label/control, hint/error and expandable relationship edges when one template renders multiple instances and components mount through portals.

**Break-it test:** Assign two triggers the same target and prove the harness fails even where one at a time visually appears correct.

### F06 · Responsive reading-order witness

**Integration contract:** At every meaningful authored sequence witness, persist intended DOM order and separately record the observable tab and announcement sequence. Test a width transition without changing route, demonstrating that a viewport change alone does not invalidate order.

**Break-it test:** Inject a visually first instructional item after its dependent control in focus order and require failure.

### F07 · Interaction equivalence trace

**Integration contract:** Send all three inputs through one observation layer that records command identity, source node, destination node, slot and inverse. Compare resulting serialized graphs with a fixed ID seed.

**Break-it test:** Suppress the keyboard command commit while still moving the visual ghost; authoritative graph and history assertions must reject that apparent success.

### F08 · Gesture interruption oracle

**Integration contract:** Place a drag in a nested scrolling region with separate viewport and panel offsets. Sample scroll deltas, transient insertion marker and command receipts before and after lost capture.

**Break-it test:** Force a competing touch event on the real device; any further autoscroll delta or persisted move after cancellation is failure.

### F09 · Modal orphan focus test

**Integration contract:** For dialogs whose trigger can disappear, declare fallback target IDs by interaction owner and test the browser's actual active element after dismiss. Include paused transition and breakpoint-driven removal, not just direct delete.

**Break-it test:** Hide the original trigger and leave focus on body or behind an inert overlay; either condition must fail.

### F10 · Focus occlusion map

**Integration contract:** Map target clipping against the visual viewport and known overlays, then verify the final in-view representation during keyboard traversal. Repeat at browser zoom without treating iframe scaling as equivalent.

**Break-it test:** Add an opaque sticky bar over the focused target; a visible outline in computed CSS does not allow the test to pass.

### F11 · Composited contrast witness

**Integration contract:** Capture the composed backdrop and transition extrema for representative media, gradient, forced-color and default states. Associate the contrast proof with the actual authored color pair and fixture image used to produce it.

**Break-it test:** Replace the background with an adversarial bright image; if the detector cannot judge the new result, it must flag manual verification.

### F12 · Live region noise budget

**Integration contract:** Collect renderer event announcements, browser accessibility snapshots and a screen-reader witness for consequential changes. Separate ordinary save progress from actionable error announcements and moving focus.

**Break-it test:** Produce five queued saves followed by one rejected move; failure is a missing announcement or additional repeated error that displaces the useful one.

### F13 · Nested action semantics

**Integration contract:** Inspect actual anchor and button ancestry and bind gesture target to intended action receipt. Compare reading/click/tap/keyboard routes in the narrowest supported fixture rather than asserting only on declared roles.

**Break-it test:** Inject a nested CTA inside a whole-card anchor and confirm detection even when the button handler stops propagation.

### F14 · Reduced-motion functional parity

**Integration contract:** Intercept system preference changes during an active transition and snapshot controls and application state afterward. Test with animation completion events never dispatched and check idle lifecycle.

**Break-it test:** A motion-free path that never reveals a section or never clears a lock is a failure even if decorative screenshots match.

### F15 · Stale versus empty oracle

**Integration contract:** Provide identical list counts across separate empty, unavailable, stale and denied fixtures to stop the test relying on count alone. Read source classification, authorized retry affordance and user-facing copy independently.

**Break-it test:** Supply old archive records with unavailable live status and ensure no fallback labels the records confirmed current.

### F16 · Direct render parity snapshot

**Integration contract:** Compare a direct independent route and simulation using identical document digest, locale, role, container widths and clock. Normalize only pre-approved simulation labels, intentional disabled action behavior and recorded dynamic values.

**Break-it test:** Introduce a text or alt-value difference invisible in screenshot dimensions and require the semantic comparison to fail.

### F17 · Container threshold triplets

**Integration contract:** Read computed properties at named container thresholds and include an unchanged browser viewport control. Record both candidate containment ancestor and its measured box.

**Break-it test:** Insert a nearer unnamed container with a different width; the selected declaration must still point to the intended named ancestor.

### F18 · Initial head contract

**Integration contract:** Collect initial response headers, parsed head, browser navigation destination and hydrated head separately. Keep a stable title/description/metadata sealed from owner-authored values rather than hand-typing a similar fixture.

**Break-it test:** Inject both duplicate robots and mismatched canonical metadata; the reporting must distinguish each problem.

### F19 · Alias and HTTP status contract

**Integration contract:** Check redirects without following, then replay the complete journey with history and retained approved query parameters. Correlate old URL, final router ID and canonical path in the receipt.

**Break-it test:** Introduce a loop or an apparently correct 404 shell returned at HTTP 200; reject both distinct failures.

### F20 · Anonymous social image probe

**Integration contract:** Store only expected public derivative ID and anonymous response proof for the social image. Compare content type, bytes digest, cache access and relationship to resolved document version.

**Break-it test:** Use a restricted original image that opens with an owner cookie; anonymous route metadata and fetch must not expose it.

### F21 · Runtime parity probe

**Integration contract:** Run a shared suite keyed to route/actor/state in Node and separately isolated Worker fixtures. Compare normalized public data, protected behavior and status while recording exact runtime capabilities.

**Break-it test:** Masking a runtime-only auth header or fallback discrepancy as generic output variance must fail the allowed-difference checker.

### F22 · Physical Safari evidence row

**Integration contract:** Define shortest useful real-device journeys, including physical drag interruption, tap-only move, VoiceOver reading and hardware keyboard where relevant. Record OS, browser, device, orientation and observation timestamps.

**Break-it test:** Label a simulator or desktop WebKit run physical-device evidence and require schema rejection rather than marking it passed.

### F23 · Continuous drag performance trace

**Integration contract:** Record selection, hit-test, update, paint and persistence timestamps alongside scroller activity. Lock the test to a fixture and trace duration; retain worst frames separately from the median command latency.

**Break-it test:** Artificially inject repeated layout work only during dragging and demonstrate a smooth first-click metric cannot hide the regression.

### F24 · Collection request cost guard

**Integration contract:** Count source-level requests and rows visited by projection key rather than browser fetches alone. Compare one, many and differently authorized consumers with same/different pagination windows.

**Break-it test:** Configure distinct audiences with syntactically similar projections; cache sharing that collapses them is a failure even if faster.

### F25 · Sanitized failure evidence bundle

**Integration contract:** Bind every redacted bundle to fixture version, actor, candidate and exact first failing assertion. Include a short sanitized replay recipe and no authentication-bearing storage state.

**Break-it test:** Place canary strings in synthetic secrets, route fixture values and third-party response headers; verify those never enter the exported bundle.

### F26 · Boot-failure document contract

**Integration contract:** Block all application script, then selectively fail the route bundle in a separate run. Split routes requiring authorized session from genuinely public documents before testing initial content.

**Break-it test:** Return universal SPA markup for a missing route; no visual shell or JavaScript-dependent status can satisfy the independent status assertion.

### F27 · Initial-to-hydrated semantic diff

**Integration contract:** Canonicalize harmless generated IDs and spacing but preserve authored characters, value ordering, heading relationships and intended control labels. Diff initial HTML and earliest stable accessibility tree with data fixtures frozen.

**Break-it test:** Change a literal caption after hydration and ensure the semantic seal flags drift despite visually similar geometry.

### F28 · Hydration interaction race

**Integration contract:** Gate script execution and issue one pre-hydration interaction, then release the barrier and replay separately. Observe browser-native navigation or explicit unavailable state and exact eligible action receipt count.

**Break-it test:** Queue the same gesture twice from bootstrap and hydrated listeners; duplicate action must fail regardless of final control state.

### F29 · Public origin canonical guard

**Integration contract:** Use a synthetic host and protocol matrix including supported canonical, fallback and non-public preview origin. Collect resolved redirect and canonical metadata from raw HTTP, not client fallback.

**Break-it test:** Inject only a disallowed origin hint into the fixture and require a canonical-safe response without external traffic.

### F30 · Cross-tab permission revocation

**Integration contract:** Record baseline grant identity, revocation acknowledgement and attempted protected operation receipts from independent sessions. Leave the affected dialog open to test true stale UI instead of refreshing.

**Break-it test:** Keep another server grant active; show the original server remains denied despite the session appearing authorized elsewhere.

### F31 · Aborted privileged response probe

**Integration contract:** Hold a synthetic response with a unique marker until a public route becomes active, then release it. Check hydration, cache namespaces, visual toast history and accessibility output independently.

**Break-it test:** A body never displayed but incorrectly stored in a guest cache must still fail the test.

### F32 · Service Worker cache isolation check

**Integration contract:** For deployments with a service worker, inventory eligible URL classes and cache keys, including authenticated-to-anonymous transitions and sharing across tabs. Run independently of normal HTTP cache checks.

**Break-it test:** Prime with one actor, switch account and go offline; returning old private bytes is failure even when UI later clears.

### F33 · Out-of-order freshness test

**Integration contract:** Attach request IDs, source freshness timestamps and response ordering to fixed-clock evidence. Resolve newest allowed data separately from the newest network completion.

**Break-it test:** Deliver stale response last and inject repeated status callbacks; neither stale overwrite nor a second final announcement may pass.

### F34 · Virtualized focus retention

**Integration contract:** Record semantic record identity and action target across virtualization eviction and reuse. Choose one expected focus fallback and verify both keyboard continuation and activation after filtering.

**Break-it test:** Recycle the same element for another record while focus is retained; invoking an action on the old record must fail.

### F35 · Runtime error tripwire

**Integration contract:** Maintain a per-scenario allowlist keyed to a named, justified error and runtime, with actionable provenance. In CI retain first causal event as well as final assertion.

**Break-it test:** Inject two superficially similar warnings on different routes; the allowlist must not suppress the unexpected warning outside its own witness.

## Track G

### G01 · Home as an editorial front door

**Integration contract:** Reuse Home’s current literals and authored sequence as the mounted recipe; make the editorial and live-release regions separate dependency roots with local absence policy.

**Break-it test:** Fail only releases in a cold direct visit. Compare unaffected Home text, header, focus and links against baseline; neither region should be rewritten or treated as inherently required.

### G02 · Features as authored demonstration

**Integration contract:** Features should mount a public illustration adapter with explicit example provenance, never the signed-in configuration or real Discord action layer, even if both share a presentation primitive.

**Break-it test:** Remove the example dataset or provide an unexpected server-shaped result; require fallback using the existing scoped copy and zero dereference of real private server context.

### G03 · About as the project’s own authored story

**Integration contract:** Model the current About story and credit as ordered authored text/links; allow a separately controlled asset and timeline recipe without repurposing the actual monitoring log as editorial content.

**Break-it test:** Make the creator art unavailable or delete it in a synthetic copy; original paragraphs, links and order survive and no new live timeline terms appear.

### G04 · History browse independent of detail

**Integration contract:** Keep browse query encoding with History’s router while collection controls become movable; source results, provider failures and filtered-empty remain separate runtime classifications.

**Break-it test:** Revisit a saved filtered URL after toggling layout and using Back. Fail if filter is reset by shell choice, an empty-state label changes, or a detail request invents a filter.

### G05 · History detail own layout per projection

**Integration contract:** Resolve direct release detail using stable route identity and the existing approved record projection. Capture protected and public states separately, including approved gallery alt/caption and record field formats.

**Break-it test:** Open with a known ID whose media provider fails and an actually absent ID. Assert correct response/status and no silent fallback to a different vehicle or modified title.

### G06 · Member Archive layout without permission forks

**Integration contract:** Preserve guest/member render semantics at the projection boundary, including condition operands and authorization for aggregate and media paths, not merely which components mount.

**Break-it test:** Start as member with seeded restricted price, sign out elsewhere and navigate Back. Require no private price, equivalent ordering channels, or member-derived image in early view.

### G07 · Terms as authored legal document

**Integration contract:** Seal approved Terms content and policy-owned dates separately from shared shell/style versions. Preserve original section semantics and effective existing footer/contact navigation.

**Break-it test:** Break one approved style or media dependency in a rehearsal. The recovery path serves the authorized policy, never a private draft or synthesized “current” date.

### G08 · Privacy as its own authority

**Integration contract:** Seal Privacy source, publication and existing contact affordance independently of Terms; layout reconstruction must not change the contact target, select behavior, heading structure or metadata.

**Break-it test:** Restore a prior site layout while the active approved policy record is newer. No prior approval is used to replace current text and no CSS hides essential contact access.

### G09 · Custom editorial route independence

**Integration contract:** Create stable IDs for editorial routes, preserving path, metadata and current data context independently of authored body and shell. Test renamed paths only on synthetic pages.

**Break-it test:** Attempt to adopt a reserved alias or a protected target via a copied public page. Reject before activation and compare actual authored page heads/destinations against seal.

### G10 · Public/member changelog as a source projection

**Integration contract:** Use release-note prose exactly from the existing approved source while the current member/public authorization, ordering, withdrawal and version override stay explicit adapter behavior.

**Break-it test:** Hide a withdrawn release or fail the source in fixture; page never exposes generated draft notes or invents a version to fill an empty view.

### G11 · Dashboard start page as independent task hub

**Integration contract:** Bind Dashboard content to signed-in visitor and capability context, not whatever server was last rendered in the manager route; each document has its own ownership and state.

**Break-it test:** Sign in as two fixture subjects in the same browser sequence; Dashboard direct open displays applicable memberships and baseline copy without inherited server-specific guidance or prices.

### G12 · Server settings page per server identity

**Integration contract:** Validate per-server actor and ID outside authored sections, then resolve registered settings and status controls. Design-mode selection never becomes active service context.

**Break-it test:** Open a guarded confirmation, change entitlement or navigate to a different server, then submit the old control. It is denied without applying settings to either server.

### G13 · Admin overview independent dashboard

**Integration contract:** Admin Overview reads approved summary values through registered adapters; its editable panels and local fallback do not become scheduler controls or unconditional dependency gates for admin access.

**Break-it test:** Fail a summary source at startup and open the Overview directly. Shell, baseline heading and independent operation links remain; no background job is started by mounting a placeholder.

### G14 · Admin servers as a composed directory

**Integration contract:** Server directory layout may move or remove columns but filters, action permissions, current stable ID and presence truth retain source ownership. Capture labels and help strings for each audience/state.

**Break-it test:** Filter while a server leaves. An old row cannot submit against a recycled ID, and the renderer cannot substitute a new role label or resurrect removed field.

### G15 · Onboarding has distinct owner states

**Integration contract:** Keep onboarding authorable text and visual workflow separate from recipient, permission, recorded consent and actual one-time delivery. Read-only simulation has explicit states and no capability writes.

**Break-it test:** Preview two roles and a setup error while changing tab. No message is sent, saved recipient is untouched, and no simulated approval replaces real policy.

### G16 · Embeds page separates representation from sent artifacts

**Integration contract:** Render authorable embed exemplars from fixture or the approved service preview projection; generated web preview, stored settings and previously sent Discord message remain independently owned.

**Break-it test:** Edit the synthetic example or fail its provider. Previously sent content and template settings fingerprints stay unchanged, status stays marked as simulation.

### G17 · Monitor as conditional owner surface

**Integration contract:** Bind Monitor status to source and timestamp semantics, with local optional sections and independently governed trigger controls. Store empty, stale, unavailable and healthy classes outside authored CSS.

**Break-it test:** Return fresh metadata but fail status intermittently. Panel does not report verified current results or automatically increase polling while other Monitor controls remain present.

### G18 · Dispatch always separates draft and live

**Integration contract:** Keep Dispatch preview, destination summary and confirmation visible as editable parts, but dispatch identity, supported labels and exact effect are part of a registered capability.

**Break-it test:** Reorder visual controls and make preview look similar to Send in a fixture; accessible labels still distinguish actions and no cancelled or denied submit reaches a real service.

### G19 · Testing has deliberately inert fixtures

**Integration contract:** Testing route may switch fixture state and presentation, while environment identity/output source and ephemeral synthetic values never persist into live settings or fallback.

**Break-it test:** Remove the configured test transport or feed an invalid environment response. Testing stops with its verified state, not default production credentials or a real test send.

### G20 · Images Manager configurable but asset ownership stable

**Integration contract:** Media visual manager is independent from asset authorization and processing state; retain original upload semantics/labels and mark derivatives before any candidate includes them.

**Break-it test:** Break processing after an image is selected in Preview; candidate cannot claim a private original is published or replace current asset while processing fails.

### G21 · Bot surface selectable sections by capability

**Integration contract:** Bot page may relocate or hide authored presentation of tab groups, preserving tab-specific source data, action authority and direct route behavior; no duplicate service writes.

**Break-it test:** Open an existing command deep link with role removed or context absent. Correct restricted status is shown, and no tab change or visual reconstruction issues a command.

### G22 · Widgets as authored panels backed by read-only examples

**Integration contract:** Author Widget panels as web layout and use the existing approved preview inputs. Do not confuse a Discord widget command name with an independently published HTTP route.

**Break-it test:** Disable the preview provider and request both Widgets and Features directly. Existing labeled fallbacks and auth scopes remain; no attempted delivery or fabricated website path appears.

### G23 · Metadata editor own utility surface

**Integration contract:** Keep route/meta copy and safe public origin procedures as approved values outside style controls; editing metadata UI presentation cannot bypass schema, media privacy or indexing checks.

**Break-it test:** Inject invalid canonical target or a private share image in candidate fixture and verify existing public metadata is unchanged and activation fails.

### G24 · Pages authoring tool separate from designed site

**Integration contract:** Pages editor workspace may personalize pane layout and shortcuts separately from authored site tokens; maintain direct authenticated recovery and tidy no-write preview handling.

**Break-it test:** Apply hostile synthetic overlay and unreadable theme values. Direct keyboard-only recovery works without authored CSS and does not save over a real draft.

### G25 · Hero bridge does not become an alternate writer

**Integration contract:** Keep Hero legacy entry point delegating to one shared Pages writer and original hero locator rather than maintaining separate settings. Preserve existing content and deleted-state provenance.

**Break-it test:** Open Hero then remove its counterpart in authorized synthetic Pages fixture; old entry doesn't create a new hero, regenerate copy or write to the previous settings path.

### G26 · Admin release notes edit surface isolation

**Integration contract:** Separate Admin Changelog tool chrome from generated notes and authorized new release operations. Keep current public/member catalog and draft semantics pinned appropriately.

**Break-it test:** Modify a test editor layout or mock release list state and demonstrate no GitHub release call, changelog publish, generated-code drift, or changed visitor copy.

### G27 · Cross-page navigation context handoff

**Integration contract:** Model navigation context as a documented safe transfer between routes rather than global shell data. Only track allowed filter and anchor hints; record/server choices do not silently follow a public link.

**Break-it test:** From a scoped server settings view navigate to Privacy/History and Back; no public URL, hydration state or canonical contains the server identifier.

### G28 · Error states as their own page documents

**Integration contract:** Give not-found, denied and temporarily unavailable distinct documents or state templates, preserving exact existing public messages. Real HTTP/access semantics stay at the route owner.

**Break-it test:** Exercise an unknown route, a known detail with outage and a denied private path in the same session. Confirm distinct raw responses, exact approved fallback copy and no protected record existence.

### G29 · Route graph integrity under direct entry

**Integration contract:** Keep direct route commitments in a registry that can verify every real path independently, including route contracts, audience checks and assigned compatible fallback.

**Break-it test:** Load only a bookmarked nested route with shared Home data disabled; route own document and local fallback work, with no hidden dependency on Home reading or preloaded permissions.
