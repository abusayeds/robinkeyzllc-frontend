import { baseApi, unwrap } from "../baseApi";
import type { ApiResponse } from "../types";

// Dynamic FA §14: web push, switched on per device.

export type PushStatus = { enabled: boolean; thisDevice: boolean; devices: number };

export const pushApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    pushPublicKey: builder.query<{ publicKey: string | null }, void>({
      query: () => "/push/public-key",
      transformResponse: (r: ApiResponse<{ publicKey: string | null }>) => unwrap(r),
    }),
    pushStatus: builder.query<PushStatus, string | null>({
      query: (endpoint) => ({ url: "/push/status", params: endpoint ? { endpoint } : undefined }),
      transformResponse: (r: ApiResponse<PushStatus>) => unwrap(r),
      providesTags: ["Push"],
    }),
    pushSubscribe: builder.mutation<
      unknown,
      { endpoint: string; keys: { p256dh: string; auth: string }; userAgent?: string }
    >({
      query: (body) => ({ url: "/push/subscriptions", method: "POST", body }),
      invalidatesTags: ["Push"],
    }),
    pushUnsubscribe: builder.mutation<unknown, { endpoint: string }>({
      query: (body) => ({ url: "/push/subscriptions", method: "DELETE", body }),
      invalidatesTags: ["Push"],
    }),
    pushTest: builder.mutation<{ sent: number }, void>({
      query: () => ({ url: "/push/test", method: "POST" }),
      transformResponse: (r: ApiResponse<{ sent: number }>) => unwrap(r),
    }),
  }),
});

export const {
  usePushPublicKeyQuery,
  usePushStatusQuery,
  usePushSubscribeMutation,
  usePushUnsubscribeMutation,
  usePushTestMutation,
} = pushApi;
