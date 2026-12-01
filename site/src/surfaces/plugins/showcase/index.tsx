import React from "react";
import { createPortal } from "react-dom";

import { CodeBlock } from "@/components/codeblock";
import { Timeline } from "./clock";
import { EXAMPLES, type Example } from "./examples";
import styles from "./styles.module.scss";

const EASE = "cubic-bezier(0.2, 0.9, 0.25, 1)";
const ZOOM = 480; // ms
// The frame always lays out at this size and is only ever scaled: resizing it mid-morph would leave torph's pinned pixels behind.
const DESIGN = 800; // px, matches .lift in the stylesheet
const LIFTED = [
  "position",
  "left",
  "top",
  "z-index",
  "transform",
  "border-radius",
];

/** Where a rect puts the frame, as a transform from the viewport's corner. */
const onto = (rect: DOMRect) =>
  `translate(${rect.left}px, ${rect.top}px) scale(${rect.width / DESIGN})`;

/** Plays only on screen. */
const useVisible = (ref: React.RefObject<HTMLElement | null>) => {
  const [visible, setVisible] = React.useState(false);
  React.useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(entry!.isIntersecting),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return visible;
};

const Tile = ({
  example,
  open,
  paused,
  onOpen,
}: {
  example: Example;
  open: boolean;
  /** Another tile is zoomed: nothing behind it needs to move. */
  paused: boolean;
  onOpen: (tile: HTMLElement, frame: HTMLElement) => void;
}) => {
  const ref = React.useRef<HTMLButtonElement>(null);
  const frame = React.useRef<HTMLDivElement>(null);
  const visible = useVisible(ref);

  React.useEffect(() => {
    const tile = ref.current;
    if (!tile) return;
    const observer = new ResizeObserver(([entry]) =>
      tile.style.setProperty("--fit", `${entry!.contentRect.width / DESIGN}`),
    );
    observer.observe(tile);
    return () => observer.disconnect();
  }, []);
  const { Demo } = example;
  return (
    <button
      ref={ref}
      type="button"
      className={styles.tile}
      style={{ background: example.bg }}
      data-open={open || undefined}
      aria-label={`${example.title}: see the code`}
      onClick={(e) => {
        if (!open && frame.current) onOpen(e.currentTarget, frame.current);
      }}
    >
      <div
        ref={frame}
        className={styles.lift}
        style={{ background: example.bg }}
      >
        <Timeline
          className={styles.frame}
          beats={example.beats}
          playing={(visible || open) && !paused}
        >
          <Demo />
        </Timeline>
      </div>
      <span className={styles.chips} aria-hidden>
        {example.plugins.map((name) => (
          <span key={name} className={styles.chip}>
            {name}
          </span>
        ))}
      </span>
    </button>
  );
};

/**
 * The tile's own frame, lifted out of the grid into the slot beside the code and flown back
 * on close. One instance throughout: a copy would mount mid-zoom and hand back a different
 * state from the one that was showing.
 */
const Zoom = ({
  example,
  tile,
  frame,
  onClose,
}: {
  example: Example;
  tile: HTMLElement;
  frame: HTMLElement;
  onClose: () => void;
}) => {
  const slot = React.useRef<HTMLDivElement>(null);
  const panel = React.useRef<HTMLDivElement>(null);
  const backdrop = React.useRef<HTMLDivElement>(null);
  const close = React.useRef<HTMLButtonElement>(null);
  const closing = React.useRef(false);

  const place = React.useCallback(() => {
    const rect = slot.current?.getBoundingClientRect();
    if (!rect) return;
    Object.assign(frame.style, {
      position: "fixed",
      left: "0",
      top: "0",
      zIndex: "1001",
      transform: onto(rect),
      borderRadius: `${(24 * DESIGN) / rect.width}px`,
    });
  }, [frame]);

  // Between the tile and the slot by transform alone, so the frame never lays out again.
  const zoom = React.useCallback(
    (reverse: boolean) => {
      for (const node of [frame, panel.current, backdrop.current])
        node?.getAnimations().forEach((animation) => animation.cancel());
      const a = tile.getBoundingClientRect();
      const b = slot.current!.getBoundingClientRect();
      const options = { duration: ZOOM, easing: EASE, fill: "both" as const };
      const order = <T,>(k: T[]) => (reverse ? [...k].reverse() : k);
      backdrop.current?.animate(
        order([{ opacity: 0 }, { opacity: 1 }]),
        options,
      );
      panel.current?.animate(
        order([
          { opacity: 0, transform: "translateY(12px)" },
          { opacity: 1, transform: "none" },
        ]),
        {
          ...options,
          delay: reverse ? 0 : ZOOM / 3,
          duration: reverse ? ZOOM / 2 : ZOOM,
        },
      );
      const flight = frame.animate(
        order([
          {
            transform: onto(a),
            borderRadius: `${(16 * DESIGN) / a.width}px`,
          },
          {
            transform: onto(b),
            borderRadius: `${(24 * DESIGN) / b.width}px`,
          },
        ]),
        options,
      );
      // Off the compositor once it lands, or the text stays rastered at the size it set out from.
      if (!reverse)
        flight.finished.then(
          () => flight.cancel(),
          () => {},
        );
      return flight.finished;
    },
    [tile, frame],
  );

  React.useLayoutEffect(() => {
    place();
    zoom(false);
    close.current?.focus({ preventScroll: true });
    const onResize = () => {
      if (!closing.current) place();
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [place, zoom]);

  /** Back in the grid, at once. */
  const land = React.useCallback(() => {
    frame.getAnimations().forEach((animation) => animation.cancel());
    for (const property of LIFTED) frame.style.removeProperty(property);
    onClose();
  }, [frame, onClose]);

  const dismiss = React.useCallback(async () => {
    if (closing.current) return;
    closing.current = true;
    await zoom(true).catch(() => {});
    land();
  }, [zoom, land]);

  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismiss();
    };
    // The scrollbar's width back as padding, or the page widens under the zoom.
    const { body } = document;
    const gutter = window.innerWidth - document.documentElement.clientWidth;
    const { overflow, paddingRight } = body.style;
    body.style.overflow = "hidden";
    body.style.paddingRight = `${gutter}px`;
    window.addEventListener("keydown", onKey);
    return () => {
      body.style.overflow = overflow;
      body.style.paddingRight = paddingRight;
      window.removeEventListener("keydown", onKey);
    };
  }, [dismiss]);

  return createPortal(
    <div
      className={styles.zoom}
      role="dialog"
      aria-modal="true"
      aria-label={example.title}
    >
      <div ref={backdrop} className={styles.backdrop} onClick={dismiss} />
      <div className={styles.zoomBody}>
        {/* Holds the place the lifted frame flies to. */}
        <div ref={slot} className={styles.zoomFrame} />
        <div ref={panel} className={styles.panel}>
          <div className={styles.panelHead}>
            <h3 className={styles.panelTitle}>{example.title}</h3>
            <button
              ref={close}
              type="button"
              className={styles.close}
              onClick={dismiss}
            >
              Close
            </button>
          </div>
          <div className={styles.panelPlugins}>
            {example.plugins.map((name) => (
              <a
                key={name}
                href={`#${name}`}
                className={styles.chip}
                onClick={land}
              >
                {name}()
              </a>
            ))}
          </div>
          <div className={styles.code}>
            <CodeBlock code={example.code} />
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export const Showcase = () => {
  const [open, setOpen] = React.useState<{
    example: Example;
    tile: HTMLElement;
    frame: HTMLElement;
  } | null>(null);

  const onClose = React.useCallback(() => {
    open?.tile.focus({ preventScroll: true });
    setOpen(null);
  }, [open]);

  return (
    <section className={styles.showcase} aria-label="Examples">
      <div className={styles.grid}>
        {EXAMPLES.map((example) => (
          <Tile
            key={example.id}
            example={example}
            open={open?.example === example}
            paused={!!open && open.example !== example}
            onOpen={(tile, frame) => setOpen({ example, tile, frame })}
          />
        ))}
      </div>
      {open && (
        <Zoom
          key={open.example.id}
          example={open.example}
          tile={open.tile}
          frame={open.frame}
          onClose={onClose}
        />
      )}
    </section>
  );
};
