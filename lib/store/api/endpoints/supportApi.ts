import { baseApi, unwrap } from "../baseApi";
import type { ApiResponse } from "../types";

/** V6 (page 42): Submit a ticket and Suggestions. */
export type SupportTicketStatus = "open" | "inProgress" | "resolved";

export const TICKET_STATUS_LABEL: Record<SupportTicketStatus, string> = {
  open: "Open",
  inProgress: "In progress",
  resolved: "Resolved",
};

type SupportUser = { id: number; name: string; email: string };

export type SupportTicket = {
  id: number;
  userId: number;
  subject: string;
  description: string;
  /** Public paths, e.g. /public/files/abc.png. */
  images: string[];
  status: SupportTicketStatus;
  adminNote: string | null;
  createdAt: string;
  updatedAt: string;
  user?: SupportUser;
};

export type Suggestion = {
  id: number;
  userId: number;
  message: string;
  createdAt: string;
  user?: SupportUser;
};

export const supportApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    myTickets: builder.query<SupportTicket[], void>({
      query: () => "/support/tickets/mine",
      transformResponse: (r: ApiResponse<SupportTicket[]>) => unwrap(r),
      providesTags: [{ type: "SupportTickets" as const, id: "MINE" }],
    }),

    createTicket: builder.mutation<
      SupportTicket,
      { subject: string; description: string; images: string[] }
    >({
      query: (body) => ({ url: "/support/tickets", method: "POST", body }),
      transformResponse: (r: ApiResponse<SupportTicket>) => unwrap(r),
      invalidatesTags: [{ type: "SupportTickets" as const, id: "MINE" }],
    }),

    allTickets: builder.query<
      {
        tickets: SupportTicket[];
        counts: Record<SupportTicketStatus, number>;
      },
      SupportTicketStatus | undefined
    >({
      query: (status) =>
        status ? `/support/tickets?status=${status}` : "/support/tickets",
      transformResponse: (
        r: ApiResponse<{
          tickets: SupportTicket[];
          counts: Record<SupportTicketStatus, number>;
        }>,
      ) => unwrap(r),
      providesTags: [{ type: "SupportTickets" as const, id: "ALL" }],
    }),

    updateTicket: builder.mutation<
      SupportTicket,
      { id: number; status?: SupportTicketStatus; adminNote?: string }
    >({
      query: ({ id, ...body }) => ({
        url: `/support/tickets/${id}`,
        method: "PATCH",
        body,
      }),
      transformResponse: (r: ApiResponse<SupportTicket>) => unwrap(r),
      invalidatesTags: [{ type: "SupportTickets" as const, id: "ALL" }],
    }),

    createSuggestion: builder.mutation<Suggestion, { message: string }>({
      query: (body) => ({ url: "/support/suggestions", method: "POST", body }),
      transformResponse: (r: ApiResponse<Suggestion>) => unwrap(r),
      invalidatesTags: ["Suggestions"],
    }),

    allSuggestions: builder.query<Suggestion[], void>({
      query: () => "/support/suggestions",
      transformResponse: (r: ApiResponse<Suggestion[]>) => unwrap(r),
      providesTags: ["Suggestions"],
    }),
  }),
});

export const {
  useMyTicketsQuery,
  useCreateTicketMutation,
  useAllTicketsQuery,
  useUpdateTicketMutation,
  useCreateSuggestionMutation,
  useAllSuggestionsQuery,
} = supportApi;
