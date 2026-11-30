"use client";
import { ReactNode } from "react";
import { Navbar } from "./navbar";
import { Footer } from "./footer";
import { ModernSidebar } from "./modern-sidebar";
import { cn } from "@/lib/utils";
import { SidebarProvider, useSidebar } from "@/components/ui/sidebar-provider";
interface SidebarItem {
    label: string;
    href: string;
    icon?: ReactNode;
    badge?: string | number;
}
interface DashboardLayoutProps {
    children: ReactNode;
    showNavbar?: boolean;
    showFooter?: boolean;
    showSidebar?: boolean;
    customNavbar?: ReactNode;
    customFooter?: ReactNode;
    sidebarItems?: SidebarItem[];
}
function DashboardLayoutContent({ children, showNavbar = true, customNavbar, customFooter, showFooter = false, showSidebar = false, sidebarItems = [], }: DashboardLayoutProps) {
    const { collapsed } = useSidebar();
    return (<div className="min-h-screen bg-background flex flex-col">
      {showNavbar && (customNavbar || <Navbar />)}
      <div className={cn("flex flex-1", showNavbar && "pt-16 sm:pt-20")}>
        {showSidebar && <ModernSidebar items={sidebarItems} belowNavbar={showNavbar}/>}
        <main id="main-content" className={cn("min-w-0 flex-1 transition-all duration-300 overflow-x-clip", !showSidebar && "w-full max-w-full", showSidebar && (collapsed ? "lg:ml-20" : "lg:ml-64"), showSidebar && !showNavbar && "pt-14 sm:pt-16 lg:pt-0")}>
          <div className="w-full max-w-full">{children}</div>
        </main>
      </div>
      {/* Above floating page overlays such as tooltips (z-40), below the header (z-50). */}
      {showFooter && <div className="relative z-[45]">{customFooter || <Footer />}</div>}
    </div>);
}
export function DashboardLayout(props: DashboardLayoutProps) {
    return (<SidebarProvider>
      <DashboardLayoutContent {...props}/>
    </SidebarProvider>);
}
