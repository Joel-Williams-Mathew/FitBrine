import { Outlet } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { MobileNav } from "./MobileNav";
import { AssistantFab } from "./AssistantFab";
import { RankPromotionOverlay } from "@/components/hunter/RankPromotionOverlay";
import { OfflineBanner } from "@/components/system/OfflineBanner";
import { PwaInstallPrompt } from "@/components/system/PwaInstallPrompt";

export function AppShell() {
  return (
    <div className="min-h-screen">
      <Sidebar />
      <div className="min-h-screen lg:pl-[248px]">
        <Topbar />
        <OfflineBanner />
        <main className="mx-auto w-full max-w-[1500px] px-4 pb-28 pt-5 sm:px-6 sm:pt-6 lg:px-8 lg:pb-12">
          <Outlet />
        </main>
      </div>
      <MobileNav />
      <AssistantFab />
      <RankPromotionOverlay />
      <PwaInstallPrompt />
    </div>
  );
}
