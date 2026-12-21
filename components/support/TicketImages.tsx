import { uploadedSrc } from "@/lib/uploads";

/** A ticket's screenshots; each opens full size in a new tab. */
export default function TicketImages({ images }: { images: string[] }) {
  if (!images.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {images.map((path) => (
        <a
          key={path}
          href={uploadedSrc(path)}
          target="_blank"
          rel="noreferrer"
          className="block h-20 w-20 overflow-hidden rounded-lg border border-brand-border"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={uploadedSrc(path)}
            alt="Ticket attachment"
            className="h-full w-full object-cover"
          />
        </a>
      ))}
    </div>
  );
}
