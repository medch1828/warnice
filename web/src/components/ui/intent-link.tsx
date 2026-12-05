"use client";

export type QuoteIntent = { kind: "QUOTE" | "AUDIT" | "VISIT" | "INSTALL"; planSlug?: "purchase" | "care" };
export const INTENT_EVENT = "warnice:quote-intent";

/** Scrolls to the quote form and tells it what the visitor asked for. */
export function IntentLink({
  intent,
  className,
  children,
}: {
  intent: QuoteIntent;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href="#contact"
      className={className}
      onClick={() => window.dispatchEvent(new CustomEvent<QuoteIntent>(INTENT_EVENT, { detail: intent }))}
    >
      {children}
    </a>
  );
}
