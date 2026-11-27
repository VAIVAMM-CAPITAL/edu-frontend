"use client";
import { useMemo, useEffect } from "react";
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
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/store/auth-store";

const fullAdminItems = [
  { label: "Dashboard", href: "/admin/dashboard", icon: <LayoutDashboard className="h-4 w-4" /> },
  { label: "Users", href: "/admin/users", icon: <Users className="h-4 w-4" /> },
  { label: "Modules", href: "/admin/courses", icon: <BookOpen className="h-4 w-4" /> },
  { label: "Categories", href: "/admin/categories", icon: <Layers className="h-4 w-4" /> },
  { label: "Enrollments", href: "/admin/enrollments", icon: <Users className="h-4 w-4" /> },
  { label: "Payments", href: "/admin/payments", icon: <CreditCard className="h-4 w-4" /> },
  { label: "Plans", href: "/admin/plans", icon: <Crown className="h-4 w-4" /> },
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
  const router = useRouter();
  const allowed = user?.role === "PLATFORM_ADMIN" || user?.role === "CONTENT_ADMIN";
  useEffect(() => { if (user && !allowed) router.replace("/learner/dashboard"); }, [user, allowed, router]);
  const sidebarItems = useMemo(() => {
    if (user?.role === "CONTENT_ADMIN") return contentAdminItems;
    return fullAdminItems;
  }, [user?.role]);

  if (!allowed) return null;
  return (
    <DashboardLayout showSidebar sidebarItems={sidebarItems} showNavbar={false}>
      {children}
    </DashboardLayout>
  );
}
