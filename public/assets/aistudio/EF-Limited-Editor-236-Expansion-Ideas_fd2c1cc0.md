# EF Limited Pages Editor · 236 expansion proposals
**Private planning inventory.** This extends the [published Ideas proposal](https://github.com/itschase/ef-limited/discussions/153), not a claim of implemented features, a set of tickets already approved, or a schedule. Every numbered item has a proposed change and an observable acceptance check. Overlapping technical and route ideas are intentionally different: a reusable mechanism must pass on the actual page, with explicit state and audience, before that page is considered covered. These are proposed capabilities and tests, not proof that the current editor or a future build passes them.

## Read this first: what “fully editable” and “its own true page” mean

- **No opaque visuals.** A visible authored block is a selectable node, an editable inner slot/field, or an explicitly documented semantic/runtime exception. Registry mapping includes navbar/footer/menu/portal states, labels and help, skeletons, empty/denied fallback, rich text blocks and nested controls. Being generated from a predefined array or service must not make a visual node fixed. Anything purely hidden at a breakpoint or in an inactive tab stays findable/editable by the owner from the outline; visibility in the editor must never expose protected visitor data.
- **Page-owned structure with reusable dependencies.** Each route has a stable ID, its own document, SEO/alias contract, audience policy, selected shell, editable fallback states, and its own draft and verification scope. A shared Navbar or Release Card can be chosen and versioned; it is not an unavoidable route wrapper. True page does not mean duplicating CSS, mutating a provider, or bypassing a guarded API. Direct open, reload, Back, meaningful response status, and meaningful offline/unavailable behavior count, not just a successful link click in the editor.
- **No silent resurrection or scope creep.** Old pages migrate visual intent as one-time editable content. Deliberately empty/hidden/deleted is not missing; defaults only return with an explicit restore/import. Preview, Save, publish and restore write boundaries are distinct. Review the effective blast radius of any token, shell/alias, component or owner collection change.
- **Only semantic and operational constraints.** Browser-native UI internals, route security, action identity/authorization, stock confirmations, current policy and emergency recovery do not become arbitrary draggable production behaviors. Their appropriate authored presentation still has an owner; justify exceptions, tell the editor why, and offer a viable alternative. Preserve current store, Discord, archived records, private fields, member/server access and recipient/configuration rules.
- **Fail honestly and locally.** Optional failure gets a local editable fallback; confirmed empty, last verified/stale, unavailable, missing and denied are distinct. Public fallback must not leak restricted records or claim current stock from old samples; privileged failures shall never perform substitute writes. Independent route and recovery paths must not need viable site theme/navigation or known-working decorative assets to function.

## Make it implementable without making the editor smaller

| Recommended order | Work packages | Exit proof before continuing |
| --- | --- | --- |
| **Foundation: things that would ship the old limitations again** | A graph, G page coverage, E isolation/recovery, F proofs | Blank/deleted survives; all route/state ownership mapped; real status/role and fallback are honest; offline recovery/preview can't cause live writes. |
| **Hard vertical trial** | A+C+B+D on Home, Archive, release detail and one guarded server settings flow | Move real nested field, eliminate planned hero, restructure authored decorative and data states, reuse a card on two widths, author new dataset, verify independent page and protected actions. No code-per-layout. |
| **Depth work** | Per-element design controls, reusable definitions, CMS, tooling and editor efficiency | Recipe vs local vs linked differentiates scope; viewport/container and focus behavior prove on actual devices; portability and scoped undo survive a clean import. |
| **Route-by-route expansion and rehearsal** | Every G application case, policy and aliases, dependent shell cohorts, admin and recoveries | Individual positive and negative fixtures; no unexplained hidden visual hardcodes. Activate only after the correct owner approval; rehearsal may remain entirely local. |
| **Ship with evidence** | E+F exact candidate proofs, rollback and service/access checks | Production scope is explicit; coherent fallback and recovery survive dependency loss. An invalid required test is not a pass. |

**Minimum review evidence per item:** affected route/shared scope, owner (author/config vs provider), registered element/fixture IDs, exact candidate version, input mode where relevant, baseline/measured result, failure handling, and link to reproducible evidence. In planning, the acceptance below is still a proposal, not a passed check. Keep ideas that require investigation as decisions and proof cases rather than declaring all expansions approved to implement immediately.

## Breakdown

| Track | Ideas | Range |
| --- | ---: | --- |
| A. Page structure, assemblies and full element ownership | 33 | A01–A33 |
| B. Appearance, styling, media and layout physics | 35 | B01–B35 |
| C. Workspace, writing and everyday authoring | 34 | C01–C34 |
| D. Collections, bindings and service data | 35 | D01–D35 |
| E. Drafts, publication, recovery and degradation | 35 | E01–E35 |
| F. Verification, accessibility, performance and diagnostics | 35 | F01–F35 |
| G. True-page coverage and route-specific workflows | 29 | G01–G29 |

## Degraded behavior contract

| Signal | Visitor sees | Operator sees | Must not happen |
| --- | --- | --- | --- |
| Optional display block fails | Other navigation/content survives; editable local fallback | Node and dependency, retry or safe replace | Crash whole page, undo an unrelated action, or trigger unbounded retries |
| Upstream live source late or unavailable | Last verified dated data if permitted, or clearly unavailable | State age, live-vs-archive reason and scoped retry | Infer sold out, declare live in-stock from stale data, or invent no results |
| Verified empty / record absent | Real no-results state or correct not-found status | Query/record result reason, matching policy | Judge provider timeout as empty, leak protected existence or permanently cache temporary failure |
| Permission or identity changed | Safe denied experience and working public entries | Appropriate reason and authorized recovery/account path | Leak protected DOM, hidden prices or data through counts/order, or substitute live write |
| Shared shell or theme invalid | Last-approved compatible shell or a bounded local/accessibility fallback by contract; route body where valid | Affected scope; dependency diagnostics and direct independent recovery | Restore an unapproved draft/default, hide legal/recovery paths, or global error due to one local component |
| Candidate publish/restore incompatible | Current valid public release stays in service | Exact blocker (asset/schema/role/routing); preserve newer drafts | Partial promotion, new unsafe operation on retry, or reverting Watcher stock/Discord |

---

## A. Page structure, assemblies and full element ownership

### A01 · Explicit blank route

**Proposed improvement:** Persist empty authored documents without seeding defaults. Removing every section must not require keeping an unused placeholder just to defeat defaults. Mark a saved empty document as intentional, distinct from an uninitialized route.

**Acceptance check:** Save an empty Home and reopen to zero authored children. Compare preview and published output, then insert one new section and verify it is the only body child.

### A02 · Independent shell assignment

**Proposed improvement:** Let each route reference a shared or local shell separately from its body. A redesigned About header should not force a global Navbar edit. Store body and shell revision references independently and list inherited versus local ownership.

**Acceptance check:** Switch About to a local shell without changing Home or About body nodes. Undo the reassignment and confirm the original shared shell returns without rolling back later body edits.

### A03 · Nested shell regions

**Proposed improvement:** Expose header body and footer as ordinary structured regions with declared placement contracts. The original footer arrangement should not be a permanent scaffold. Give the shell separately addressable named regions using the same ordered child graph as page content.

**Acceptance check:** Add a second footer region and remove the original on an editorial route. Reload and publish the changed shell, and verify route resolution and required policy destinations still work.

### A04 · Independent route path rename

**Proposed improvement:** Retain a stable route identity when an owner changes its path. An owner should be able to simplify a URL without relinking every internal CTA. Resolve authored links by route identity and make preservation of an old alias explicit.

**Acceptance check:** Rename an editorial page and confirm internal references resolve without altering its tree. Check both routes after a rename with an alias, then remove the alias and confirm the old path does not continue resolving accidentally.

### A05 · Registered route collision check

**Proposed improvement:** Compare proposed slugs against product-owned and dynamic route patterns. A new editorial title must not be able to take over an account or application route. Validate reserved patterns and effective aliases together, not only literal public slugs.

**Acceptance check:** Reject an editorial draft claiming the admin path before activation. Also prove a neighboring nonreserved slug succeeds and the existing protected route keeps its original resolver.

### A06 · Legacy Home visibility disposition

**Proposed improvement:** Import hidden Home sections as preserved hidden nodes without regenerating removed sections. Existing owners should not lose the distinction between hidden content and removed content at migration. Map hidden items as authored nodes but record absent items as intentional omissions.

**Acceptance check:** Migrate a fixture with telemetry hidden and a deleted extension; reload preserves each state distinctly. Open the hidden node in the tree and reenable it; the deleted extension must not reappear during either operation.

### A07 · Legacy Features decomposition

**Proposed improvement:** Migrate preview frame headings explanatory text and demonstration controls into separate children. Moving the whole showcase is not meaningful control if the copy and preview remain locked together. Import its visible pieces with independent identities and retain the preview renderer as a registered behavior.

**Acceptance check:** Move a preview caption out of Features showcase without remounting a sealed copy. Save and reload, then verify that the demo still resolves its approved example data while the moved caption is still editable.

### A08 · About article block extraction

**Proposed improvement:** Support moving an authored figure and caption between rich article and ordinary layout tree. An authored figure must not become trapped because the first version entered it through the rich-text editor. Use a typed block conversion or a shared graph command across that boundary.

**Acceptance check:** Move a captioned figure to a sibling grid and undo atomically while preserving its anchor. Reopen the moved figure and verify its asset, alt intent, caption, anchor and reading order survive; a rejected destination leaves the source intact.

### A09 · Creator card deconstruction

**Proposed improvement:** Migrate the profile illustration creator links and contact affordances into independent children. A creator redesign should not require hiding the entire card. Represent art, personal links, and contact elements as separately selectable slots while preserving actual contact semantics.

**Acceptance check:** Remove the illustration while the legal contact affordance remains available. Reinsert different art and check that both policy pages retain the intended contact path without restoring the original avatar.

### A10 · Governed support contact composition

**Proposed improvement:** Model email selection as a transport-neutral authored action separate from visible contact formatting. Click-to-select should not require the current legal card wrapper. Bind the selection behavior to the authored email value and expose text, label and placement independently.

**Acceptance check:** Move the email into a footer group; activation retains address selection without introducing a copy field. Check the selection contains precisely the full email; keyboard access and focus remain intact after moving it.

### A11 · History dual-shell binding

**Proposed improvement:** Let public and signed-in History compose distinct shells around a shared body definition. Style and navigation needed by signed-in users should not leak into guest History. Resolve shell by the audience selected by the real runtime, never by visual condition alone.

**Acceptance check:** Replace the signed-in header and verify anonymous History keeps its own header and content. Check one canonical detail under both sessions and confirm neither its identity nor access requirements changed.

### A12 · Detail atom reachability

**Proposed improvement:** Expose the release detail gallery toolbar counter caption and close affordance as editable slots. Detail overlays hide visual parts when closed, but those parts remain valid editing targets. Register the authorable toolbar and dialog slots independently of the runtime focus controller.

**Acceptance check:** Replace the counter markup and move close affordance without breaking its registered dialog behavior. Open and close by keyboard after moving controls; focus returns to the opener and the visible count still reflects the selected image.

### A13 · Responsive navigation split

**Proposed improvement:** Separate shared navigation content from desktop and collapsed presentation slots. The mobile navigation often needs genuinely different headings and groups. Let it reference the same canonical destinations while maintaining its own compositional tree.

**Acceptance check:** Edit a mobile menu title without changing desktop navigation or copying the link definitions. Rename a shared link once and see both versions update; replacing the mobile group does not rewrite desktop order or duplicate destination IDs.

### A14 · Service form atomicity

**Proposed improvement:** Make registered setup field display and helper content movable while form ownership stays fixed. Owners should be able to recreate the layout without losing or reimplementing field behavior. Bind registered fields and helper references by identity rather than visual position.

**Acceptance check:** Move the channel helper and confirm the same field is submitted and validated by the same operation. Submit a failing input and verify the server error still associates with the moved field; an incompatible new parent must be rejected without loss.

### A15 · Preview versus service decomposition

**Proposed improvement:** Represent the website embed demo as editable composition while keeping actual Discord content renderer independent. Authors need to change what Features demonstrates without changing Discord operations. Put the preview and real embed behavior on different render and action contracts.

**Acceptance check:** Remove demo preview metadata and confirm real Discord embed configuration remains identical. Confirm that preview-only changes neither send a message nor alter the configuration a real dispatch would use.

### A16 · Detached definition fidelity

**Proposed improvement:** Materialize effective inherited and locally overridden nodes when detaching a shared instance. Detachment should keep the current appearance instead of reverting to defaults. Materialize effective child values and allowed references without copying service state or creating a second master.

**Acceptance check:** Detach a modified Home callout and confirm later master edits leave its structure and copy unchanged. After reload, edit the detached node locally and verify the original retains its own link and sees later definition changes.

### A17 · Independent slot overrides

**Proposed improvement:** Track inherit clear and authored replacement separately on compound instances. A deliberately blank slot is different from an untouched one. Store overrides by instance and slot identity with clear separate from inherit and replacement.

**Acceptance check:** Clear one slot on Home and replace the default, then check only the inheriting History slot changes. Reset the Home slot and verify it rejoins the new default without touching its neighbor or recreating removed local children.

### A18 · Slot removal salvage

**Proposed improvement:** Recover locally authored children from removed shared slots into a named repair tray. Changing a shared structure must not erase work done on individual pages. Compute impacted local children before promotion and retain their original attachments and provenance for repair.

**Acceptance check:** Remove a slot used on About, restore its retained child elsewhere, and verify no duplicate appears. Decline the promotion and verify no graph changed; then accept into a recoverable state and verify restored content survives reload.

### A19 · Named slot contract editing

**Proposed improvement:** Enable owners to define stable slot labels cardinality accepted roles and defaults on their own compound. Compound authors need to define where variability is allowed without asking a developer. Stable named slots encode their purpose and allowed children separately from the current visual order.

**Acceptance check:** Build a timeline compound with marker and repeated event slots; reject incompatible insertion with a reason. Rename a slot without breaking existing instances, and verify the owner can edit its default as an ordinary selectable child.

### A20 · Cycle detection across definitions

**Proposed improvement:** Validate indirect dependencies in compound insertion and import. A library can form a loop indirectly even if direct self-insertion is blocked. Validate graph dependencies against the candidate and existing definitions before committing.

**Acceptance check:** Attempt A contains B and B contains A; persist neither half of the invalid command. Confirm an unrelated nested compound succeeds and that rejection creates no new draft revision or cleanup work.

### A21 · Linked wrapper conversion

**Proposed improvement:** Turn an existing selected sibling set into a reusable definition while preserving order. An existing header should become reusable without rebuilding it by hand. Extract the selected authored siblings into a definition, retain local links, and replace the source with a linked instance.

**Acceptance check:** Convert a header group and reuse it on Features without reconstructing its children. Edit one child in the definition and verify both references follow while their distinct local values remain unchanged.

### A22 · Cross-document move ownership

**Proposed improvement:** Move selected subtrees between drafts as one transaction with explicit destination dependencies. Moving across pages should not mean copy then delete with two saves. Use one reviewed graph transaction and treat unresolved context bindings as repairable rather than guessed.

**Acceptance check:** Move a section from Home to About and undo once to restore both documents without a duplicate. Verify a failed dependency check does not remove the source; successful undo restores both sibling orders and all moved references.

### A23 · Clipboard local link remap

**Proposed improvement:** Regenerate copied local IDs and retarget references internal to the fragment. Paste should avoid duplicate browser anchors while preserving intentional internal relationships. Distinguish local IDs referenced within the copied material from route links and shared resource identities.

**Acceptance check:** Paste a heading and its own jump link into History; link points to the copied heading but external links remain unchanged. Repeat the paste twice and check each jump targets its own heading; existing links on both pages still resolve.

### A24 · Portable fragment qualification

**Proposed improvement:** Preflight references as satisfied importable remappable or unavailable before applying an imported tree. Moving a compound into a different document should not require reading raw exported JSON. Provide a dependency list and preserve unsupported references as explicit issues rather than guessing.

**Acceptance check:** Import a contact compound when a required registered action is missing; get a repair item and no active broken action. Resolve the registered action and resubmit without rebuilding the compound; the repair cannot grant permissions unavailable in the destination.

### A25 · Per-route migration closure ledger

**Proposed improvement:** Track all visible baseline instances including conditional states and portals to graph IDs or justified invariants. A route-level checkbox does not prove every nested part can be edited. Inventory ordinary, empty, unavailable, denied, and portal content against source and rendered behavior with a declared owner.

**Acceptance check:** Walk loaded empty and denied dashboard plus opened overlay; every visible authored atom has a selectable migrated counterpart or a recorded disposition. Fail sign-off if a live visual part only appears in one state and remains opaque or unaccounted for after migration.

### A26 · Editor-independent website recovery shell

**Proposed improvement:** For site-wide navigation, allow a completely blank public authored shell while keeping the owner recovery entry outside authored route ownership. A theme or shell assignment edit cannot move or obscure that entry, and ordinary visitors should not see maintainer affordances substituted for missing public elements.. A broken or intentionally plain site layout should never leave its owner unable to reach editing. Keep that owner-only tool route separate from the public navigation graph.

**Acceptance check:** Publish Home without Navbar or Footer, reopen it from the fixed owner entry, and verify the public page shows no secretly restored navigation or maintainer control.. Use an anonymous browser to confirm the editing path is not advertised and an unauthorized request is still denied.

### A27 · Migration of audience-specific fallback copy

**Proposed improvement:** For History detail, separate the deliberate signed-in, anonymous, and unavailable presentations into referenced authorable documents rather than binding all three to one presenter component. Preserve their current runtime status and access decisions.. A single fallback template can force copy meant for guests into signed-in screens. Treat each presentation as its own valid authored composition without giving it control over request classification.

**Acceptance check:** Change only the anonymous unavailable heading, and verify an accessible detail and the signed-in fallback retain their own headings, structures, and HTTP behavior.. Verify the change survives a direct reload and does not replace the correct signed-in detail when that data is available.

### A28 · Route directory reparent without renumbering

**Proposed improvement:** Let owners move editorial pages between folders in the Pages outline without automatically changing their slugs or stable route identities. Offer an explicit path-change operation separately so navigation restructuring does not invalidate existing front-door links.. The editor outline is an authoring convenience, not the routing source of truth. Maintain explicit stable identity across folder operations and preserve links based on canonical targets.

**Acceptance check:** Move an editorial page under a different directory and reload; its public URL, references, and authored children survive but the outline parent changes. Reject moving a directory under itself.. Check both existing internal references and the direct URL before and after the move, then undo without rewriting the route map.

### A29 · Open nested reusable definitions from usage

**Proposed improvement:** On Features, the editor should traverse from a preview instance to the owning compound and then to its nested gallery controls, while keeping an explicit scope indicator. Returning restores the instance and its original selected slot rather than dropping the user at a page root.. Entering shared authoring from a deep slot should be reversible and obvious. Treat navigation between document, instance, and definition as different scopes with stable breadcrumbs and selection context.

**Acceptance check:** Enter a nested shared definition from Features, update its close label, and return to the same instance. Verify a detached copy is not affected and that a compound missing its definition opens a repair view rather than an empty opaque widget.. Repeat with a slot opened from two routes and verify returning follows the original instance each time, including after a save.

### A30 · Part replacement with preserved exterior references

**Proposed improvement:** In the Terms and Privacy contact compositions, allow swapping an existing compatible visual part for another registered part without losing stable references to its placement. Explicitly migrate compatible authored child slots and hold incompatible children for review instead of destroying them.. Changing a visual primitive should not force the owner to rebuild all nearby references. Preserve the placement identity when a replacement satisfies the same registered semantic contract.

**Acceptance check:** Replace an icon-only email action with a labeled contact action; the page jump target, address selection behavior, and compatible help text remain. A replacement that cannot host the help text shows recoverable content before save.. Reload and verify focus and jump targets still work; a rejected replacement keeps the original action operable.

### A31 · Family-wide slot usage preview

**Proposed improvement:** Before changing a compound slot contract, enumerate usages by actual definition revision and authored dependency path rather than by matching names. Include indirect usage through the Home hero and Features preview, and distinguish hidden branches from detached copies.. Usage lists must reflect real dependency paths even when content is not currently visible. Group the results by linked revision and state, not by a search over human-readable component names.

**Acceptance check:** Change a slot used directly on Home and indirectly on Features. Its impact list includes the hidden branch with a reason, excludes the detached copy, and does not claim an unrelated same-named slot is affected.. Change a shared default safely and verify the report agrees with a second preview showing which routes and branches actually differ.

### A32 · Unwrap while retaining authored children

**Proposed improvement:** Allow a purely presentational grouping in the About workflow to be removed without deleting its nested authored content. Lift children into the former parent in order, and preflight each child contract plus any local links before applying the command.. Owners may want to remove an unnecessary wrapper without removing its contents. Provide a single graph command that lifts children after validating references and target semantics.

**Acceptance check:** Unwrap a workflow group and verify child identity, sibling order, and internal links survive reload. If a direct child is incompatible with the target parent, retain the original group and show a repair choice.. Verify undo restores the wrapper without replacing child identities or causing a second duplicate anchor.

### A33 · Route-scoped migrations for action presentation

**Proposed improvement:** For Manager server settings and admin onboarding, import the current form wrappers, approval help, trigger, confirmation, and outcome children as independently addressable presentation nodes attached to one registered operation. Imported visual children must not provision new permissions or duplicate the operation.. Presentation order should not dictate server rules. Specify the operative field contract as an independently registered reference and allow its views to be authored and reused without adding side effects.

**Acceptance check:** Move confirmation and failure presentation between editor regions; test in a fixture that the operation still requires its original permission and issues only one dispatch per valid invocation.. Check both keyboard and direct activation paths in preview; preview sends nothing and the real guarded operation still checks permissions.

## B. Appearance, styling, media and layout physics

### B01 · Paint-stack editor

**Proposed improvement:** Use a layer inspector on Hero and callout wrappers: select solid, asset or gradient, reorder, adjust clip and origin, and reset an individual layer. The same asset can have different positions in compact and wide variants. Preview the effective layer order and warn when a linked layer disappears behind an opaque fill.

**Acceptance check:** Switching the middle layer from gradient to image preserves the other layers and survives reload

### B02 · Gradient stop interpolation

**Proposed improvement:** Give gradients focused stop rows with color, alpha, percentage position, and keyboard nudging. Preserve the sequence of equal-position stops for hard edges. Expose interpolation choice only with a declared rendered fallback, and make preview report whether it is displaying the requested or fallback space.

**Acceptance check:** Two overlapping stops preserve their authored order in export and render differently from the same colors interpolated in another space

### B03 · Color gamut preview

**Proposed improvement:** Keep authored color coordinates separate from target-display conversion. For shared tokens and local overrides, show the selected space, clipped preview, supported CSS fallback and conversion on demand. A preview rendered on a constrained display can communicate a difference without claiming the owner edited the source.

**Acceptance check:** The same out-of-gamut swatch shows the fallback on a constrained preview without rewriting the saved value

### B04 · Foreground and surface pairing

**Proposed improvement:** Let a card bind named surface and foreground roles, preview pairings after state and container rules resolve, and inspect what descendants inherit. Assess contrast over possible image crops or flag uncertainty with sample regions and offer a usable scrim or backing surface rather than claiming the average color is sufficient.

**Acceptance check:** Changing the surface shows affected text states and flags an uncertain image region rather than passing it by averaging

### B05 · Forced colors semantics

**Proposed improvement:** Provide forced-colors variants for essential focus outline, badge borders and the minimum visual distinction between release states. Keep meaningful text and icons as separate affordances; allow decorative styling to fall away. Apply system tokens at the actual control when inherited authored color becomes unreadable.

**Acceptance check:** In forced colors focus stays identifiable and available versus sold-out remains distinguishable without fill

### B06 · Shape independent of border

**Proposed improvement:** Give a photo or panel separately editable edge strokes, corner geometry and clipping. Offer linked controls and logical start/end labels. A rounded image without a border must not dim itself, draw a frame background or accidentally remove a surrounding link's focus affordance.

**Acceptance check:** An image has rounded corners with zero stroke and an asymmetric frame mirrors under RTL without changing radius

### B07 · Layered elevation

**Proposed improvement:** Edit multiple named inset and outer shadows as independent ordered layers. Distinguish panel elevation, image silhouette and keyboard focus from shadow values. Include a diagnostic for clipped shadows, and show which stacking context actually determines an elevated card's relationship to a nearby action.

**Acceptance check:** Clearing the third shadow leaves all others and the keyboard focus indicator intact

### B08 · Fluid type envelope

**Proposed improvement:** Expose fluid text as an editable clamp with minimum, preferred scaling and maximum plus its reference range. Choose viewport or the supported container basis and show sampled effective sizes. Font metrics, long copy and browser text zoom remain part of the preview, not outcomes inferred from the chosen unit.

**Acceptance check:** A card title scales across the selected width range and respects text zoom without overflowing

### B09 · Variable font designer

**Proposed improvement:** Register licensed family faces per font set and query advertised weight, width or optical-size ranges. Show which axes the selected face actually supports and where values are inherited. Preserve the authored axes when changing to a static face, but flag their inactivity and show the real fallback family.

**Acceptance check:** Setting width and optical size affects only compatible typefaces and an unavailable font does not lose readable text

### B10 · Text layout versus semantics

**Proposed improvement:** Put heading semantics and typographic size in separate controls. Offer explicit wrap, measure, hyphenation and ellipsis policies for copy and cards; reveal truncation in preview and provide a discoverable full-text path if clipped. Avoid tying heading rank to preset names such as display or compact.

**Acceptance check:** An H2 remains an H2 after styling it smaller and a long localized title stays attainable without a mouse

### B11 · Logical spacing and edge inspector

**Proposed improvement:** Edit block-start, inline-end and other edges individually or with linked controls. For percentage values, name the containing reference and expose logical versus intentionally physical behavior. Preview the resolved sides in both writing directions; export retains authored logical values rather than inferred screen coordinates.

**Acceptance check:** Editing inline-start spacing mirrors in RTL while the fixed block-start inset remains unchanged

### B12 · Intrinsic and content-fit geometry

**Proposed improvement:** Offer intrinsic sizing and flex shrink on eligible text, badges and media containers, with min/max constraints and a visible reason when content exceeds a limit. Distinguish min-content, wrapping and clipping. Show which child refuses to shrink before a narrow fixture turns into page-level overflow.

**Acceptance check:** A narrow badge wraps only when its container constraint is crossed and never forces the sibling card wider

### B13 · Named container assignment

**Proposed improvement:** Let a section establish an eligible named ancestor query scope, select the effective ancestor from the current rendered tree and expose missing or ambiguous matches. Validate that a container cannot directly condition its own root styling. Reparent preview reports a changed match before a mobile override silently begins using the wrong width.

**Acceptance check:** Moving an instance between nested same-name containers reports the actual new context and previews fallback if none matches

### B14 · Conditional style winner

**Proposed improvement:** Expose matched rules, the winner in authoring order and the browser-computed declaration for a property. For a card with viewport, named-container and interaction conditions, show conflicts without estimating specificity from the inspector labels. Reset the selected rule and preserve placed token, classes and conditions that did not participate.

**Acceptance check:** A focused narrow card with two matching rules exposes the exact winning declaration and reset leaves unrelated rules untouched

### B15 · Adaptive grid tracks

**Proposed improvement:** Enable independent tracks, gap, spans, auto-fit minimum column width and single-column fallback for collection layouts. Resolve using the placement's real container instead of the screen alone. Preview the boundary at which a new track fits and identify a child minimum that blocks the desired layout.

**Acceptance check:** The same collection forms two cards in a wide region and one in a narrow column at the same screen width

### B16 · Sticky and overlay geometry

**Proposed improvement:** For sticky content and overlays, surface the current scroll ancestor, containing block, clipping boundary and stacking owner as distinct information. Allow an editable offset and qualified layer choice without pretending z-index bypasses clipping. Preview an actual short scroller and a focusable trigger rather than sliced screenshots.

**Acceptance check:** A sticky toolbar stays in a selected scroller while a popover escapes clipping without covering its focused trigger

### B17 · Portal style bridge

**Proposed improvement:** Define explicit portal style scope for shadcn menus, dialogues and gallery lightboxes: semantic variables, density, locale direction and variant reference passed to the portal root. Keep positioning based on the intended trigger and preserve focus return. Do not assume DOM ancestry carries the authored styles through a portal.

**Acceptance check:** Dark RTL and light LTR cards open correctly themed menus in the same document without leaking styles across instances

### B18 · Component shadcn slots

**Proposed improvement:** Register style slots for one shadcn control at a time, starting with select trigger, indicator, list and option state. Bind slot choices to stable parts rather than CSS-library internals. Preserve accessible names, focus movement, active selection and error semantics when formatting individual pieces differently.

**Acceptance check:** An owner restyles a select trigger, icon, options and status separately and keyboard selection still works

### B19 · Token context switching

**Proposed improvement:** Offer previews for light, dark and named authored token sets; show which variables came from the chosen context and retain ordinary local overrides. Render the site theme in the content scope without recoloring editor and recovery controls. Keep group changes impact-reviewable rather than sharing one mutable root palette.

**Acceptance check:** Editing a page token changes the site canvas and rendered document while recovery controls retain their independent palette

### B20 · Art-directed images

**Proposed improvement:** Allow source artwork, crop and focal point per named display condition, with an explicit standard image and aspect reserved before decoding. Surface which source is selected and its dimensions. A crop change must not unexpectedly alter an already-linked thumbnail or the social share image chosen separately.

**Acceptance check:** A tall mobile image uses its intended focal point before load while the landscape image remains stable on desktop

### B21 · Decorative media contract

**Proposed improvement:** Separate asset descriptions for the media library from placement-specific alt text and decorative intent. Prompt for the accessible naming impact when a linked or actionable image becomes decorative. Preview includes both accessible-tree result and actual visible image so a muted presentation cannot silently lose its name.

**Acceptance check:** One shared asset remains announced in its editorial use and omitted from the accessibility tree in its decorative use

### B22 · Poster and motion alternatives

**Proposed improvement:** Give video or animated media a configurable poster and static visual fallback. Expose playback and decoration decisions separately, and preview autoplay-blocked, media-failed and reduced-motion states. Essential description and controls remain reachable, including when the real file never loads or playback is declined.

**Acceptance check:** A visitor with reduced motion sees the selected still and can reach essential content with autoplay disabled

### B23 · Effect phase and interruption

**Proposed improvement:** Provide typed transitions for actual component states with duration, easing, interruption and whether a reduced-motion alternative executes. Allow an inspector to isolate visual timing from data state. Warn when a chosen effect performs continuous layout or paint on repeated cards; ensure deactivation cancels running callbacks.

**Acceptance check:** Repeated hover then focus then exit leaves no stuck animation and no geometry jump when reduced motion applies

### B24 · Blend and filter isolation

**Proposed improvement:** Expose overlay opacity, blend mode, filter ordering and isolation on a defined paint scope. Show the effect against a real backdrop and warn when ancestor overflow or backdrop availability changes it. Critical labels may use an independent unfiltered layer to preserve contrast and restoration predictability.

**Acceptance check:** A multiply overlay changes its card image without tinting adjacent cards or obscuring the required badge contrast

### B25 · Print-specific appearance

**Proposed improvement:** Offer a print context for heading, spacing, print visibility and break behavior, without creating a second route. Let the owner specify how interactive contents appear on paper and provide a meaningful fallback. Private member content does not become printable by adjusting a visibility rule.

**Acceptance check:** An archive prints uncut card content with readable labels while the normal interactive page remains unchanged

### B26 · Icon plate and optical alignment

**Proposed improvement:** Create controls for icon box size, optical baseline offset and icon-label gap without resizing the accessible target. Use real mixed-viewBox icons in Home CTA comparison; preview inactive and focus states and keep the semantic label separate from the decorative drawing.

**Acceptance check:** Compare two icons of different viewBox proportions and verify equal perceived alignment and identical accessible names

### B27 · Subgrid field alignment

**Proposed improvement:** Allow History grid items to opt into shared row tracks for title, facts and actions when eligible; provide isolated track behavior for detached placements and unsupported browsers. Indicate which parent track group participates rather than assigning fixed heights that clip long localized headings.

**Acceptance check:** In a three-card fixture with variable title lengths the three action rows align and the detached sidebar card does not inherit grid track sizing

### B28 · Type baseline and script fallback

**Proposed improvement:** Let a typography set choose script-specific fallback stacks and adjusted family metrics at named content scopes. Preview late font arrival and wrapping without changing semantic headings. Avoid using fixed line boxes to force baseline consistency when the chosen language needs more room for glyphs.

**Acceptance check:** Render the same timeline with English and Arabic copy and verify no clipped glyphs or heading anchor jump after the primary font loads

### B29 · Surface gutters and safe-area ownership

**Proposed improvement:** Expose individually applied safe-area padding at shell, drawer and sticky-action boundaries rather than adding it globally twice. Preserve ordinary spacing tokens and show the resulting inset by edge. Validate actual browser rotation with persistent chrome and a long document, not only emulated device dimensions.

**Acceptance check:** On iPhone Safari rotated and upright, confirm a pinned release action never intersects the home indicator and the desktop rule retains its original inset

### B30 · Full-bleed nested section

**Proposed improvement:** Make a section independently choose paint bleed tracks and constrained inner content tracks. The Home Hero can paint to the shell edges while text, media and CTA align to neighboring page gutters. Report overflow caused by the inner content separately from the deliberate background span.

**Acceptance check:** At 320 and 1440 CSS pixels the background reaches its designated shell edges while heading and button align with neighboring constrained sections and no horizontal overflow appears

### B31 · Mobile drawer size and scroll states

**Proposed improvement:** Give Navbar drawers independently styleable collapsed/expanded states, constrained block size and scroll-body/footer treatment. Keep primitive-managed focus trapping, return, keyboard navigation and background inertness. Preview with an oversized menu, zoom and a short viewport to distinguish usable internal scrolling from clipped links.

**Acceptance check:** With a short mobile viewport and a long menu, the last link remains reachable and closing returns focus to the trigger without body scroll position drift

### B32 · Stateful table reading density

**Proposed improvement:** For Admin Monitor, register density variants at the table scope and individual rules for wrapping, numeric alignment, column measures and sticky headers. Keep semantic table associations stable and offer an overflow strategy independent of status data. Test an active row after a density switch when sticky UI is already present.

**Acceptance check:** A compact English view and a roomy long-label fixture preserve row associations and keep the active row visible under its sticky header at 200 percent zoom

### B33 · Ordered mask and clip controls

**Proposed improvement:** Allow feature artwork to choose a bounded clip shape or graded mask independently from image alt, crop and parent focus. Expose a supported fallback when masking is off or unavailable. Ensure shadows or overlay accents are attached to the intended wrapper, not silently clipped by the image treatment.

**Acceptance check:** Applying a faded mask hides only the artwork edge, not its sibling heading or the trigger outline, and disabling masks restores a complete meaningful image

### B34 · Fallback-aware viewport units

**Proposed improvement:** Offer viewport unit controls including stable small viewport and dynamic variants, with declared fallback and clear reference dimensions. Use a responsive Hero and stage the browser toolbar transition. Compare actual geometry after orientation and soft-keyboard changes, not a single screenshot at a matching resolution.

**Acceptance check:** Compare toolbar shown and hidden on iOS Safari; the header remains visible, scrolling does not jump and the unsupported-unit fixture resolves the declared fallback

### B35 · Breakout placement with independent content width

**Proposed improvement:** Give an individual History callout editable track spans and a separate inner copy measure; default logical reading order remains document order. Preview reflow with surrounding cards and avoid using CSS visual reordering when it makes navigation or headings incoherent. Warn if the selected parent cannot honor spanning.

**Acceptance check:** Expand the callout across two columns at desktop, constrain its copy line length, then stack at mobile and verify surrounding tab and reading order is unchanged

## C. Workspace, writing and everyday authoring

### C01 · Mode-safe shortcuts

**Proposed improvement:** Route clipboard and undo to the focused text editor until text commits. Show the current shortcut target in the command bar when focus is ambiguous, and keep clipboard handling inside a focused control until commit. Escape follows the field’s existing cancellation behavior.

**Acceptance check:** Paste into a label inserts text and document undo later restores that label before undoing a move. Repeat after moving focus to the outline; the graph now receives a component paste, but an open field never receives it.

### C02 · IME-safe inspector

**Proposed improvement:** Suspend rerender-driven cursor restoration and text commit until composition ends. Defer server reconciliation of the current field until compositionend; preserve pending input and announce conflicts without disabling native conversion controls.

**Acceptance check:** Japanese conversion survives autosave and commits one value without duplicate characters. A competing save does not silently overwrite composed text, and Escape does not create a duplicate commit.

### C03 · Keyboard command finder

**Proposed improvement:** Add searchable commands filtered by current selection with shortcut and disabled reason. Show contextual commands in a labeled combobox and group structural operations separately from field actions; unavailable options should explain the current prerequisite.

**Acceptance check:** A keyboard user finds and executes Move to without reading documentation. Verify Escape restores the original focus without applying an operation; search never exposes commands outside author permissions.

### C04 · Touch move picker

**Proposed improvement:** Add tap-only destination and before inside after placement choices. Name the destination slot and preview the intended relative placement before applying. Keep normal page scroll and pinch zoom available throughout the picker.

**Acceptance check:** On iPhone move a heading between columns without a drag and focus its new location. Cancel after choosing a destination; the original graph and selected node stay unchanged.

### C05 · Nested drag edge scroll

**Proposed improvement:** Scroll the active nested scroller near valid drop targets with cancellable ramp. Select the nearest eligible scroll container under the drag and stop it when a different container takes over; export no editor overlays or scroll behavior to visitors.

**Acceptance check:** Drag across a tall drawer then cancel and both scrolling and indicator stop. Trigger pointer loss over an iframe and verify no move or undo entry appears.

### C06 · Click-through selection ladder

**Proposed improvement:** Cycle overlapped canvas nodes from an ordered popup and show each on hover or focus. Order candidates by rendered hit result and label the logical parent, including when two nodes have identical names. Highlight candidates with an editor-only outline.

**Acceptance check:** Select a covered image inside an overlapping badge without moving either. Escape preserves the prior selection; the canvas does not interpret an overlay click as a live CTA.

### C07 · Lock-aware selection

**Proposed improvement:** Make intentional locks visible and allow a one-item authorized unlock from outline. Expose lock reason and ownership in Structure; keep the distinction between author lock and a genuine content or permission boundary. Preserve previously permitted selection and copy operations.

**Acceptance check:** Locked header ignores canvas dragging and owner unlock changes only the chosen node. Unlocking a group shortcut must not change the locked state of an independent sibling.

### C08 · Reveal in outline

**Proposed improvement:** Jump and expand the structure around a selected canvas item without changing page appearance. Scroll editor-only structure and canvas regions separately, show the selection breadcrumb, and keep anchor navigation from publishing visibility or changing visitor tab order.

**Acceptance check:** Select offscreen nested CTA by search and reveal its enclosing column and selected row. Reveal a responsive-hidden child without switching its authored visibility to visible.

### C09 · Selection restoration

**Proposed improvement:** After delete or cancel focus the nearest meaningful surviving sibling or ancestor. Compute fallback focus from the committed graph, not stale DOM positions. For nested groups use a surviving insertion target or ancestor when no sibling remains.

**Acceptance check:** Screen reader focus remains in structure after deleting last child and undo restores selection. With a rejected delete, retain the original focus and do not announce a successful deletion.

### C10 · Quick scope breadcrumb

**Proposed improvement:** Label occurrence, shared definition and repeat exemplar with direct inspect actions. Show route and reusable definition names plus active read-only sample record. Require intentional confirmation before changing from local instance to shared definition editing.

**Acceptance check:** Editing a card example clearly states when all repeated cards will change. Inspect the fourth sample then edit a shared title; no separate authored tree or write to the record appears.

### C11 · Add palette aliases

**Proposed improvement:** Index components by intent synonyms and show valid destinations before insertion. Index declared synonyms and recent inserts, show examples and dependency prerequisites, and offer nearest eligible slot for failed placement without auto-moving selection.

**Acceptance check:** Searching no gallery finds the fallback panel and explains why a sibling slot is invalid. A keyboard user can inspect a disabled recipe’s reason and leave the picker without inserting anything.

### C12 · Mixed-value multi-edit

**Proposed improvement:** Show Mixed until an explicit value is entered and preview count and skipped items. Show incompatible and locked instances separately before editing. Validate the exact target set at commit and require deliberate opt-in for compatible-only updates.

**Acceptance check:** Updating alt text on selected images changes only eligible selected nodes. A new selection after opening confirmation does not silently absorb new targets.

### C13 · Atomic sibling grouping

**Proposed improvement:** Group selected contiguous siblings into an existing container and support inverse operation. Show ordered members and nesting consequences before applying. Preserve internal anchors and report external references that cannot stay meaningful in the target slot.

**Acceptance check:** One undo restores order and exact prior hierarchy. Reject a group crossing incompatible containers without partially moving eligible members.

### C14 · Selection bookmarks

**Proposed improvement:** Save personal named jump targets for working around long drafts. Store bookmark name, route and stable selected node per author, offer a recoverable missing-target state, and never attach access grants to bookmarks.

**Acceptance check:** Select a bookmark after reload and resolve its stable target without publishing bookmark metadata. A removed target prompts repair or removal; it does not open an unrelated node with an identical label.

### C15 · Dual-pane comparison

**Proposed improvement:** Pin one read-only canvas side beside current editing surface with labeled modes. Label pane ownership, audience, state, and viewport independently; read-only pane cannot dispatch actions or alter the active selection even when it shares the same template.

**Acceptance check:** Changing comparison width never changes active authoring width or selected node. Opening an overlay in comparison cannot steal the design canvas’s active selection or publish state.

### C16 · Canvas fit and reset

**Proposed improvement:** Provide fit selected fit page and reset zoom independently of browser zoom. Use scroll and scale only in the viewing surface rather than applying transforms to the authored document. Keep controls keyboard reachable when panels collapse.

**Acceptance check:** Fit a late-page selection without altering authored dimensions or intercepting OS zoom. Reset returns the visual camera to default and leaves browser zoom and the document unchanged.

### C17 · Compound text paste

**Proposed improvement:** Offer preserve supported formatting or plain text for pasted rich content. Offer a preview for pasted tables, lists and links; handle clipboard formatting according to supported semantics and keep unsupported content out of activated markup.

**Acceptance check:** Paste article with list and links and review stripped formatting before commit. Pasting unsupported interactive markup does not create a live control or unexpected text loss.

### C18 · Heading outline assistant

**Proposed improvement:** Give document outline and semantic level edits independently from visual text size. Show the effective heading level and location in the outline, with a minimal warning instead of automatic replacements. Remain consistent with native reading order.

**Acceptance check:** Correct a skipped level without changing computed typography. Changing visual type scale alone does not change the reported semantic heading level.

### C19 · Link text and destination editor

**Proposed improvement:** Show label and URL together with keyboard focus return and existing navigation behavior. Use keyboard-accessible fields with field-linked errors for invalid destinations, clear safe-link behavior, and an explicit copy existing URL command.

**Acceptance check:** Edit misleading link text without changing its destination and Escape preserves original. Invalid input cannot save or change the current destination, and Enter on a field does not navigate.

### C20 · Reusable content snippets

**Proposed improvement:** Store and insert independent editable copies of recurring notes or callouts. Preview snippet insertion and label the result as a copy; retain meaningful headings and prompt for missing assets rather than silently substituting inaccessible blanks.

**Acceptance check:** Update one inserted notice without changing the source snippet or sibling inserts. Renaming the source snippet never updates existing copies or changes where shared components point.

### C21 · Find replace review

**Proposed improvement:** Search visible author text and preview exact selected replacements with a single undo. List matching occurrences with local/shared scope, old/new sample values, and safeguards for regions that cannot be edited. Use a frozen target set and predictable selection restoration.

**Acceptance check:** Bulk replacement skips hidden or excluded matches and cancellation leaves all text unchanged. A new matching string added in another tab is not replaced without recomputing and reviewing.

### C22 · Asset placement crop helper

**Proposed improvement:** Preview focal crop and alt text directly at selected image occurrence. Expose focal point and alt/decorative intent as properties of the selected placement. Compare view sizes without altering file data or other authored copy.

**Acceptance check:** Recrop sidebar reuse without changing another placement of the same photo. Marking an image decorative affects only that placement and does not reset its crop or variant.

### C23 · Clipboard remap preview

**Proposed improvement:** Show what content references a copied component carries and where new local links will point. List dependent shared definitions, local IDs, missing targets, incompatible bindings, and proposed resolutions before committing. Preserve reusable links explicitly, not by matching visible labels.

**Acceptance check:** Paste a linked heading and anchor as a pair and see the copied link point to copied heading. Missing anchor or context leaves a visible unresolved state or cancels without partial paste.

### C24 · User-visible undo labels

**Proposed improvement:** Show next undo and redo action names and retain separate text-commit and move history. Expose labels and scopes in a reachable menu and briefly announce undo results with selection restored; distinguish undo from snapshot restore.

**Acceptance check:** User can predict which property changes before pressing Undo and redo reproduces it. A rejected or canceled command creates neither an undo action nor an autosave event.

### C25 · Workspace personalization

**Proposed improvement:** Persist panel visibility width and pinned commands per author without changing site content. Remember panels and pin settings per author, offer reset to sane defaults, and prevent workspace preferences from masquerading as visual layout properties.

**Acceptance check:** Two authors use different pane layouts and neither change appears in site or draft diff. Changing a dock from tablet overlay to desktop pane must not alter saved breakpoints.

### C26 · Hidden setup-state walkthrough

**Proposed improvement:** Let the owner open a guided checklist for editing incomplete setup, completion, and permission denial, with a breadcrumb to each state and a pinned admin fixture identity. Let experienced owners dismiss guidance permanently for that workflow. Validate supported state navigation from keyboard and touch as well as a state chip.

**Acceptance check:** Editing denied copy updates only the denied state; changing persona returns to the same node when allowed, and never renders real server details in a fixture. undefined

### C27 · State-note handoff

**Proposed improvement:** Add private editor notes attached to specific node and preview state, with resolve and orphan-recovery views when the node is moved or deleted. Use this for statements such as “show the channel chooser only when setup is incomplete.”. Display stale references and separate recoverable detached notes from ordinary open notes.

**Acceptance check:** A second editor can find the note and open its exact state; deleting the node flags an orphan without publishing the note or restoring the deleted element. undefined

### C28 · Guidance conflict check

**Proposed improvement:** When help text and a nearby guarded button name diverge, offer an editor checker for explicit relationships rather than rewriting text automatically. Let authors explain intentionally different labels and keep a persistent issue instead of a fleeting toast. Scope the checker’s issue to the linked node and the relevant role state.

**Acceptance check:** Rename a guarded button and find the linked outdated help; dismiss for one reviewed occurrence only, and no checker action changes the action binding. undefined

### C29 · Mobile review to precise edit

**Proposed improvement:** From a touch preview, long-press then choose inspect-this-element from an explicit menu to return to Design with its node, preview width and state retained. Keep browser-native link actions intact in detached real preview. If the original node is absent in the active authoring audience, show the reason and a safe fallback.

**Acceptance check:** A maintainer notices clipped onboarding copy on iPhone and lands on the corresponding authored help node; unsupported selection lands safely at the closest ancestor rather than picking an unrelated row. undefined

### C30 · Quick compare for content revisions

**Proposed improvement:** Show before and after only for the selected heading, callout or rich-text range with paragraph-level differences and one-field restore that stays in current draft. Avoid treating the whole page as the restoration unit. Cancel restores the current paragraph exactly; avoid wholesale revision restoration.

**Acceptance check:** Restore one paragraph after a teammate edits the adjacent heading; heading and active published revision remain unchanged, and a stale paragraph edit asks for comparison. undefined

### C31 · Scheduled-copy rehearsal without automation

**Proposed improvement:** Allow authors to rehearse date-sensitive wording with a fixed simulated calendar, timezone, locale and displayed date source. Keep it clearly a preview tool and do not schedule or mutate actual site behavior. Show a conspicuous simulated timezone and an explicit reset that never touches author settings.

**Acceptance check:** English and alternate-locale date copy remains clear near midnight; closing preview restores the actual date, and the simulated clock never persists into authored content. undefined

### C32 · Safe task-specific workspace

**Proposed improvement:** Let the owner save an onboarding review workspace with Properties, Status States and Accessibility open, while another prefers a wide canvas. On opening a recipe, show mutually exclusive authoring scopes before changing active selection. Personal configurations do not grant permission to inspect any extra fields.

**Acceptance check:** Switch from onboarding to a shared navbar with an open inspector; the same settings do not blindly expose a previous scope, and preference changes remain private. undefined

### C33 · Screen-reader order repair

**Proposed improvement:** Provide an editor-only ordered traversal of headings, links, form labels and messages, with locations and explicit repair destinations. Use the same graph move commands and respect the native semantic grouping of labels and controls. Use focus-visible highlights and report when CSS visual placement diverges from the logical reading order.

**Acceptance check:** Find a help message before its label, move it when valid, and rerun keyboard and VoiceOver traversal; an invalid split offers a group move rather than dropping relationships. undefined

### C34 · Plain-language data copy review

**Proposed improvement:** Show owner editable text beside several approved fixture substitutions including singular, plural, missing value, and long names. Allow a semantic fallback phrase or omit optional clause rather than embedding brittle punctuation in the data field. Changing fixture values must not mutate the source or publish the simulated value.

**Acceptance check:** Zero and 1 remain distinct from unknown and produce readable messages; text derived from a role-ineligible field is not supplied as an example or leaked into the private author note. undefined

## D. Collections, bindings and service data

### D01 · Typed collection designer

**Proposed improvement:** Define required, unique and enumerated fields without code. Use the collection settings to choose types and validate against both draft input and committed records. A schema change lists affected bindings before it applies, and rejected values stay in the form with a field-level explanation rather than being trimmed or defaulted.

**Acceptance check:** A collection rejects duplicate slugs and values outside its permitted status list.

### D02 · Inline array promotion

**Proposed improvement:** Convert an ordered component array into a reusable collection and rebind its selected references. Create the shared collection as a draft operation first. Keep stable row IDs and references, preview the selected components that will switch, and leave the public inline copy intact until activation. If another tab changed an affected component, stop before creating a partial rebind.

**Acceptance check:** Two components read the same entries and the original order is unchanged.

### D03 · Saved editorial worklists

**Proposed improvement:** Save reusable named CMS grid filters, sort order and visible columns. Keep these views scoped to their owner or explicitly shared with editors. Hide unapproved fields from column and predicate pickers, restore independent widths and ordering, and report when a saved predicate is unavailable after a type change rather than broadening the worklist.

**Acceptance check:** Opening Missing galleries restores its filter and columns without changing the public view.

### D04 · Reference navigator

**Proposed improvement:** Show incoming page, query and record references before editing an entry. Separate references in active pages from references in drafts, shared definitions, and protected actions. Show provenance and visibility using only what the current editor can inspect, and retain a missing-reference marker when the target is removed so a replacement can be chosen deliberately.

**Acceptance check:** The record inspector lists two cards and an owner note using it and opens each source.

### D05 · Curated release annotations

**Proposed improvement:** Attach owner notes and supplemental media to Watcher records by canonical release ID. Provide an annotation collection with editorial labels, attribution, and titles separate from verified signals. If a tracked record disappears, keep the notes available for repair and do not autoattach them to a same-name listing or infer a change in availability.

**Acceptance check:** A note appears alongside verified stock without modifying the Watcher record.

### D06 · Pinned and computed results

**Proposed improvement:** Blend manually ordered picks with automatic matches, excluding pinned IDs from continuation. Persist manual pins by canonical record ID and apply the same audience projection before pins or computed results appear. A changed pin set or result sort invalidates continuation rather than skipping data, and inaccessible pins do not create public placeholders or gaps.

**Acceptance check:** A pinned release appears once while additional matches continue in stable order.

### D07 · Relationship cardinality inspector

**Proposed improvement:** Tell authors whether a relation returns one or many and offer compatible binding targets. Show relation target schema, optionality, multiplicity, and audience in the field picker. Require a deliberate selector such as first authorized photo instead of silently coercing many items to one. If the referenced schema changes, preserve the authored binding for repair.

**Acceptance check:** A multi-gallery field is rejected in a scalar URL slot and accepted by a repeat.

### D08 · Named lexical row contexts

**Proposed improvement:** Make outer release and inner gallery image fields separately selectable in nested repeats. Offer a breadcrumb for each repeat scope and a sample switcher for the parent and child row without cloning templates. When moving a child to a different collection, resolve equivalent fields only with explicit confirmation and never silently pull a first row.

**Acceptance check:** A photo renderer displays its own caption and the correct parent release title.

### D09 · Group summary aliases

**Proposed improvement:** Make counts and group labels addressable separately from record fields. Define group aliases outside the item subtree, with named aggregation and ordering rules. Limit count and derived titles to the current authorized query, differentiate zero from not computed, and keep group identity stable when results move between date buckets.

**Acceptance check:** A year group reports its count without scoping sibling groups into the same total.

### D10 · Typed calculated field builder

**Proposed improvement:** Compose allowlisted numeric, date and text operations with declared output types. Build calculations from typed operations with named inputs and a preview table of sample outputs. Refuse mismatched units and impossible conversions, support what an editor can observe, and exclude raw scripts and protected operands from public calculations.

**Acceptance check:** The gap between detection and sellout formats as a duration and remains unknown when incomplete.

### D11 · Condition explanation inspector

**Proposed improvement:** Show which ordered rule was selected and how each typed operand was evaluated. Display an ordered decision trace for a selected authorized sample with actual operands, matching rule, and fallback. Changes to conditions are presentation-only and cannot run a dispatch; restricted fields are not evaluated or disclosed to guests, including via branch selection.

**Acceptance check:** False and unset stock notes select different branches with distinct explanations.

### D12 · Typed formatter variants

**Proposed improvement:** Apply locale, currency, timezone and unit formatting without altering the stored field. Use registered formatters with configurable locale, timezone, precision, unit, and currency display. Conversion is a separate explicitly sourced operation, not a display formatter. Preserve timestamp and money values in exports and ensure invalid formats revert only when chosen.

**Acceptance check:** One stored detection timestamp appears correctly in two timezones and sorts by raw time.

### D13 · Typed empty value editor

**Proposed improvement:** Provide distinct controls for inherit, explicit blank, zero and false. Represent value state explicitly in the inspector and model, showing editable ancestor values and current resolution. Validate each type without defaulting falsy values, and let undo restore an explicit blank rather than interpreting it as deletion of the override.

**Acceptance check:** A deliberately blank fallback remains blank while an inherited value updates from its source.

### D14 · Owner-approved import mapping

**Proposed improvement:** Preview a CSV column-to-field map, identity key and duplicate policy on sample rows. Keep import preview based on a named dataset revision and match rows using a chosen unique field. Apply one idempotent batch only if its base still matches; provide a per-row receipt and block undo from overwriting manual edits made after the import.

**Acceptance check:** A duplicate reference and malformed date identify exact rows before any records are changed.

### D15 · Collection merge assistant

**Proposed improvement:** Let owners review duplicate authored entries, move references and choose winning values. Preview inferred duplicates but let the editor choose the surviving record and merge each field. Show dependencies to remap, preserve reference history for repair, and stop if a record participates in an uneditable or concurrent reference rather than quietly losing it.

**Acceptance check:** Merging repeated FAQs switches both inbound links and keeps the confirmed answer text.

### D16 · Authenticated query capability map

**Proposed improvement:** Limit readable fields and derived filters, sorts or totals to permitted viewer scopes. Define authorization for value projection and query derivation at the provider. Lock custom aggregate labels and counts to approved predicates, and invalidate cached results after an entitlement change so a stale response cannot reveal ranking, totals, media, or field existence.

**Acceptance check:** A public user cannot request or infer price ordering while an authorized member can.

### D17 · Per-server binding context

**Proposed improvement:** Bind registered controls and read models only to the currently authorized server ID. Make server context an explicit required typed argument from the route or selection, not a remembered global value. Cancel and re-resolve in-flight requests on context changes, and show an unbound or denied state without exposing data from another server to the viewer.

**Acceptance check:** Switching the selected server changes its preview data and clears an unauthorized prior target.

### D18 · Fixture audience switcher

**Proposed improvement:** Preview the same query with labeled anonymous, member and manager sample projections. Specify synthetic records and action stubs independently of the owner session. The switcher changes the projection and conditions through the same renderer, not hidden CSS. A simulated click records the requested action in preview without invoking a real destination.

**Acceptance check:** Switching to anonymous removes privileged fields from both UI and serialized preview data.

### D19 · Reusable filter definitions

**Proposed improvement:** Let several query views reference named owner-defined predicates with parameters. Treat saved predicates as typed definitions with reviewed parameter defaults, query scope, and usage lists. Each caller sets its own parameters; incompatible changes preserve affected definitions for repair, and a field restricted for that audience cannot participate invisibly.

**Acceptance check:** An available-in-region rule feeds two views, and each can pass a different region safely.

### D20 · URL-backed filter views

**Proposed improvement:** Map chosen filter and pagination parameters to canonical shareable URL state. Register explicit URL parameters and documented defaults rather than exposing arbitrary query objects in links. Validate stale, unsupported, or malformed parameters, preserve allowed deep links for authorized views, and start continuation over after a change that alters the result set.

**Acceptance check:** Browser Back restores selected criteria and copying the URL opens the same result set.

### D21 · Dynamic collection detail routes

**Proposed improvement:** Bind a controlled path pattern to a typed record reference and deterministic slug mapping. Define a route template against one approved schema, with separate draft/live visibility and a stable record identity. Detect collisions before saving, retain reviewed redirects on renames, and keep private or draft records out of route indexes and share metadata.

**Acceptance check:** Renaming the slug preserves record identity and duplicate or reserved paths are rejected.

### D22 · Authorized action parameter editor

**Proposed improvement:** Show which registered action parameter must come from route, row or safe literal scope. Distinguish a safe literal such as a descriptive display label from a protected server or recipient identifier. Expose where required context is missing, resolve subject and actor at the service boundary, and simulate preview responses without granting the underlying capability.

**Acceptance check:** A setup control with no authorized server cannot activate and reports the unbound parameter.

### D23 · Indexed query shape hints

**Proposed improvement:** Flag filter and sort combinations that need narrowing or an index instead of scanning all records. Estimate query cost using representative counts and available indexes, then show safe sort, narrower filter, or continuation alternatives. Retain the owner's attempted configuration until repaired; do not quietly replace it with a faster query that returns different records.

**Acceptance check:** A high-cost archive query displays supported narrowing options before fetching.

### D24 · Coalesced projection reads

**Proposed improvement:** Batch identical approved projections and related record reads across a page. Build a request-local signature from provider, field set, filters, pagination, and approved scope. Batch matching reads or relationships without returning superset fields to smaller scopes. Label whether alignment is direct, shared, or simulated in diagnostics so editors know why requests differ.

**Acceptance check:** Three components with identical scope share one source query while different audiences never share a payload.

### D25 · Cursor compatibility check

**Proposed improvement:** Bind continuation to effective query, sort, audience and curated-set identity. Make the token opaque and bind it to the effective query, ordering, scope, and pin membership. If any part has changed, offer a clear refresh from page one or an explicitly stable browse snapshot rather than stitching together incompatible result sets.

**Acceptance check:** Reordering pins or changing a filter resets an incompatible cursor without duplicate results.

### D26 · Localized records and inherited fields

**Proposed improvement:** Add per-locale record variants keyed to a single stable record, with field-level inheritance and explicit blank instead of copy-on-localize. Slug and canonical use the requested, published locale; structured dates, prices and statuses still originate from their approved source. Model locale variants independently of a Watcher projection and specify fallback per field or route. Dates and currency formatting are output settings only; promotion of translated terms is explicit. Content marked private for a locale cannot fall back to a broadly public record silently.

**Acceptance check:** French and English share release identity and facts; missing translated copy follows configured fallback while an intentionally blank subtitle stays blank.

### D27 · First-class event timelines

**Proposed improvement:** Offer a timeline provider that distinguishes verified operational events, owner-authored editorial milestones and estimates. Allow author grouping and annotations without promoting notes to verified events, and sort using persisted event time with an explicit unknown bucket. Allow owners to choose visible provenance, ordering, and grouping without editing recorded observation dates. Distinguish effective chronology from recorded time, and display uncertain or imported events with their declared trust level so a manual note cannot pose as verified stock history.

**Acceptance check:** A manually annotated sellout appears as commentary beside verified events; replacing the timeline template never edits or fabricates the actual sellout.

### D28 · Source adapter capability negotiation

**Proposed improvement:** Declare provider versions, supported fields, event freshness, scopes, and query operators independently from page documents. The inspector can safely migrate deprecated aliases or name exactly which destination field lacks a matching semantic. Adapters publish a readable compatibility manifest for bindings and an explicit mapping for known aliases. Add a dry run showing affected documents, rejected queries, and alternate fields. Record freshness against the source's own verification time, not the date the adapter was loaded.

**Acceptance check:** A provider upgrade renames detection time without changing bound components; a removed field appears as unresolved and does not silently map to last-checked time.

### D29 · Localized route matching and references

**Proposed improvement:** Bind locale-aware record links using stable IDs, locale and route-template identity instead of assembling URL strings in each card. Collision detection includes aliases and reserved routes; missing localized records obey a disclosed fallback policy. Let creators choose translated slug, canonical and fallback link behavior separately from the record ID. Redirect only within approved locale templates, and do not use absent translations to expose protected records or claim that unseen localized pages exist in public index metadata.

**Acceptance check:** Renaming the French slug does not break the English route or references; a private translated record never appears in the public route index.

### D30 · Read model parity across web and service previews

**Proposed improvement:** Supply a registered read-only projection for shared widget and announcement examples while exposing the underlying runtime owner and freshness. Editor layouts can change which approved fields are shown without pretending web display settings control service sending. Allow one data adapter to feed command specimens, the Features page and the editor while each owns its display configuration. Label synthetic and real sample status visibly. Side-by-side comparison should expose capability differences, not permit preview to call integrations or fake confirmed sends.

**Acceptance check:** Reordering fields in a server-manager preview updates its authored web display while the real Discord send configuration, destination and history remain unchanged.

### D31 · Asset rights inheritance at row level

**Proposed improvement:** Carry a media reference classification through nested collections and transformations, including poster/thumbnail variants and derived social images. Resolve the asset only after record and field entitlement checks, with a selected public substitute. Resolve rights independently of whether referenced pixels are cropped, converted or staged for metadata. Preserve access inheritance through CDN variants, prevent denied derivative retrieval, and offer authorized replacement, remove or explicit empty handling in the editor when rights change.

**Acceptance check:** Reusing a private gallery photo as a thumbnail or share image fails the public projection and falls back without revealing the original URL.

### D32 · Owner data validation across references

**Proposed improvement:** Allow no-code constraints across typed fields and related records, such as one active featured entry per locale and date windows that cannot end before they start. Show the conflicting authorized record and keep unresolved values repairable. Register constraints as non-executable schema rules with human-readable messages and indexes where practical. Check at the authoritative write boundary, not just in the editor. Show a conflicting record only to an authorized editor and offer a fresh comparison after concurrent changes.

**Acceptance check:** Two concurrent edits cannot create duplicate featured entries for French; invalid campaign dates preserve editor input but cannot enter the approved read model.

### D33 · Explicitly bounded time-series views

**Proposed improvement:** Add a source widget for authorized counts grouped by timeframe with declared timezone, event timestamp and units, selected aggregate and max bucket count; distinguish data not collected from verified zero. Keep timezone and bucket definitions stable during scrolling; label aggregated or partial windows so charts cannot manufacture trend changes. Budget expensive grouping with indexed fields or derived read models, and distinguish source missingness, privacy suppression and an actual counted zero appropriately.

**Acceptance check:** An archive chart drawn around a daylight-saving transition uses the selected timezone consistently and displays a gap rather than zero for an unobserved period.

### D34 · Contextual record picker links

**Proposed improvement:** Let editors select authorized record references with searchable titles and disambiguators but persist stable IDs rather than display names. Show unavailable targets in diagnostics without exposing why to unauthorized visitors. Show approved fields as disambiguators and recent selections without broadening which records a viewer can look up. An unresolved target retains its original ID for repair, and owners can substitute it deliberately without leaking the earlier record in visitor output or optimized asset requests.

**Acceptance check:** Two similarly named releases bind correctly; deletion flags the exact reference to an owner and never silently replaces it with the remaining release.

### D35 · Projection budget diagnostics

**Proposed improvement:** Give owners a preflight that counts expected record joins, photos and aggregates by audience and proposes pagination or sensible preaggregation without changing settings automatically. Separate estimates from observed CPU/read counts, and link each expensive demand to its component or expression. Show source scope and sample size for the estimate. Users can choose whether to preload, narrow, group or continue; never switch a curated selection silently to satisfy an optimizer.

**Acceptance check:** A nested timeline plus images flags its cold-load cost, then accepts the same structure after batching while preserving all authorized results.

## E. Drafts, publication, recovery and degradation

### E01 · Crash recovery inbox

**Proposed improvement:** Save bounded per-owner document recovery with source revision, route, and date; distinguish local unsent content from confirmed server saves. Keep account switching, explicit discard, and session expiry visible so a local copy is never mistaken for collaborative history.

**Acceptance check:** Browser crash while editing About reopens its recoverable copy beside the unchanged server draft, without publishing it or reopening it for another account. Verify a clean reload first, then crash before the first acknowledged save and inspect both timestamps.

### E02 · Same-path conflict resolver

**Proposed improvement:** Display base/local/server values and preserve both copies for competing edits; let the maintainer retain one edit or manually reconcile the intended value. Only auto-combine independent property changes after validating shared references and parent existence.

**Acceptance check:** Two editors change the same Home heading and the later save cannot erase the first without a documented choice. Verify independent text edits merge safely, then make one editor delete a parent while the other edits its child and confirm conflict.

### E03 · Undo across autosave

**Proposed improvement:** Record grouped edits independently of autosave checkpoints and apply an undo of already-saved content as a new private revision. Use one grouped transaction for each drag or bulk move and retain its affected node IDs.

**Acceptance check:** One undo reverses a saved cross-column move without restoring unrelated newer content or changing the public snapshot. Compare selection and child order before the move, after autosave, and after undo; no additional public release should appear.

### E04 · Queued offline edits quarantine

**Proposed improvement:** Queue only reversible document commands against a known base; do not queue publish, restore or service operations. Show pending and rejected commands separately; never infer a successful write from local rendering or wake a live retry in the background.

**Acceptance check:** Disconnect during an edit and click Publish; reconnect recovers the edit but leaves live revision and Discord unchanged. Confirm ordinary online save first and then recover a disconnected move against a changed parent.

### E05 · Scoped draft checkpoint

**Proposed improvement:** Name a recoverable subset of route drafts without modifying live or other open drafts; offer checkpoint metadata and conflict preview. Store the checkpoint's route list and shared dependency pins; show what will remain unaffected before applying it.

**Acceptance check:** Restore a checkpoint for About and retain current Home and Footer drafts; cancelled restore creates no new state. Verify a whole selected checkpoint can be previewed and that canceling does not advance the draft generation.

### E06 · Freshness-aware candidate receipt

**Proposed improvement:** Identify the base live generation, exact candidate digest and approved dependency changes on the review screen. Bind preview and review to the same immutable manifest; never reconstruct it from live drafts during approval.

**Acceptance check:** Newer Home activation invalidates a preexisting candidate on the same live base and requires renewed review rather than silently rebasing. Prepare and activate a clean candidate, then repeat after a changed live generation and compare exact receipts.

### E07 · Shared dependency impact card

**Proposed improvement:** Compare current vs proposed live pins for shared templates, chrome and tokens, and list routes whose effective output changes. Show whether each route inherits a changed component directly or through a nested linked instance.

**Acceptance check:** Preparing About with a draft Navbar lists all affected routes and offers to retain its current live pin. Compare Home-only changes against a promoted global token and verify previews match the corresponding chosen closure.

### E08 · Atomic alias cutover

**Proposed improvement:** Include old/new paths, redirects, canonical metadata and dependent links in one release cohort where necessary. Reserve protected paths, canonical targets, and old aliases before preparation; internal navigation should continue identifying routes by stable ID.

**Acceptance check:** Renaming a public page never exposes a window with conflicting canonicals or a broken footer link; a reserved alias stops prepare. Test old and new links as an anonymous visitor and confirm restricted paths remain unchanged.

### E09 · Publisher permission recheck

**Proposed improvement:** Verify current publisher capability, reviewed scope and audience rules again at activation or restore, after any initial preparation. Bind the receipt to authorized actor, declared dependency scope, and current policy; no draft import route may skip the check.

**Acceptance check:** Removing the publisher role with a ready candidate prevents activation and records a denial, including through a compatibility route. Compare an authorized activation against denial after role removal and verify both records explain their result.

### E10 · Ambiguous activation receipt

**Proposed improvement:** Persist a unique result keyed by operation ID so a client can reconcile whether activation actually occurred after a response was lost. Reconcile with the original operation rather than retrying on a new base; ambiguous status must not imply failure.

**Acceptance check:** Disconnect after activation commits; reopening shows the completed release without a second history entry or any service replay. A normal publish yields one receipt, and interrupted responses before and after commit reconcile without duplicate activations.

### E11 · Delivery confirmation ladder

**Proposed improvement:** Report active origin, public edge and stale browser evidence separately; expose freshness and avoid interpreting a cold-cache result as full rollout. Show revision ID, response source and observable freshness, not a generalized green check.

**Acceptance check:** A stale warm browser does not relabel a confirmed activation as failed or trigger an automatic rollback. Exercise cold origin, warm edge, and an old browser tab before and after activation, then repeat with a real route failure.

### E12 · Restore without draft rewrite

**Proposed improvement:** Separate restoring live content, copying history into a new draft, and recovering this browser's own work. Restore editorial structure and assets without changing current authority, inventory or operating state.

**Acceptance check:** Restore a prior Home while newer unpublished About work stays intact; opening history alone changes no pointer. Check direct links and old media after restore, and verify the unrelated draft remains visible after reopening the editor.

### E13 · Renderer version handoff

**Proposed improvement:** Block releases whose rollback requires an unsupported renderer feature; check capabilities, artifact availability and fallback before activating. Run old/new manifest and renderer pairs before enabling the release option; record whether restoration or roll-forward is viable.

**Acceptance check:** A candidate with an intentionally incompatible fallback is rejected before live pointer changes; old code is not sent an unreadable manifest. An additive fixture succeeds; a missing renderer capability or old asset blocks activation with a specific explanation.

### E14 · Legacy import dispositions

**Proposed improvement:** Preview each legacy input as exact, missing, hidden, removed, defaulted, truncated or unmapped; show the planned outcome and require review of lossy rows. Show path-level preview and source provenance, and require an explicit owner choice for disallowed or lossy values.

**Acceptance check:** A previously blank heading and a truncated footer appear as different review items rather than silent defaults. Compare unchanged, hidden and removed cases as well as truncation, checking that intentional emptiness stays empty after approved conversion.

### E15 · Repeatable import receipts

**Proposed improvement:** Pin input provenance and assign stable IDs so an import rehearsal or retry is repeatable; compare active and draft inputs separately. Use stable migrated IDs for nested nodes and map old route IDs to alias records without guessing for ambiguous links.

**Acceptance check:** Re-importing identical live and draft fixtures produces unchanged identities with no duplicates; a changed source triggers re-review. Run exact input twice, then change one child under the same parent and verify only its expected output changes.

### E16 · Legacy shadow disagreement report

**Proposed improvement:** Compare baseline and authored route render/controls without users receiving the shadow version; record role and state for each mismatch. Capture content, guarded controls, raw HTTP/metadata and navigation differences in the disagreement report.

**Acceptance check:** History's signed-in and no-cookie variants flag a fallback mismatch while the live route still displays its previous publication. Compare a known match first, then intentionally change canonical metadata and verify it is flagged even if screenshots still match.

### E17 · Portable draft dry run

**Proposed improvement:** Enumerate missing asset versions, incompatible capabilities and conflicting paths before creating records or changing any active state. Separate still-private candidate import from activation; report renderer requirements, collision ownership and any absent immutable asset versions.

**Acceptance check:** Import of About with one unavailable image shows a blocker and creates no document or file before explicit resolution. Verify a complete portable pack previews correctly, then withhold one dependency and assert no partial writes.

### E18 · Temporary asset quarantine

**Proposed improvement:** Keep uploads private until type/format/processing checks succeed; provide separate retry and replace controls rather than reuse the failed public URL. Distinguish original and approved derivative metadata; author preview may use only its own authorized staging resource.

**Acceptance check:** Processing failure for a Home banner never places the original at a public media URL; the previous asset continues to display. Validate a normal replacement, then induce a processing failure and verify the public URL never serves its staged bytes.

### E19 · Asset rollback reachability

**Proposed improvement:** Retain previous immutable assets reachable from active and restorable releases plus an agreed older-tab grace window. Find reachability from active, restorable, draft and prepared roots before any cleanup and recheck after a grace period.

**Acceptance check:** Replace and restore a banner; the prior authorized URL still works for an older tab during retention and is not accidentally collected. Test an unreferenced asset that can be reclaimed alongside an old asset that must survive because a retained revision still uses it.

### E20 · Revoked asset restore gate

**Proposed improvement:** Keep asset withdrawal/classification independent of history retention; report restoration incompatibilities before activation. Require current audience and revocation policy in restore preflight rather than trusting historical allowed status.

**Acceptance check:** Retained but revoked media does not become public by restoring its old page; preflight offers only an allowed replacement or a stop. Restore an allowed version successfully, then revoke a referenced asset and verify preview clearly identifies it and blocks automatic activation.

### E21 · Corrupt live manifest recovery

**Proposed improvement:** On integrity or compatibility failure, select a proven last-known compatible approved revision and report degraded state; never substitute private or factory copy as official publication. Authenticate the last-known revision independently and tell owners which route/version is serving; never guess its authority from display state.

**Acceptance check:** Corrupt the active manifest in a fixture and observe last-known public content with an owner-visible degraded status. Simulate malformed content and then absence of a valid fallback; latter uses the defined service-unavailable response.

### E22 · Preview outbound denial

**Proposed improvement:** Use isolated preview resources, blocked production delivery adapters and scheduler denial; keep harness checks and deploy authorization separate. Use synthetic personas and inert transport counters independent of the published Worker environment.

**Acceptance check:** Simulate onboarding and release alerts through a timer interval; preview records zero Discord or production writes. Check a harmless preview interaction, then exercise the scheduled and manual paths with dummy services and confirm no external dispatch.

### E23 · Independent operations status

**Proposed improvement:** Keep editorial publication receipts and operational service updates separate; expose scopes and relevant retry controls without replaying outbound delivery. Use separate receipts and role checks for editorial activation and a permitted operational retry.

**Acceptance check:** A simulated service sync failure is reported separately while the confirmed site release stays active and no message is replayed. Verify a normal content publish and successful service receipt, then force service failure without changing published content or scheduling duplicates.

### E24 · Outage-resistant operator entry

**Proposed improvement:** Keep a protected recovery, audit and draft-export route independent of authored navbar, theme and media; require real authorization and keyboard access. Expose only a minimal navigation-independent entry with robust text focus and safe draft export that excludes tokens.

**Acceptance check:** Broken shared chrome cannot strand a maintainer or expose recovery to a signed-out browser, even without authored assets. Compare authorized keyboard access on healthy and broken themes, then test an anonymous raw request and rule out disclosure.

### E25 · In-flight candidate failure cleanup

**Proposed improvement:** Preserve the previously verified release and reclaim abandoned candidate artifacts only after reachability, grace period and a fresh check. Register only stranded artifacts for cleanup; never remove a candidate still being inspected or a new manifest's reused media.

**Acceptance check:** Failed preparation leaves live unchanged; cleanup cannot remove a referenced asset from a later candidate. Failure-inject before and after pointer updates and verify live assets remain and only truly unreachable candidates expire.

### E26 · Home data outage without fake emptiness

**Proposed improvement:** Render published Home when its release provider times out, preserving headings/navigation/other independent sections. Show last verified public list only in its approved freshness window; otherwise show unavailable with local retry. Preserve page-owned CTA and headings without implying data can be verified during the outage.

**Acceptance check:** Timeout then successful empty response visibly distinguishes unavailable, stale and truly empty; neither outcome changes verified stock. Check the normal provider response first, then age last-known data past its allowed window and verify only that section changes.

### E27 · History deep-link outage semantics

**Proposed improvement:** Separate verified absent record, temporary provider failure and authentication-required record. Keep History navigation and context; do not cache a transient failure as a permanent missing record. Check expected status and canonical behavior at the raw HTTP level, not just whether the SPA paints a not-found card.

**Acceptance check:** Healthy, timed-out and genuinely absent requests for the relevant detail yield consistent raw HTTP and hydrated UI outcomes; no cached false negative after recovery. Verify a public retry recovers, while an intentionally hidden member-only record leaks neither existence nor metadata.

### E28 · Current availability fails independently

**Proposed improvement:** Keep last verified detection and public archive photos when inventory freshness fails. Demote live status to unknown or appropriately dated; no live buy prompt or sold-out state inferred from silence. Treat inventory results as a separately timed read and show last verified time if the design displays dated history.

**Acceptance check:** Break only current availability to prove archive stays visible, unrelated services continue, and neither site nor Discord invents a stock event. Normal real stock and degraded unknown differ, while current CTA availability follows only verified provider output.

### E29 · Legal copy authority failover

**Proposed improvement:** Serve last verified approved policy through its own narrowed fallback if authored layout rendering or cosmetic assets fail; never show a private draft as policy. Serve only a source/version that is explicitly approved, without replacing legal content with a developer fixture.

**Acceptance check:** Break image CDN and renderer fixture. Both legal URLs and approved contact remain reachable; public version is recognizable without design assets. Test ordinary published copy, then fallback in a no-cookie keyboard session with styling blocked and no unapproved content.

### E30 · Features and dashboard preview independence

**Proposed improvement:** Use an illustrative Example preview in public Features when appropriate; Dashboard preserves separate server authorization and setup controls. Neither previews a different server to avoid an error. Deliberately label sample data and never turn a preview fallback into an API that escapes audience rules.

**Acceptance check:** Remove sample/widget provider and confirm both routes remain usable without exposing server data or sending a message. Test healthy and degraded views through anonymous, authorized manager, and different-server contexts; examples never expose real guild identity.

### E31 · Server Manager settings read outage

**Proposed improvement:** Distinguish missing from unavailable server configuration. Disable writes dependent on a fresh authorized read; offer local retry and retain last committed settings on the service. Show read freshness with explicit restore-on-reconnect, not a default form pretending it recovered configuration.

**Acceptance check:** Time out config read without saving defaults or replaying reminders; restore provider and confirm original setup remains. Verify fully loaded settings can be changed with correct authorization; simulate outage and prove stale read cannot enable a dependent save.

### E32 · Discord service partial failure

**Proposed improvement:** Display separate observations for site config, server membership, channel resolution and delivery. A delivery lookup failure should not erase otherwise valid config or prompt a resend. Use health state per capability, respecting role and only exposing diagnostic detail to authorized users.

**Acceptance check:** With successful config and unsuccessful delivery status, show equivalent settings and explicit unavailable status; zero extra dispatches. Verify a valid delivery receipt and channel setup normally, then fail one detail source and confirm successful statuses remain accurate and no retry fires.

### E33 · Dynamic route cache recovery

**Proposed improvement:** Do not promote unverified paths or cache provider failures as confirmed absence. Keep canonical/sitemap eligibility tied to verified publication and audience. Keep status safe when the target's visibility cannot be established, while leaving unrelated public alias mappings clear.

**Acceptance check:** A public alias encountering temporary provider failure recovers when provider returns; no negative-cache delay or private target information. Exercise a clean redirect and a transient error, then restore the provider and verify canonical/edge responses without a misleading absence.

### E34 · Optional section tripwire

**Proposed improvement:** Isolate optional renderer/data failures to one authored slot and show its approved accessible unavailable state, not recurrent retry cascades. Owners can locate the failed instance by public-safe diagnostic reference. Give fallback markup a stable focus path and avoid resetting scroll or every unrelated component on a slot retry.

**Acceptance check:** Fail the gallery renderer; header, release list, unrelated sections and footer still work. Owner can find the instance and retry without modifying the live design. Assert healthy gallery content and, when it fails, verify one localized notice, stable page links and no spurious whole-page refresh.

### E35 · Cost-limit fallback without dashboard contagion

**Proposed improvement:** Bound retries and expensive pagination locally under a query budget failure. Preserve cached public editorial content and authorized unrelated controls; don't widen queries or trigger store/delivery polling to fill an outage. Expose a route-specific retry path with measured attempt limits and backoff; avoid treating a budget failure as permission escalation.

**Acceptance check:** Exhaust a synthetic History read budget: requests stop growing unbounded; About and Privacy load; no Discord or store actions are invoked. Compare ordinary archive pagination to exhausted budget and verify requests do not fan out or affect unrelated public content.

## F. Verification, accessibility, performance and diagnostics

### F01 · Route scenario manifest

**Proposed improvement:** Generate route-by-audience-by-state coverage from registered routes and declared fixtures, with an explicit, reviewed reason for any exclusion rather than an untested exception.

**Acceptance check:** CI rejects a new route or state with no scenario reference; one documented service exception does not exempt its visible presentation. Generate the matrix from route family, shell, role, and declared state; keep a checked-in list of exception owners and expiry dates. A smoke job adds a synthetic declared state without binding a fixture and expects a named missing-coverage failure.

### F02 · Audience decision parity

**Proposed improvement:** Test each relevant route as anonymous, member, server manager and admin, verifying server responses and controls separately.

**Acceptance check:** Each role only receives and can invoke its permitted controls; successful rendering never counts as proof of permission. Seed a member and a server manager without access to the fixture server. Check the latter receives denial even if the same actor successfully manages another server; verify both visible affordance and actual service result independently.

### F03 · Logout back-cache canary

**Proposed improvement:** Seed protected content with a unique synthetic marker and exercise real session change and browser Back/Forward without substituting a hard reload.

**Acceptance check:** From session change/restore, marker is absent in early display, DOM, accessibility tree, inline data, protected responses and stale public cache. Split restore test into shown event, first screenshot frame and final settled DOM. The marker must not flash before revalidation. Use two dedicated synthetic accounts and perform logout in a separate tab to exercise retained navigation state.

### F04 · Protected derivation oracle

**Proposed improvement:** Compare guest output across fixtures differing only in restricted values, including queries and derived presentations rather than just displayed fields.

**Acceptance check:** Guest order, totals, grouping, pagination, metadata and conditional assets don't disclose the restricted difference. Change one private price at a time and normalize only timestamps and opaque fixture trace IDs. A deliberately price-sorted guest list must produce a failing diff while the entitled member's ordering legitimately changes.

### F05 · Repeated semantic identity

**Proposed improvement:** Check per-render instance IDs for labels, descriptions, errors, triggers and target panels when repeated components render hundreds of rows.

**Acceptance check:** Each association targets precisely its own instance; changing one repeated template does not make one control operate on another record. Render the same template and shared definitions on distinct branches and open neighboring descriptions and panels using accessible names. Assert references resolve inside the intended occurrence rather than the first matching identifier in the DOM.

### F06 · Responsive reading-order witness

**Proposed improvement:** Capture meaningful visual positions, programmatic DOM order and keyboard traversal before and after supported layout changes; review distinctions for decorative arrangements.

**Acceptance check:** Focus does not visit a hidden duplicate or jump ahead of required guidance, and the flow remains intelligible in screen reader and visual reading. Select a guidance paragraph and its required input under a mobile stacked order. Compare rendered position to the sequence of announcements and focus; an injected hidden duplicate or switch placing submission before guidance must fail.

### F07 · Interaction equivalence trace

**Proposed improvement:** Run drag, tap-only and keyboard paths against the same selected element and destination, then compare authoritative operations.

**Acceptance check:** All successful paths produce the same graph diff, exactly one move and one undo step, including when autosave is pending. Record selected stable node, approved target slot, committed revision and history entry IDs per input method. Feed a deliberately incompatible slot by each method and require zero model delta, zero queued save and an actionable error.

### F08 · Gesture interruption oracle

**Proposed improvement:** Exercise pointer cancellation, lost capture, Escape and second-finger pan while the editor auto-scrolls a nested container.

**Acceptance check:** No move or save occurs, insertion indicator clears, scrolling stops and normal pinch/scroll remains usable. Inspect the active scroll container during a second-pointer gesture and hidden-tab transition. An artificially retained scroll loop should fail on unexpected post-cancel frames and scroll-position changes even though the DOM looks correct.

### F09 · Modal orphan focus test

**Proposed improvement:** Remove or hide an invoking component while its modal is open and establish a legitimate next focus target within the remaining interface.

**Acceptance check:** Closing returns focus to the surviving parent/adjacent control as documented, never an unreachable detached element or random page body. Open the modal from a row then switch from desktop to mobile where that row disappears. Require focus restoration to the named surviving parent or neighbor and ensure the next Tab continues the workflow rather than restarting it.

### F10 · Focus occlusion map

**Proposed improvement:** Measure focused-control visibility under sticky headers, clipping ancestors and zoom with real content and overflow widths.

**Acceptance check:** Required focus stays visible or user can scroll to it immediately; an intentionally injected sticky obstruction fails the test. Record focus target bounds and visible intersection while opening a sticky panel at high zoom and short height. Fail when the element is fully obscured even if its CSS still contains a visible outline.

### F11 · Composited contrast witness

**Proposed improvement:** Evaluate text, selected status and focus styling against actual media layers, gradient positions and OS accessibility modes.

**Acceptance check:** Required contrasts pass for validated states, or the inspector explicitly flags a manual-review blocker instead of claiming automatic compliance. Maintain deterministic light and dark backdrop frames for overlays plus reduced motion and forced colors. Measure the worst supported composited state or mark it manual-required; normal-state contrast and unchanged styles alone do not close it.

### F12 · Live region noise budget

**Proposed improvement:** Record announcements during rapid selection, validation, retry and autosave, prioritizing meaningful transitions over repetitive events.

**Acceptance check:** Critical terminal outcomes announce once and aren't drowned out by redundant progress; movement retains task context and logical focus. Capture spoken or accessibility-tree change evidence per input operation, then artificially generate several save progress updates in one burst. A failed move notice must remain distinguishable from redundant traffic and retain its associated target.

### F13 · Nested action semantics

**Proposed improvement:** Test whole-card navigation and independent disclosure/CTA combinations for DOM validity, focus and gesture routing at their boundaries.

**Acceptance check:** No invalid nested interactive controls; touch or keyboard activation invokes exactly the intended destination/action even at narrow widths. Use independent or mocked action receipts to prove click, Enter and Space do not bubble into the outer card link. A fixture with a link wrapped around a button is rejected even if pointer use seems fine.

### F14 · Reduced-motion functional parity

**Proposed improvement:** Disable motion at OS/browser level and compare functional traces with the normal path, including content revealed on scroll or approach.

**Acceptance check:** Content, actions, focus and status still work without animation; no endless watcher or drag scroll remains after cancellation. Check a reveal-on-scroll section, a retained focus target, a carousel control and a search-state update. Force the animation callback never to run; data and controls must still be available and the idle page should have no running loop.

### F15 · Stale versus empty oracle

**Proposed improvement:** Provide visually similar collection structures distinct provider outcomes: empty, stale, unavailable and denied.

**Acceptance check:** Each presents truthfully labeled content/actions without reclassifying archived history as current or exposing a denied value. Feed a fixture with saved archive records but no confirmed current status, alongside completely empty and forbidden views. Assert the words, retry behavior and presence of filter controls; never infer availability from the color of a badge.

### F16 · Direct render parity snapshot

**Proposed improvement:** Compare design simulation and independent candidate route using the same synthetic data and measured dimensions, normalized semantic and computed-style assertions.

**Acceptance check:** Published-candidate content/styles match except explicitly labeled preview affordances; a fake CTA fallback is not counted as parity. Pin renderer revision, route, persona, fixtures and viewport. Compare key roles, values and computed presentation rather than screenshot bytes; mark each approved mock or disabled action with a reason and reject any unexplained live/preview difference.

### F17 · Container threshold triplets

**Proposed improvement:** Test identical components in named sibling scopes just below, at and above every declared threshold including zoom and unmatched scope.

**Acceptance check:** Measured container selects the expected variant independent of viewport; named missing/incompatible cases yield explained fallback. Pick one viewport with a narrow sidebar and a wide main panel. Test widths just below, equal to and above the named threshold; reparent a card and verify neither sibling accidentally inherits the wrong container query.

### F18 · Initial head contract

**Proposed improvement:** Verify the first HTML response and headers separately from hydration for title, canonical, robots and social metadata.

**Acceptance check:** Each required field is accurate and singular; role changes don't leak details in initial HTML and hydrated values agree. Fetch HTML with JS disabled and independently inspect after client navigation. A deliberately duplicated canonical and mismatched social URL fail separately; raw markup must use the planned indexing decision before the runtime loads.

### F19 · Alias and HTTP status contract

**Proposed improvement:** Verify reserved paths, renamed aliases, unknown slugs and protected views with raw requests as well as rendered navigation.

**Acceptance check:** Expected status and redirect occur without chains, loops, soft 404s or private targets exposed by public aliases. Exercise direct requests without automatic redirect following, then follow to final status. A second rename must still yield a single intended hop, an unknown direct URL must not return SPA 200, and permission remains route-owned.

### F20 · Anonymous social image probe

**Proposed improvement:** Fetch declared public share images with no cookies and check visibility transition from draft candidate to active release.

**Acceptance check:** Each resolves to correct media type only when authorized; no restricted asset URL is printed in public heads. Fetch the image both from a fresh guest context and a warmed unrelated session. Verify declared MIME, asset signature and absolute URL. A candidate-image reference that resolves only with owner cookies gets caught before release.

### F21 · Runtime parity probe

**Proposed improvement:** Run intended route and denied-access fixtures against Node and isolated Worker runtime adapters; document legitimate execution differences.

**Acceptance check:** Both give equivalent HTTP/access/metadata decisions, with actual managed bindings verified separately when authorized. Pin responder capability versions and equivalent isolated bindings, not shared production resources. Compare normalized body, status and security/cache headers for normal and denied requests; record a known runtime variation instead of erasing it globally.

### F22 · Physical Safari evidence row

**Proposed improvement:** Add real-device touch scrolling, modal behavior, external keyboard, VoiceOver and short landscape workflow to gates.

**Acceptance check:** Record hardware/OS/browser/viewport/input and action outcomes; WebKit emulation alone never takes the place of this evidence. Rehearse toolbar and panel focus, normal page scroll, a canceled nested drag and an independent tap-only move. Require hardware and OS/browser records; untested VoiceOver or device behavior remains unverified even when automated WebKit passes.

### F23 · Continuous drag performance trace

**Proposed improvement:** Use comparable normal/stress fixtures and record frame timing, main-thread causes and scroll-loop lifecycle rather than inferred responsiveness.

**Acceptance check:** Regressions have trace-backed causes and no process survives cancellation; capture actual repeated card work. Use the same fixture, device, engine, scroll distance and gesture duration. Separate initial pointer delay from long layout/paint frames and the number of persisted operations; a fast click never cancels a reported drag regression.

### F24 · Collection request cost guard

**Proposed improvement:** Capture requests and rows touched for identical repeated readers at increasing collection lengths; separate warm, cold and stale paths.

**Acceptance check:** Identical consumers share work and request growth does not become one read per displayed row. Increase list length while keeping context and filters constant, then compare against a truly different query. Confirm identical consumers share reads without mixing audiences, continuation, fallback freshness or explicit query variants.

### F25 · Sanitized failure evidence bundle

**Proposed improvement:** Attach scrubbed trace, first HTTP/head assertions, accessibility snapshot, route fixture and candidate/runtime fingerprint to failed acceptance cases.

**Acceptance check:** Reviewer can reproduce a seeded failure without seeing real private data or credentials. Run a synthetic failing case to validate the reporter itself. Redact request cookies, headers and bodies before artifact export; still include stable scenario, fixture and render version, first causal event, focus order and asserted render excerpt.

### F26 · Boot-failure document contract

**Proposed improvement:** Load each declared public route with scripts disabled and again with the application bundle forced to fail, defining graceful HTML/read-only/degraded behavior.

**Acceptance check:** Initial response retains agreed title, status, canonical and usable accessible fallback without exposing private data. Block scripts and separately fail a selected asset request. Test Home, a representative dynamic content route and unknown paths in cold clients; distinguish useful fallback from a blanket error, and prohibit protected bootstrap content.

### F27 · Initial-to-hydrated semantic diff

**Proposed improvement:** Compare parsed initial HTML and first hydrated accessibility output against fixed time and fixture inputs; label intentionally interactive enhancements.

**Acceptance check:** No unexplained landmark, primary-content or supported-control-name change appears during hydration. Record landmarks, headings, name/role pairs and primary text before scripts and immediately after hydration. Normalize only recognized transient placeholders. An injected duplicate heading or silently vanished landmark causes a focused diff.

### F28 · Hydration interaction race

**Proposed improvement:** Exercise navigation and registered controls before hydration and during the handoff to the client; prevent duplicate wiring of SSR/native and React behavior.

**Acceptance check:** Control follows the documented native fallback or exactly one authorized action, never swallowing or duplicating the operation. Hold the app script behind a test latch and dispatch the appropriate native interaction, then resume hydration. Count route changes and authorized action receipts, not just a toast; the action must never run twice.

### F29 · Public origin canonical guard

**Proposed improvement:** Validate supported public origin combinations and configurable host metadata with isolated fixture requests.

**Acceptance check:** Canonical and redirect destinations remain inside configured public origins and do not adopt untrusted header values. Use approved public origin fixtures plus deliberately mismatched forwarding metadata with no external traffic. Inspect redirects, social image addresses, and canonical tags independently; private preview or fallback origins must not become canonical accidentally.

### F30 · Cross-tab permission revocation

**Proposed improvement:** In a fixture revoke entitlement from another context while a confirmation remains open; test both presentation and server capability.

**Acceptance check:** Submission is denied without refresh; dialog informs the user accessibly and runtime action has zero side effects. Revoke only one bound server grant while another remains valid. Confirm a stale UI acknowledgement can't imply success, denial gives actionable feedback, and an instrumented destination sees zero writes to the revoked server.

### F31 · Aborted privileged response probe

**Proposed improvement:** Delay synthetic protected response, navigate to public About, then release the stale response.

**Acceptance check:** It cannot populate unrelated route cache, live DOM, accessibility tree or notifications after navigation. Gate the protected response with a fixture latch, leave the protected route and release it afterward. Compare public network, accessibility, toasts and client cache to a control run with no prior authenticated navigation.

### F32 · Service Worker cache isolation check

**Proposed improvement:** If a service worker is eventually added, audit cache contents after anonymous and authenticated use and switching roles/account offline.

**Acceptance check:** No cached restricted document/media is served across actors; absence of a service worker isn't recorded as "passed with offline caching." When configuration includes a Service Worker, replay account A, anonymous and account B with warmed storage and offline mode. Inventory cache keys and provenance; another actor must never receive A's sensitive document from an opaque cache hit.

### F33 · Out-of-order freshness test

**Proposed improvement:** Deliver two responses out of chronological order after a stale state using a controlled clock and record query/selection ownership.

**Acceptance check:** Only newest eligible current response renders, transient status announces once and focus remains on logical task. Deliver a fresh response before an older stalled response under deterministic clock. Compare selected result revision, current focus, and status announcements; turning stale into current after the older response arrives is a named failure.

### F34 · Virtualized focus retention

**Proposed improvement:** Focus a repeated control; filter or virtualize so the row unmounts; then return to collection or traverse a different row.

**Acceptance check:** Focus lands at the retained logical item or collection control, never a recycled row acting on the wrong record. Use intentionally reused row DOM plus a stable logical record identifier. Verify focus lands on the right record or named list control and activating it after filtering never sends the preceding row's action.

### F35 · Runtime error tripwire

**Proposed improvement:** Record scenario-specific acceptable provider failures separately from uncaught errors, hydration warnings and unexpected requests.

**Acceptance check:** A seeded unexpected failure identifies the route, state and causal event rather than passing due to a clean final screenshot. Scope the allowlist to scenario and known cause, not broad message text. Deliberately trigger a hydration warning and an unhandled action error separately; each fails with the route, input/state, and first causal event.

## G. True-page coverage and route-specific workflows

### G01 · Home as an editorial front door

**Proposed improvement:** On /, compose separate evergreen welcome, campaign feature and operational release sections. Keep an owner’s feature window as authored content rather than pinning the entire page to whether the live feed is healthy. Treat ordinary Home as directly reachable even when every optional feed fails.

**Acceptance check:** From blank build a feature with hand-authored copy and curated assets above a live collection. Fail the collection and remove the promotion in draft; published evergreen copy and navigation remain intact without an unrelated Home publication.

### G02 · Features as authored demonstration

**Proposed improvement:** On /features, let the owner move, replace or remove input/output demonstrations, command examples, diagrams and comparative rows using normal components. Each demo declares an illustrative source or an approved read-only sample.

**Acceptance check:** Remove the widget preview and build two comparison sections without adding renderer code; turning off the sample fixture neither sends a command nor stops Features rendering.

### G03 · About as the project’s own authored story

**Proposed improvement:** On /about, assemble the origin story, team/creator credit, technical timeline, community callout and chosen contact method as independent content, not a preset section order. Do not pull actual operational history into a hand-written project narrative unless explicitly bound.

**Acceptance check:** Create a timeline and a separate text-only contact block. Remove third-party profile visuals, hide optional links and fail the adopted portrait asset; About remains truthful, directly reachable and distinct from Features.

### G04 · History browse independent of detail

**Proposed improvement:** Keep /history a standalone browse document with its own heading, metadata, filters, collections, search, pagination and empty-channel states. Its parent route can share a layout but never owns an unavoidable detail renderer.

**Acceptance check:** Redesign the archive as grouped text rows with no image, keep old filtered URL and Back behavior, and verify direct detail links remain valid independently.

### G05 · History detail own layout per projection

**Proposed improvement:** Give /history/:packageId its own template, metadata, gallery, timelines and stock/status as moveable fields, with supported optional alternate design variants and canonical owner.

**Acceptance check:** Make detail visually different from archive without a new endpoint, preserve current deterministic routes, and prove stale-stock/missing-gallery states never fake availability.

### G06 · Member Archive layout without permission forks

**Proposed improvement:** Author public and member versions of History where appropriate using common safe fields plus explicit restricted components or slots. Keep direct record identity stable; no public route relies on hidden member DOM.

**Acceptance check:** Change a member-only price section’s placement, then open the same link cold as guest; public layout uses its chosen fallback with no leaked price or derivatives.

### G07 · Terms as authored legal document

**Proposed improvement:** Treat /terms-of-service body, headings, contact presentation, effective date layout and links as format controls while approved text and any required reachability remain deliberate policy decisions.

**Acceptance check:** Publish a prepared cosmetic change without changing policy content or revision; a missing required link is explicitly diagnosed instead of silently restoring the old footer.

### G08 · Privacy as its own authority

**Proposed improvement:** Keep /privacy-policy a fully authored page with its own contact or rights/help presentation and revision-dependent metadata, not a Terms renderer branch. The approved privacy contact remains discoverable when cosmetic media is absent.

**Acceptance check:** Change Privacy styling independently of Terms; load both with authored images unavailable and inspect active approved contact and policy revisions.

### G09 · Custom editorial route independence

**Proposed improvement:** For /pages/:slug, let the owner choose blank/local/shared shell, purpose-built components, assigned route status and SEO. Preview, drafts, alias history and permissions are per document even if designs were copied from a recipe.

**Acceptance check:** Build a campaign page that shares nothing beyond design tokens, move its slug with one redirect, and prove editing it never changes its original recipe or Home.

### G10 · Public/member changelog as a source projection

**Proposed improvement:** Treat /changelog as its own independently configured document with a release feed, category/date grouping and author-designed release notes rows. Preserve actual source text and existing access scope.

**Acceptance check:** Keep old deep links and display a compact version-only alternate layout; upstream release feed unavailable does not expose admin-only records or toggle release management.

### G11 · Dashboard start page as independent task hub

**Proposed improvement:** On /dashboard, compose “your servers,” setup task cards and shared help/status summaries as movable components. A viewer with zero eligible servers gets an authored route state, not mistaken for upstream errors.

**Acceptance check:** Open direct Dashboard with dummy member, multi-server manager and no-matching membership; each is usable without visiting the website Home first.

### G12 · Server settings page per server identity

**Proposed improvement:** Give /dashboard/servers/:serverId/settings its own shell, sections, focus routing, alert channel status and safe preview layouts. The route’s active server and authorized controls remain the application’s inputs.

**Acceptance check:** Open directly and move configuration fields between tabs; toggling preview does not write settings, and a mid-session permission change disables affected controls without losing unrelated public content.

### G13 · Admin overview independent dashboard

**Proposed improvement:** Treat /admin as an editable operator homepage that can surface summaries, health and maintenance links without running underlying jobs. Let the owner remove the whole status overview, maintaining direct links to purpose-specific tools.

**Acceptance check:** Replace the dashboard with warning-first and recent-history layouts; a failed summary request does not block navigation or make any command run.

### G14 · Admin servers as a composed directory

**Proposed improvement:** On /admin/servers, separate table and cards, search/filter, active configuration drill-in, empty state and server action presentation. Reuse registry semantics instead of copying service permissions into the document.

**Acceptance check:** Build or remove each directory column and move status into title; an unknown/departed server never receives a new capability because it occurs in an authored list.

### G15 · Onboarding has distinct owner states

**Proposed improvement:** On /admin/onboarding, split onboarding policy display, invited/pending/complete status, documentation, preview and guarded dispatch placement. Reword and rearrange without changing default delivery or consent requirements.

**Acceptance check:** Recreate the incomplete state from blank with a clear next step; editor simulations send zero DMs and a saved configuration remains untouched.

### G16 · Embeds page separates representation from sent artifacts

**Proposed improvement:** On /admin/embeds, make group headings, examples, composition previews and relevant selection controls movable. Keep real embed creation/refresh and previously sent message history distinct from design preview.

**Acceptance check:** Duplicate or restyle an embed example and remove its default wrapper without mutating a historical Discord message or delivering a new one.

### G17 · Monitor as conditional owner surface

**Proposed improvement:** On /admin/monitor, author independent status, last verified observation, evidence, stale and failure regions, as well as placement of registered operations. Guard trigger schedules and explain status provenance.

**Acceptance check:** Disable one statistics provider to prove the rest of Monitor still loads, intentionally removed panels do not reappear, and opening the page changes no run cadence.

### G18 · Dispatch always separates draft and live

**Proposed improvement:** On /admin/dispatch, editable queue/receipt list, target explanation and confirmation layout all sit above existing registered command capability. Keep pending, failed and delivered distinguishable by more than theme color.

**Acceptance check:** Rearrange preview, recipient summary and confirmation; simulated or denied submit sends zero messages, and deliberate live test runs only in approved isolated environment.

### G19 · Testing has deliberately inert fixtures

**Proposed improvement:** On /admin/testing, design fixture selectors, expected outcomes, result panels and help using the editor without changing the fixture’s consumed environment identity. A failed fixture remains reviewable without switching to production data silently.

**Acceptance check:** Switch normal/denied/loading views and edit each; preview and fixtures never discover live recipients or invoke real delivery or store actions.

### G20 · Images Manager configurable but asset ownership stable

**Proposed improvement:** On /admin/images, author asset grid/list panels, placeholder, permissions and upload/replacement controls separately from immutable asset lifecycle. Don't make preview existence depend on a public upload.

**Acceptance check:** Show pending or failed upload inline; rearranging card/alt metadata leaves asset permissions intact, plus protected originals never create anonymous previews.

### G21 · Bot surface selectable sections by capability

**Proposed improvement:** On /admin/bot, treat command, platform and presence presentations as editable authored sections with shareable safe labels and valid mode-specific inputs. Leave actual configured commands, credentials and operation authority outside the graph.

**Acceptance check:** Split command vs platform views, keep direct tab/navigation entry behavior and verify settings are changed only by intended explicit action.

### G22 · Widgets as authored panels backed by read-only examples

**Proposed improvement:** On /admin/widgets, assemble the registry with preview regions, availability state and management controls; do not infer a new public website route from the Discord command name.

**Acceptance check:** Redesign the Widget preview and match a comparable example in Features; actual Discord widget behavior and eligibility do not change.

### G23 · Metadata editor own utility surface

**Proposed improvement:** On /admin/metadata, move input sections, explanatory guidance and live-vs-draft comparison layout. Keep reserved SEO decisions, authorized origin and publish semantics outside cosmetic form styling.

**Acceptance check:** Change how indexing settings are presented without changing their values. Review a malformed path or private image and require useful validation instead of accidental publication.

### G24 · Pages authoring tool separate from designed site

**Proposed improvement:** On /admin/pages, style supported editor branding/help and user workspace preferences under EF’s shadcn editor shell, but keep session, core operations and emergency recovery independent runtime controls.

**Acceptance check:** Publish a fixture that removes all public chrome and breaks its theme; access the editor/recovery directly in a clean authenticated context and complete correctly scoped restore.

### G25 · Hero bridge does not become an alternate writer

**Proposed improvement:** Treat /admin/hero as the existing editing entry into the actual authored Hero/recipe; plan its deep link and owner guidance without preserving a second independent editor or public Hero object.

**Acceptance check:** A route entered through Hero sees the same current draft and selected node as Pages. Removing the Hero does not create a second editable copy behind the scenes.

### G26 · Admin release notes edit surface isolation

**Proposed improvement:** Keep /admin/changelog’s operator authoring layout distinct from the published changelog document and from GitHub release or deployment authority. Use explicit candidate/preview wording for author edits.

**Acceptance check:** Redesign operator toolbar and apply a draft note fixture. Public changelog, GitHub release and deployment do not change until the authorized action for that source.

### G27 · Cross-page navigation context handoff

**Proposed improvement:** When an authored menu links from filtered History to a vehicle, distinguish the visitor’s ordinary route/back state from an arbitrary shell navigation parameter. An About or legal link must not inherit protected server/record context merely because the same global menu is reused.

**Acceptance check:** Follow History → detail → Features then browser Back in a cold reload, preserving permitted filters only where they belong; open Legal from a manager page and verify neither URL nor public navigation carries server-specific context.

### G28 · Error states as their own page documents

**Proposed improvement:** Define not-found, provider-unavailable and permission-denied authored document families, each with per-scope variants. Content is editable while real status and protected existence remain runtime-owned.

**Acceptance check:** Create custom public 404 and signed-in denied layouts; direct invalid/protected URL returns the correct raw status and response scope while both visibly differ.

### G29 · Route graph integrity under direct entry

**Proposed improvement:** Treat every registered page as directly addressable and refresh-safe with correct canonical/path, intended shell/audience, state and true route status; preserve normal shared shell reuse.

**Acceptance check:** Take a fresh context directly to each approved route/state without first opening Home; running service/provider outage fixtures affect only dependent behaviors, and all intended deep links are still tracked.

