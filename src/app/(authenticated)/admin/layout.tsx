"use client";
import { useEffect, useMemo } from "react";
import { usePathname, useRouter } from "next/navigation";
import { PageLoader } from "@/components/ui/page-loader";
import { getDashboardRoute } from "@/features/auth/hooks/use-auth";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import {
  LayoutDashboard,
  Users,
  BookOpen,
  CreditCard,
  BarChart3,
  Shield,
  Settings,
  Tag,
  Layers,
  Pen,
  UserCog,
  Crown,
  Radio,
} from "lucide-react";
import { useAuthStore } from "@/lib/store/auth-store";

const fullAdminItems = [
  { label: "Dashboard", href: "/admin/dashboard", icon: <LayoutDashboard className="h-4 w-4" /> },
  { label: "Users", href: "/admin/users", icon: <Users className="h-4 w-4" /> },
  { label: "Modules", href: "/admin/courses", icon: <BookOpen className="h-4 w-4" /> },
  { label: "Categories", href: "/admin/categories", icon: <Layers className="h-4 w-4" /> },
  { label: "Enrollments", href: "/admin/enrollments", icon: <Users className="h-4 w-4" /> },
  { label: "Payments", href: "/admin/payments", icon: <CreditCard className="h-4 w-4" /> },
  { label: "Plans", href: "/admin/plans", icon: <Crown className="h-4 w-4" /> },
  ...(process.env.NEXT_PUBLIC_LIVE_CLASSES_ENABLED === "true" ? [{ label: "Live Classes", href: "/admin/live-classes", icon: <Radio className="h-4 w-4" /> }] : []),
  { label: "Coupons", href: "/admin/coupons", icon: <Tag className="h-4 w-4" /> },
  { label: "Blog", href: "/admin/blogs", icon: <Pen className="h-4 w-4" /> },
  { label: "Moderation", href: "/admin/moderation", icon: <Shield className="h-4 w-4" /> },
  { label: "Settings", href: "/admin/settings", icon: <Settings className="h-4 w-4" /> },
  { label: "My account", href: "/admin/account", icon: <UserCog className="h-4 w-4" /> },
];

const contentAdminItems = [
  { label: "Blog", href: "/admin/blogs", icon: <Pen className="h-4 w-4" /> },
  { label: "My account", href: "/admin/account", icon: <UserCog className="h-4 w-4" /> },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = useAuthStore((s) => s.user);
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const sidebarItems = useMemo(() => {
    if (user?.role === "CONTENT_ADMIN") return contentAdminItems;
    return fullAdminItems;
  }, [user?.role]);
  // The router already keeps other roles out; this also covers a visit made with only
  // a refresh cookie. The server authorizes every admin call regardless.
  const allowed = !user || user.role === "PLATFORM_ADMIN" || (user.role === "CONTENT_ADMIN" && contentAdminItems.some((item) => pathname === item.href || pathname.startsWith(item.href + "/")));
  useEffect(() => {
    if (user && !allowed) router.replace(getDashboardRoute(user.role));
  }, [user, allowed, router]);
  if (!allowed) return <PageLoader variant="screen" label="Opening your dashboard" />;

  return (
    <DashboardLayout showSidebar sidebarItems={sidebarItems} showNavbar={false}>
      {children}
    </DashboardLayout>
  );
}
