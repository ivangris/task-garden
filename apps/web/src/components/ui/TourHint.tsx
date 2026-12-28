import { type ReactNode, useId, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import "./TourHint.css";

interface Hint {
  target: string;
  step: number;
  total: number;
  message: ReactNode;
  next?: () => void;
  label?: string;
  dismiss: () => void;
}

// A non-modal guide: the highlighted control stays interactive, including by keyboard.
export function TourHint({ target, step, total, message, next, label, dismiss }: Hint) {
  const ref = useRef<HTMLElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    const hint = ref.current!;
    const anchor = document.querySelector<HTMLElement>(target);
    if (!anchor) return;
    const description = anchor.getAttribute("aria-describedby");
    anchor.setAttribute("aria-describedby", [description, id].filter(Boolean).join(" "));
    anchor.dataset.coached = "";
    const place = () => {
      const box = anchor.getBoundingClientRect();
      const { offsetWidth: w, offsetHeight: h } = hint;
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      const row = anchor.closest("[data-guide-row]")?.getBoundingClientRect();
      const edge = row?.right ?? box.right;
      const right = innerWidth - edge > w + 32;
      const below = box.top < h + 24 || (innerHeight - box.bottom > h + 24 && !row);
      const left = right ? edge + 18 : Math.max(12, Math.min(innerWidth - w - 12, x - w / 2));
      const top = right ? Math.max(10, Math.min(innerHeight - h - 10, y - h / 2))
        : below ? box.bottom + 16 : box.top - h - 16;
      hint.dataset.side = right ? "right" : below ? "below" : "above";
      hint.style.left = left + "px";
      hint.style.top = top + "px";
      const arrow = right ? y - top : x - left;
      hint.style.setProperty("--tip", Math.max(18, Math.min((right ? h : w) - 18, arrow)) + "px");
      hint.style.visibility = box.height && box.bottom > 0 && box.top < innerHeight ? "visible" : "hidden";
    };
    // Don't pull focus or scroll the composer away while the user is typing.
    const rect = anchor.getBoundingClientRect();
    if (rect.top < 10 || rect.bottom > innerHeight - 10) {
      anchor.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
    }
    place();
    const observer = new ResizeObserver(place);
    observer.observe(anchor);
    observer.observe(hint);
    observer.observe(document.body);
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
      delete anchor.dataset.coached;
      if (description) anchor.setAttribute("aria-describedby", description);
      else anchor.removeAttribute("aria-describedby");
    };
  }, [target, id]);

  useLayoutEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) dismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dismiss]);

  return createPortal(
    <aside ref={ref} className="tg-guide" aria-label="Guided tour">
      <div className="tg-guide-head">
        <span>Step {step} of {total}</span>
        <button type="button" aria-label="Close tour" onClick={dismiss}><X size={17} /></button>
      </div>
      <p role="status" id={id}>{message}</p>
      {next && <button type="button" className="tg-guide-next" onClick={next}>{label ?? "Next"}</button>}
    </aside>, document.body,
  );
}
