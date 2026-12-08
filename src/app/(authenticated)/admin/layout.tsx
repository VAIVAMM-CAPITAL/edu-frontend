"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { PageLoader } from "@/components/ui/page-loader";
import { getDashboardRoute } from "@/features/auth/hooks/use-auth";
import { AdminShell, contentAdminPaths } from "@/components/app-shell/admin-shell";
import { useAuthStore } from "@/lib/store/auth-store";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const pathname = usePathname() ?? "";
  const router = useRouter();
  // The router already keeps other roles out; this also covers a visit made with only
  // a refresh cookie. The server authorizes every admin call regardless.
  const allowed = !user || user.role === "PLATFORM_ADMIN" || (user.role === "CONTENT_ADMIN" && contentAdminPaths.some((href) => pathname === href || pathname.startsWith(href + "/")));
  useEffect(() => {
    if (user && !allowed) router.replace(getDashboardRoute(user.role));
  }, [user, allowed, router]);
  if (!allowed) return <PageLoader variant="screen" label="Opening your dashboard" />;

  return <AdminShell>{children}</AdminShell>;
}
