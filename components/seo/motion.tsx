"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** CSS animations inside an element (its illustration), excluding transitions and script-driven entrances. */
function artIn(el: Element) {
  return el.getAnimations({ subtree: true }).filter((a) => a instanceof CSSAnimation);
}

function play(animations: Animation[]) {
  for (const a of animations) if (a.playState === "paused") a.play();
}

/**
 * Springs each direct child in as it scrolls into view and holds the child's CSS
 * animations until then. Children already on screen are left alone, so nothing flashes on
 * hydration and the page is complete without JS. Looping art pauses while off screen.
 * `replay` restarts a child's art on hover or focus.
 */
export function Reveal({ replay = false, ...props }: React.ComponentProps<"div"> & { replay?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const children = [...root.children];
    const waiting = new Map<Element, Animation>();
    const listeners = new AbortController();

    for (const child of children) {
      if (child.getBoundingClientRect().top >= innerHeight) {
        const entrance = child.animate([{ opacity: 0, transform: "translateY(24px)" }, { opacity: 1, transform: "none" }], {
          duration: 700,
          fill: "backwards",
          easing: getComputedStyle(root).getPropertyValue("--ease-spring") || "ease-out",
        });
        entrance.pause();
        waiting.set(child, entrance);
        for (const a of artIn(child)) {
          a.pause();
          a.currentTime = 0;
        }
      }
      if (replay) {
        const restart = () => {
          if (waiting.has(child)) return;
          for (const a of artIn(child)) {
            const effect = a.effect as KeyframeEffect;
            // Leave loops running, and never replay the entrance of the card itself.
            if (effect.getTiming().iterations === Infinity || effect.target === child) continue;
            a.currentTime = 0;
            a.play();
          }
        };
        child.addEventListener("pointerenter", restart, { signal: listeners.signal });
        child.addEventListener("focusin", restart, { signal: listeners.signal });
      }
    }

    const observer = new IntersectionObserver((entries) => {
      let order = 0;
      for (const { target, isIntersecting } of entries) {
        const entrance = waiting.get(target);
        if (!isIntersecting) {
          if (!entrance) for (const a of artIn(target)) if (a.effect?.getTiming().iterations === Infinity) a.pause();
          continue;
        }
        if (entrance) {
          waiting.delete(target);
          entrance.effect?.updateTiming({ delay: order++ * 70 });
          entrance.play();
        }
        play(artIn(target));
      }
    });
    children.forEach((child) => observer.observe(child));

    return () => {
      observer.disconnect();
      listeners.abort();
      waiting.forEach((entrance) => entrance.cancel());
      children.forEach((child) => play(artIn(child)));
    };
  }, [replay]);

  return <div ref={ref} data-reveal="" {...props} />;
}

/**
 * A row of links or buttons sharing one highlight. It rests on the child marked
 * `data-active="true"` and follows the hovered or focused `data-pill` child. The leading edge
 * moves faster than the trailing one, so it stretches in the direction of travel.
 */
export function PillTrack({ active, className, children, ...props }: React.ComponentProps<"div"> & { active: string | null }) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ left: number; right: number; forward: boolean } | null>(null);

  const moveTo = useCallback((el: HTMLElement | null | undefined) => {
    const track = ref.current;
    if (!track) return;
    if (!el) return setBox(null);
    const left = el.offsetLeft;
    const right = track.clientWidth - left - el.offsetWidth;
    setBox((prev) => (prev?.left === left && prev.right === right ? prev : { left, right, forward: !prev || left >= prev.left }));
  }, []);
  const rest = useCallback(() => moveTo(ref.current?.querySelector<HTMLElement>('[data-active="true"]')), [moveTo]);

  useEffect(() => {
    // Fires once on observe (initial placement) and again on resize or font swap.
    const observer = new ResizeObserver(rest);
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [rest, active]);

  const follow = (event: { target: EventTarget }) => {
    const el = (event.target as Element).closest<HTMLElement>("[data-pill]");
    if (el) moveTo(el);
  };

  return (
    <div ref={ref} className={cn("relative isolate flex items-center", className)} onPointerOver={follow} onPointerLeave={rest} onFocus={follow} onBlur={rest} {...props}>
      <span
        aria-hidden
        className="absolute inset-y-1 -z-10 rounded-full bg-primary/12"
        style={
          box
            ? {
                left: box.left,
                right: box.right,
                transition: `left ${box.forward ? 520 : 300}ms var(--ease-spring), right ${box.forward ? 300 : 520}ms var(--ease-spring)`,
              }
            : { display: "none" }
        }
      />
      {children}
    </div>
  );
}
