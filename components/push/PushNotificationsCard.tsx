"use client";

import { useEffect, useState } from "react";
import {
  usePushPublicKeyQuery,
  usePushStatusQuery,
  usePushSubscribeMutation,
  usePushTestMutation,
  usePushUnsubscribeMutation,
} from "@/lib/store/api/endpoints/pushApi";
import { getApiErrorMessage } from "@/lib/store/api";
import {
  currentSubscription,
  isIos,
  isStandalone,
  pushSupported,
  subscribeThisDevice,
  unsubscribeThisDevice,
} from "./push-client";

/**
 * Push notifications, switched on per device. Every free agency event (agent
 * replies, decisions, offer sheets, deadlines, leaks, signings) is push +
 * in-app; there are no free agency emails.
 */
export default function PushNotificationsCard() {
  const [endpoint, setEndpoint] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { data: key } = usePushPublicKeyQuery();
  const { data: status } = usePushStatusQuery(endpoint, { skip: !ready });
  const [subscribe] = usePushSubscribeMutation();
  const [unsubscribe] = usePushUnsubscribeMutation();
  const [test] = usePushTestMutation();

  useEffect(() => {
    currentSubscription()
      .then((s) => setEndpoint(s?.endpoint ?? null))
      .finally(() => setReady(true));
  }, []);

  const supported = typeof window !== "undefined" && pushSupported();
  const iosNeedsInstall = typeof window !== "undefined" && isIos() && !isStandalone();
  const on = !!endpoint && !!status?.thisDevice;

  const enable = async () => {
    if (!key?.publicKey) return;
    setBusy(true);
    setMessage(null);
    try {
      const sub = await subscribeThisDevice(key.publicKey);
      await subscribe(sub).unwrap();
      setEndpoint(sub.endpoint);
      setMessage("Push notifications are on for this device.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : getApiErrorMessage(e, "Couldn't turn on push notifications."));
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const ep = await unsubscribeThisDevice();
      if (ep) await unsubscribe({ endpoint: ep }).unwrap();
      setEndpoint(null);
      setMessage("Push notifications are off for this device.");
    } catch (e) {
      setMessage(getApiErrorMessage(e, "Couldn't turn off push notifications."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-brand-border bg-white p-6 shadow-card">
      <h2 className="text-base font-semibold text-brand-dark">Push notifications</h2>
      <p className="mt-1 text-sm text-brand-muted">
        Free agency replies, decisions, offer sheets, deadlines and news reach this device even when AVORA is closed.
        Switch it on for each phone or computer you use.
      </p>

      {iosNeedsInstall ? (
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          On iPhone and iPad, add AVORA to your Home Screen first (Share → Add to Home Screen), then open it from there
          and switch push on.
        </p>
      ) : !supported ? (
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          This browser can’t receive push notifications. You’ll still see everything in AVORA’s notifications.
        </p>
      ) : status && !status.enabled ? (
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Push isn’t configured on the server yet.
        </p>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={busy || !ready || !key?.publicKey}
            onClick={() => void (on ? disable() : enable())}
            className={
              on
                ? "rounded-lg border border-brand-border px-3.5 py-2 text-sm font-medium text-brand-dark hover:bg-brand-soft disabled:opacity-50"
                : "rounded-lg bg-brand-cta px-3.5 py-2 text-sm font-semibold text-white hover:bg-brand-cta-dark disabled:opacity-50"
            }
          >
            {on ? "Turn off on this device" : "Turn on for this device"}
          </button>
          {on ? (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void test()
                  .unwrap()
                  .then((r) => setMessage(`Test sent to ${r.sent} device${r.sent === 1 ? "" : "s"}.`))
                  .catch((e) => setMessage(getApiErrorMessage(e, "Couldn't send a test.")))
              }
              className="rounded-lg border border-brand-border px-3.5 py-2 text-sm font-medium text-brand-dark hover:bg-brand-soft disabled:opacity-50"
            >
              Send a test
            </button>
          ) : null}
          {status ? (
            <span className="text-xs text-brand-muted">
              On for {status.devices} device{status.devices === 1 ? "" : "s"}
            </span>
          ) : null}
        </div>
      )}
      {message ? <p className="mt-3 text-sm text-brand-dark">{message}</p> : null}
    </div>
  );
}
