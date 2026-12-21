"use client";

import { useState } from "react";
import { FiCheck } from "react-icons/fi";
import { getApiErrorMessage } from "@/lib/store/api/baseApi";
import { useCreateSuggestionMutation } from "@/lib/store/api/endpoints/supportApi";

/** V6 (page 42): Suggestions. Feedback and ideas, read by the Super Admin. */
export default function SuggestionsPage() {
  const [createSuggestion, { isLoading }] = useCreateSuggestionMutation();
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const send = async () => {
    setError(null);
    setSent(false);
    try {
      await createSuggestion({ message: message.trim() }).unwrap();
      setMessage("");
      setSent(true);
    } catch (e) {
      setError(getApiErrorMessage(e, "The suggestion could not be sent."));
    }
  };

  return (
    <div className="pb-12">
      <section className="max-w-2xl space-y-4 rounded-xl border border-brand-border bg-white p-5 shadow-card">
        <div>
          <h2 className="text-base font-semibold text-brand-dark">
            Suggestions
          </h2>
          <p className="text-sm text-brand-muted">
            Send feedback and ideas to the Avora team.
          </p>
        </div>

        {sent ? (
          <div className="flex items-start gap-2 rounded-lg bg-brand-cta/10 px-3 py-2 text-sm text-brand-cta-dark">
            <FiCheck className="mt-0.5 h-4 w-4 shrink-0" />
            Thanks, your suggestion was sent.
          </div>
        ) : null}
        {error ? (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
            {error}
          </p>
        ) : null}

        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={3000}
          rows={7}
          placeholder="Your idea or feedback"
          className="w-full rounded-lg border border-brand-border px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand-cta"
        />

        <button
          type="button"
          onClick={() => void send()}
          disabled={message.trim().length < 5 || isLoading}
          className="rounded-lg bg-brand-cta px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-cta-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? "Sending…" : "Send suggestion"}
        </button>
      </section>
    </div>
  );
}
