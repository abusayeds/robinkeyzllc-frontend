import { redirect } from "next/navigation";
import SettingsPage from "@/components/settings/SettingsPage";
import SubmitTicketPage from "@/components/support/SubmitTicketPage";
import SuggestionsPage from "@/components/support/SuggestionsPage";
import { SETTINGS_TAB_IDS, type SettingsTab } from "@/lib/settings-tabs";

export default async function Page({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}) {
  const { slug } = await params;

  // /settings on its own opens the profile tab.
  if (!slug?.length) redirect("/settings/profile");

  // V6 (page 42): the support pages.
  if (slug.length === 1 && slug[0] === "ticket") return <SubmitTicketPage />;
  if (slug.length === 1 && slug[0] === "suggestions")
    return <SuggestionsPage />;

  const tab = slug[0] as SettingsTab;
  if (slug.length > 1 || !SETTINGS_TAB_IDS.includes(tab)) {
    redirect("/settings/profile");
  }

  return <SettingsPage tab={tab} />;
}
