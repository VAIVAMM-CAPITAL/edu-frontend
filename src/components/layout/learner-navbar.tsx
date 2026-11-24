"use client";
import { LEARNER_TOUR_EVENT } from "@/features/onboarding/learner-tour-state";
import { LearnerTour } from "@/features/onboarding/learner-tour";
import { CartLink } from "@/components/commerce/cart-link";
import { BrandLogo } from "@/components/brand/brand-logo";
import { MobileNavDrawer } from "./mobile-nav-drawer";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ModeToggle } from "@/components/theme-toggle";
import { useAuthStore } from "@/lib/store/auth-store";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger, } from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { CircleHelp, LogOut, TrendingUp, BookOpen, ArrowLeft, Settings, Award, Receipt, Compass, Globe, } from "lucide-react";
import { LEARNER_NAV } from "@/config/site-nav";
import { PlanMemberBadge } from "@/features/plans/components/membership-card";
import { useQueryClient } from "@tanstack/react-query";
export function LearnerNavbar() {
    const router = useRouter();
    const pathname = usePathname();
    const { user, logout } = useAuthStore();
    const queryClient = useQueryClient();
    const handleLogout = async () => {
        await logout();
        queryClient.clear();
        if (typeof window !== 'undefined') {
            window.location.href = '/login';
        }
    };
    const getUserInitials = () => {
        if (!user)
            return "L";
        const firstName = user.firstName || "";
        const lastName = user.lastName || "";
        if (firstName && lastName) {
            return `${firstName[0]}${lastName[0]}`.toUpperCase();
        }
        return user.email ? user.email[0].toUpperCase() : "L";
    };
    const icons: Record<string, typeof TrendingUp> = { dashboard: TrendingUp, learning: BookOpen, browse: Compass, certificates: Award };
    const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");
    const drawerItems = [
        ...LEARNER_NAV.map((item) => ({ href: item.href, label: item.label, icon: icons[item.tour] ?? BookOpen })),
        { href: "/learner/payments", label: "My payments", icon: Receipt },
        { href: "/learner/settings", label: "Settings", icon: Settings },
        { href: "/", label: "Phantom King website", icon: Globe },
    ];
    // Same bar as the public site (logo, height, width, pill links), with the learner's own links.
    return (<header className="fixed inset-x-0 top-0 z-50 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 shrink-0 items-center gap-2 sm:gap-3">
          <span data-tour="mobile-menu" className="md:hidden"><MobileNavDrawer items={drawerItems} title={<BrandLogo size="sm"/>}/></span>
          {pathname.split("/").length > 3 && (<Button variant="ghost" size="sm" className="hidden items-center gap-1 text-muted-foreground hover:text-foreground xl:flex" onClick={() => router.back()}>
              <ArrowLeft className="h-4 w-4"/>
              <span>Back</span>
            </Button>)}
          <Link href="/learner/dashboard" aria-label="Phantom King, my dashboard" className="inline-flex shrink-0 items-center">
            <BrandLogo collapseOnMobile priority/>
          </Link>
        </div>

        <nav aria-label="Learning" className="hidden min-w-0 flex-1 items-center justify-center gap-0.5 md:flex xl:gap-1">
          {LEARNER_NAV.map((item) => (<Button key={item.href} asChild variant="ghost" size="sm" className={cn("rounded-full px-3 text-[13px] font-medium xl:px-4", item.wideOnly && "hidden lg:inline-flex", isActive(item.href)
                ? "bg-primary/10 text-primary hover:bg-primary/15"
                : "text-muted-foreground hover:bg-muted/60 hover:text-foreground")}>
              <Link href={item.href} data-tour={item.tour} aria-current={isActive(item.href) ? "page" : undefined}>{item.label}</Link>
            </Button>))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <PlanMemberBadge className="hidden xl:inline-flex" />
          <span data-tour="cart"><CartLink className="h-9 rounded-full" /></span>
          <LearnerTour />
          <ModeToggle className="h-9 w-9 rounded-full" />

          {user && (<DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" data-tour="account" aria-label="Open account menu" className="relative h-10 w-10 rounded-full p-0 hover:bg-muted/50">
                  <Avatar className="h-9 w-9 border-2 border-primary/20">
                    <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                      {getUserInitials()}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-64" align="end" forceMount>
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium leading-none">
                      {[user.firstName, user.lastName].filter(Boolean).join(" ") || "Learner"}
                    </p>
                    <p className="text-xs leading-none text-muted-foreground">{user.email}</p>
                    {user.publicId && (<p className="font-mono text-[11px] leading-none text-muted-foreground">Account ID {user.publicId}</p>)}
                    <PlanMemberBadge className="mt-1 w-fit" />
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {LEARNER_NAV.map((item) => {
                    const Icon = icons[item.tour] ?? BookOpen;
                    return (<DropdownMenuItem key={item.href} asChild>
                      <Link href={item.href} className="cursor-pointer">
                        <Icon className="mr-2 h-4 w-4"/>
                        <span>{item.label === "Certificates" ? "My certificates" : item.label}</span>
                      </Link>
                    </DropdownMenuItem>);
                })}
                <DropdownMenuItem asChild>
                  <Link href="/learner/payments" className="cursor-pointer">
                    <Receipt className="mr-2 h-4 w-4"/>
                    <span>My payments</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/learner/settings" className="cursor-pointer">
                    <Settings className="mr-2 h-4 w-4"/>
                    <span>Settings</span>
                  </Link>
                </DropdownMenuItem>
                {user.role === "LEARNER" && !pathname.includes("/watch") && <DropdownMenuItem onSelect={() => window.dispatchEvent(new Event(LEARNER_TOUR_EVENT))}>
                  <CircleHelp className="mr-2 h-4 w-4" aria-hidden="true" /><span>Quick website tour</span>
                </DropdownMenuItem>}
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/" className="cursor-pointer">
                    <Globe className="mr-2 h-4 w-4"/>
                    <span>Phantom King website</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-destructive focus:text-destructive">
                  <LogOut className="mr-2 h-4 w-4"/>
                  <span>Log out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>)}
        </div>
      </div>
    </header>);
}
