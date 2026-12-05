"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { FiChevronDown } from "react-icons/fi";

/**
 * A card whose body can be folded away behind its header.
 *
 * V5: the client asked for the Contracts page's Team Salary, Exceptions and
 * Trade exceptions sections to be collapsable. Each remembers its own state
 * in this browser under `storageKey`, so a section an owner closed stays
 * closed when he comes back to the page.
 *
 * The state is read after mount rather than during render: localStorage does
 * not exist on the server, and reading it in render would make the two
 * renders disagree.
 */
export default function CollapsibleSection({
  storageKey,
  title,
  subtitle,
  aside,
  defaultOpen = true,
  className,
  bodyClassName,
  children,
}: {
  storageKey: string;
  /** The header's main line. Stays visible when the section is closed. */
  title: ReactNode;
  subtitle?: ReactNode;
  /** Figures on the header's right, shown open or closed. */
  aside?: ReactNode;
  defaultOpen?: boolean;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  const bodyId = useId();
  const key = `avora:collapse:${storageKey}`;
  const [open, setOpen] = useState(defaultOpen);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(key);
      if (saved === "0") setOpen(false);
      if (saved === "1") setOpen(true);
    } catch {
      // Private browsing can refuse storage. The default stands.
    }
  }, [key]);

  const toggle = () => {
    setOpen((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(key, next ? "1" : "0");
      } catch {
        // Nothing to do: the section still toggles for this visit.
      }
      return next;
    });
  };

  return (
    <section
      className={
        className ??
        "rounded-xl border border-brand-border bg-white shadow-card"
      }
    >
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-controls={bodyId}
          className="group flex min-w-0 flex-1 items-start gap-2 text-left"
        >
          <FiChevronDown
            aria-hidden
            className={`mt-0.5 h-4 w-4 shrink-0 text-brand-muted transition-transform group-hover:text-brand-dark ${
              open ? "" : "-rotate-90"
            }`}
          />
          <span className="min-w-0">
            <span className="block">{title}</span>
            {subtitle && open ? (
              <span className="mt-0.5 block text-[11px] text-brand-muted">
                {subtitle}
              </span>
            ) : null}
          </span>
        </button>
        {aside ? <div className="shrink-0">{aside}</div> : null}
      </div>

      {open ? (
        <div id={bodyId} className={bodyClassName ?? "px-4 pb-4"}>
          {children}
        </div>
      ) : null}
    </section>
  );
}
