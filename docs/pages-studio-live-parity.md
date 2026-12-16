# Pages Studio: live visual parity gate

The published page is the baseline. Do not add a section or change copy as a side effect of switching editors. Hidden/disabled sections must remain hidden. A configurable element should map to the same native component, not a second design made out of lookalike placeholder cards. The local preview now defaults to the native Home section stack and keeps the simulated composition as an explicit diagnostic view. No production content cutover occurred.

Read-only audit: live Chrome at 1440 and 375 CSS pixels; graph inventory generated from current public configuration. No saved production draft was read or published. The public snapshot did not contain a graph, so verifying live output does not prove cutover parity.

| Surface | Elements to keep exactly | Remaining work before a graph cutover |
| --- | --- | --- |
| Home | Hero copy and buttons, existing monitoring display, Discord section, release cards, mobile carousel, galleries and details, highlight/command sections, existing order and visibility | Keep native monitoring (no evaluation clock or placeholder counters). Make native hero and each section/card wrapper editable in place; preserve actions, carousel, and existing record data. |
| Features | Native live previews and their tabs, metadata controls, galleries, archive showcase, setup and commands; current disabled page header | Only preview tabs and the standalone widget currently have native publish adapters. Inventory and wire the remaining wrappers to exact live modules. |
| History and vehicle detail | Sign-in gate for History list, filter/bar layout, back/query behavior, exact vehicle IDs, real galleries and member-only prices | Authenticated list still needs real-device verification. Keep data/auth logic native and wire missing display controls around it. |
| About | Current mission/workflow/architecture/creator sections without the disabled heading | Layout controls must not rely on a visible header. Map and verify existing parts before moving sections or exposing new presentation controls. |
| Terms and Privacy | Exact approved text, order, dates, links, creator card, selectable email | Keep policy copy locked during the migration and match native cards, on desktop and mobile. |
| Shared navigation/footer | Existing logo, links, account control, mobile navigation, skip link, legal footer | Use existing native account and navigation components. Do not put extra navigation or a duplicate header inside the page. |
| Custom and error pages | Existing routing and role/status rules, paragraphs, default fallback text and Reload/Home actions | Known custom behavior verified in local fixtures only; none are currently enabled live. Validate exact old-vs-new output before switching a real custom page. |

Do not treat the generic composition view as a preview of the live site's layout. A cutover requires side-by-side parity for default rendering, no missing or new elements, and independent verification of each supported customization.
