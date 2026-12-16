import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const ISOLATED_MARKER = "ef-local-preview";
function localPreview(allowDiscordPublicImages: boolean, discordPublicImagePaths: readonly string[]) {
  // Arbitrary graph pages may show the same public creator chrome but must
  // not gain permission to load unrelated Discord attachments or other paths.
  const scoped = Array.from(new Set(discordPublicImagePaths)).slice(0, 4).filter(path =>
    /^\/(?:avatars|embed\/avatars|banners|avatar-decoration-presets|guild-tag-badges)\/(?:[A-Za-z0-9_]+\/)?[A-Za-z0-9_]+\.(?:png|webp|gif)$/.test(path));
  const discord = allowDiscordPublicImages ? " https://cdn.discordapp.com"
    : scoped.map(path => " https://cdn.discordapp.com" + path).join("");
  // Match the site root before inherited/preflight CSS arrives.
  // Default margins/borders must not narrow the isolated Compare viewport.
  const referrer = discord ? '<meta name="referrer" content="no-referrer">' : "";
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:${discord}; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'none'; form-action 'none'; frame-src 'none'; base-uri 'none'"><style>html,body{margin:0;border:0;padding:0}</style>${referrer}</head><body id="${ISOLATED_MARKER}"></body></html>`;
}

function viewportDimension(value: number, fallback: number): number {
  return Number.isFinite(value) && value > 0 ? Math.max(1, Math.round(value)) : fallback;
}

// Copying a link starts an asynchronous load in each iframe. Keep a new
// isolated viewport hidden while its styles and initially used faces settle.
function waitForPreviewStyles(mount: Element, signal: AbortSignal) {
  const pending = Array.from(mount.querySelectorAll<HTMLLinkElement>("link[rel=stylesheet]"))
    .filter(link => !link.disabled && !link.sheet &&
      (!link.media || link.ownerDocument.defaultView?.matchMedia(link.media).matches !== false));
  return Promise.all(pending.map(link => new Promise<boolean>(resolve => {
    link.addEventListener("load", () => resolve(true), { once: true, signal });
    link.addEventListener("error", () => resolve(false), { once: true, signal });
  }))).then(results => results.every(Boolean));
}

export type ResponsivePreviewWidth = number | "fluid";

// Render into a real viewport. CSS transforms only affect the visible scale;
// they do not resize the stylesheet viewport inside the frame.
export function ResponsivePreview({
  width,
  height = 640,
  scaleMode = "fit",
  motion = "system",
  isolated = false,
  allowDiscordPublicImages = false,
  discordPublicImagePaths = [],
  title,
  showSelectionStyles = false,
  children,
}: {
  width: ResponsivePreviewWidth;
  height?: number;
  scaleMode?: "fit" | "actual";
  motion?: "system" | "reduce";
  /** For editor fixtures; does not replace parent React fetch/action guards. */
  isolated?: boolean;
  /** Only the editorial preview passes validated, public Discord profile media. */
  allowDiscordPublicImages?: boolean;
  /** Optional exact creator image paths for previewing arbitrary graph pages. */
  discordPublicImagePaths?: readonly string[];
  title?: string;
  showSelectionStyles?: boolean;
  children: ReactNode;
}) {
  const fluid = width === "fluid";
  const viewportWidth = typeof width === "number" ? viewportDimension(width, 768) : 768;
  const viewportHeight = viewportDimension(height, 640);
  const host = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState<HTMLIFrameElement | null>(null);
  const [previewDocument, setPreviewDocument] = useState<Document | null>(null);
  const [paintReady, setPaintReady] = useState<{ document: Document; fallback: boolean } | null>(null);
  const [available, setAvailable] = useState<number | null>(null);

  const connectDocument = useCallback((element: HTMLIFrameElement | null) => {
    const doc = element?.contentDocument;
    setPreviewDocument(doc?.body && (!isolated || doc.body.id === ISOLATED_MARKER) ? doc : null);
  }, [isolated]);

  useEffect(() => {
    const el = host.current;
    if (!el || fluid) return;
    const measure = () => setAvailable(el.clientWidth);
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const observer = new ResizeObserver((entries) =>
      setAvailable(entries[0]?.contentRect.width ?? el.clientWidth),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [fluid]);

  useEffect(() => {
    connectDocument(frame);
  }, [frame, connectDocument]);

  // Copy the parent stylesheet before the portal's first paint; useEffect can
  // briefly expose unstyled comparison geometry on newly attached frames.
  useLayoutEffect(() => {
    const doc = previewDocument;
    if (!doc) return;
    const source = document;
    const styleMount = doc.createElement("ef-preview-styles");
    // A dedicated owned segment prevents HMR from deleting the iframe's CSP,
    // the motion override, or direct style elements inserted by the portal.
    doc.head.append(styleMount);

    const syncStyles = () => {
      const styles = Array.from(source.head.querySelectorAll("style, link[rel=stylesheet]"))
        .filter((node) => {
          if (!isolated || node.tagName !== "LINK") return true;
          return (node as HTMLLinkElement).href.startsWith(`${source.location.origin}/`);
        });
      // Titles, metadata, and other head changes do not invalidate CSS. Keeping
      // unchanged nodes mounted also keeps loaded stylesheets and fonts ready
      // when the second Compare frame attaches.
      styles.forEach((node, index) => {
        const mirrored = styleMount.children[index];
        if (mirrored?.isEqualNode(node)) return;
        const copy = node.cloneNode(true);
        if (mirrored) styleMount.replaceChild(copy, mirrored);
        else styleMount.append(copy);
      });
      while (styleMount.children.length > styles.length) styleMount.lastElementChild!.remove();
    };
    const syncScope = () => {
      const scope = source.documentElement;
      doc.documentElement.className = scope.className;
      doc.documentElement.lang = scope.lang;
      doc.documentElement.dir = scope.dir;
    };
    syncStyles();
    syncScope();
    const paint = new AbortController();
    let timer: number | undefined;
    if (isolated) {
      const show = (fallback: boolean) => {
        if (paint.signal.aborted) return;
        if (timer !== undefined) window.clearTimeout(timer);
        paint.abort();
        setPaintReady({ document: doc, fallback });
      };
      timer = window.setTimeout(() => show(true), 4000);
      void waitForPreviewStyles(styleMount, paint.signal).then(async stylesLoaded => {
        if (paint.signal.aborted) return;
        if (!stylesLoaded) return show(true);
        // Force the initial layout before waiting; otherwise fonts.ready can
        // resolve before the new document has asked for any of its faces.
        doc.body.getBoundingClientRect();
        await doc.fonts?.ready;
        show(false);
      }).catch(() => show(true));
    }
    const stylesObserver = new MutationObserver(syncStyles);
    stylesObserver.observe(source.head, { childList: true, subtree: true, characterData: true, attributes: true });
    const scopeObserver = new MutationObserver(syncScope);
    scopeObserver.observe(source.documentElement, { attributes: true, attributeFilter: ["class", "lang", "dir"] });
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      paint.abort();
      stylesObserver.disconnect();
      scopeObserver.disconnect();
      styleMount.remove();
    };
  }, [previewDocument, isolated]);

  useEffect(() => {
    if (!previewDocument || motion !== "reduce") return;
    // CSS override only: this deliberately does not spoof matchMedia or the OS.
    const rule = previewDocument.createElement("style");
    rule.textContent = "*,:before,:after{animation-duration:0.001ms!important;animation-delay:0ms!important;animation-iteration-count:1!important;transition-duration:0ms!important;transition-delay:0ms!important;scroll-behavior:auto!important}";
    previewDocument.head.append(rule);
    return () => rule.remove();
  }, [previewDocument, motion]);

  useEffect(() => {
    if (!previewDocument || !showSelectionStyles) return;
    const rule = previewDocument.createElement("style");
    rule.textContent = "[data-ef-selected='true'],[data-ef-native-selected='true']{outline:2px solid #f4f4f5!important;outline-offset:2px!important;box-shadow:0 0 0 4px rgba(244,244,245,0.14)!important;}[data-ef-native-selection]{cursor:pointer;}";
    previewDocument.head.append(rule);
    return () => rule.remove();
  }, [previewDocument, showSelectionStyles]);

  const scale = !fluid && scaleMode === "fit"
    ? Math.min(1, (available && available > 0 ? available : viewportWidth) / viewportWidth)
    : 1;
  const paintStatus = !isolated ? "ready" : paintReady?.document !== previewDocument || !paintReady ? "waiting" : paintReady.fallback ? "fallback" : "ready";
  return (
    <div ref={host} data-preview-width={fluid ? "fluid" : viewportWidth}
      className={fluid || scaleMode === "fit" ? "w-full min-w-0 overflow-hidden" : "w-full min-w-0 overflow-auto"}>
      <div className="relative mx-auto" style={{ width: fluid ? "100%" : viewportWidth * scale, height: viewportHeight * scale }}>
        <iframe
          ref={setFrame}
          onLoad={(event) => connectDocument(event.currentTarget)}
          srcDoc={isolated ? localPreview(allowDiscordPublicImages, discordPublicImagePaths) : undefined}
          sandbox={isolated ? "allow-same-origin" : undefined}
          title={title ?? (fluid ? "Public page preview at available width" : height === 640 ? `Public page preview at ${viewportWidth}px` : `Public page preview at ${viewportWidth} by ${viewportHeight}px`)}
          data-preview-paint={paintStatus}
          className="absolute left-0 top-0 origin-top-left border-0"
          style={{ width: fluid ? "100%" : viewportWidth, height: viewportHeight, transform: fluid ? undefined : `scale(${scale})`, visibility: paintStatus === "waiting" ? "hidden" : undefined }}
        />
      </div>
      {previewDocument && createPortal(children, previewDocument.body)}
    </div>
  );
}
