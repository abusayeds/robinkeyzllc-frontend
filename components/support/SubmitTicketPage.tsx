"use client";

import { useRef, useState } from "react";
import { FiCheck, FiImage, FiX } from "react-icons/fi";
import { getApiErrorMessage } from "@/lib/store/api/baseApi";
import {
  useUploadFilesMutation,
  validateUploadFile,
} from "@/lib/store/api/endpoints/uploadApi";
import {
  useCreateTicketMutation,
  useMyTicketsQuery,
} from "@/lib/store/api/endpoints/supportApi";
import { uploadedSrc } from "@/lib/uploads";
import TicketImages from "./TicketImages";
import TicketStatusPill from "./TicketStatusPill";

const MAX_IMAGES = 5;
const IMAGE_ACCEPT = ".jpg,.jpeg,.png,.webp,.gif";

const inputCls =
  "w-full rounded-lg border border-brand-border px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand-cta";

const dateText = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

/**
 * V6 (page 42): Submit a ticket. A user reports a bug or a problem, with
 * optional screenshots; the Super Admin sees and manages it.
 */
export default function SubmitTicketPage() {
  const { data: tickets = [], isLoading } = useMyTicketsQuery();
  const [createTicket, { isLoading: sending }] = useCreateTicketMutation();
  const [uploadFiles, { isLoading: uploading }] = useUploadFilesMutation();

  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const addImages = async (files: File[]) => {
    setError(null);
    const room = MAX_IMAGES - images.length;
    if (files.length > room) {
      setError(`Up to ${MAX_IMAGES} images per ticket.`);
      return;
    }
    for (const file of files) {
      const problem = validateUploadFile(file, IMAGE_ACCEPT);
      if (problem) {
        setError(problem);
        return;
      }
    }
    try {
      const uploaded = await uploadFiles(files).unwrap();
      setImages((prev) => [...prev, ...uploaded.map((u) => u.path)]);
    } catch (e) {
      setError(getApiErrorMessage(e, "The images could not be uploaded."));
    }
  };

  const submit = async () => {
    setError(null);
    setSent(false);
    try {
      await createTicket({
        subject: subject.trim(),
        description: description.trim(),
        images,
      }).unwrap();
      setSubject("");
      setDescription("");
      setImages([]);
      setSent(true);
    } catch (e) {
      setError(getApiErrorMessage(e, "The ticket could not be submitted."));
    }
  };

  const canSend =
    subject.trim().length >= 3 &&
    description.trim().length >= 10 &&
    !sending &&
    !uploading;

  return (
    <div className="grid gap-4 pb-12 xl:grid-cols-2">
      <section className="space-y-4 rounded-xl border border-brand-border bg-white p-5 shadow-card">
        <div>
          <h2 className="text-base font-semibold text-brand-dark">
            Submit a ticket
          </h2>
          <p className="text-sm text-brand-muted">
            Report a bug or a problem. Screenshots are optional.
          </p>
        </div>

        {sent ? (
          <div className="flex items-start gap-2 rounded-lg bg-brand-cta/10 px-3 py-2 text-sm text-brand-cta-dark">
            <FiCheck className="mt-0.5 h-4 w-4 shrink-0" />
            Ticket submitted. You&rsquo;ll see its status below.
          </div>
        ) : null}
        {error ? (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
            {error}
          </p>
        ) : null}

        <label className="block space-y-1">
          <span className="text-xs font-semibold text-brand-dark">Subject</span>
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            maxLength={150}
            placeholder="What went wrong?"
            className={inputCls}
          />
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-semibold text-brand-dark">
            Description
          </span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={5000}
            rows={6}
            placeholder="What happened, where, and what you expected instead."
            className={inputCls}
          />
        </label>

        <div className="space-y-2">
          <span className="text-xs font-semibold text-brand-dark">
            Images (optional, up to {MAX_IMAGES})
          </span>
          <div className="flex flex-wrap gap-2">
            {images.map((path) => (
              <div
                key={path}
                className="relative h-20 w-20 overflow-hidden rounded-lg border border-brand-border"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={uploadedSrc(path)}
                  alt="Attachment"
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  aria-label="Remove image"
                  onClick={() =>
                    setImages((prev) => prev.filter((p) => p !== path))
                  }
                  className="absolute right-1 top-1 rounded-full bg-black/60 p-0.5 text-white"
                >
                  <FiX className="h-3 w-3" />
                </button>
              </div>
            ))}
            {images.length < MAX_IMAGES ? (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-brand-border text-[11px] font-semibold text-brand-muted transition hover:border-brand-cta/50 disabled:opacity-50"
              >
                <FiImage className="h-5 w-5" />
                {uploading ? "Uploading…" : "Add"}
              </button>
            ) : null}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept={IMAGE_ACCEPT}
            multiple
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              if (files.length) void addImages(files);
              e.target.value = "";
            }}
          />
        </div>

        <button
          type="button"
          onClick={() => void submit()}
          disabled={!canSend}
          className="rounded-lg bg-brand-cta px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-cta-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {sending ? "Submitting…" : "Submit ticket"}
        </button>
      </section>

      <section className="space-y-3 rounded-xl border border-brand-border bg-white p-5 shadow-card">
        <h2 className="text-base font-semibold text-brand-dark">
          Your tickets
        </h2>
        {isLoading ? (
          <p className="text-sm text-brand-muted">Loading…</p>
        ) : tickets.length === 0 ? (
          <p className="text-sm text-brand-muted">
            You haven&rsquo;t submitted a ticket yet.
          </p>
        ) : (
          <ul className="divide-y divide-brand-border">
            {tickets.map((t) => (
              <li key={t.id} className="space-y-2 py-3" data-testid="my-ticket">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-brand-dark">
                    {t.subject}
                  </p>
                  <TicketStatusPill status={t.status} />
                </div>
                <p className="text-xs text-brand-muted">
                  #{t.id} · {dateText(t.createdAt)}
                </p>
                <p className="whitespace-pre-line text-sm text-brand-dark">
                  {t.description}
                </p>
                <TicketImages images={t.images} />
                {t.adminNote ? (
                  <p className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-dark">
                    <span className="font-semibold">Reply from Avora: </span>
                    {t.adminNote}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
