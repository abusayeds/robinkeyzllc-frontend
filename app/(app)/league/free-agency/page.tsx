import { Suspense } from "react";
import FreeAgencyPage from "@/components/free-agency/FreeAgencyPage";

// The page reads ?player= (the contracts menu's Re-sign opens the offer form
// for that player), and useSearchParams needs a Suspense boundary or the
// production build fails while prerendering this route.
export default function Page() {
  return (
    <Suspense fallback={null}>
      <FreeAgencyPage />
    </Suspense>
  );
}
