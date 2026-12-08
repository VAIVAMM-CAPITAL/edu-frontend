"use client";

import Link from "next/link";
import { useTheme } from "next-themes";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronsUpDown, LogOut, Moon, Sun, type LucideIcon } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAuthStore } from "@/lib/store/auth-store";
import { PlanMemberBadge } from "@/features/plans/components/membership-card";
import { shellStyles as styles } from "./app-shell";

export function useSignOut() {
    const logout = useAuthStore((state) => state.logout);
    const queryClient = useQueryClient();
    return async () => {
        await logout();
        queryClient.clear();
        window.location.href = "/login";
    };
}

export function accountName(user: { firstName?: string | null; lastName?: string | null; email?: string } | null) {
    return [user?.firstName, user?.lastName].filter(Boolean).join(" ") || user?.email || "Account";
}

export function AccountMenu({ links, children, showPlan = false, chevron = "updown" }: {
    links: { label: string; href: string; icon: LucideIcon }[];
    children?: React.ReactNode;
    showPlan?: boolean;
    chevron?: "updown" | "down";
}) {
    const user = useAuthStore((state) => state.user);
    const { resolvedTheme, setTheme } = useTheme();
    const signOut = useSignOut();
    if (!user) return null;
    const name = accountName(user);
    const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
    const dark = resolvedTheme === "dark";
    const Chevron = chevron === "down" ? ChevronDown : ChevronsUpDown;
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button type="button" data-tour="account" aria-label="Open account menu" className={styles.account}>
                    <span className={styles.avatar} aria-hidden="true">{initials}</span>
                    <span className={styles.accountName}>{name}</span>
                    <Chevron aria-hidden="true" />
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-64 max-w-[calc(100vw-2rem)]" align="end" forceMount>
                <DropdownMenuLabel className="space-y-1 font-normal">
                    <p className="text-sm font-medium leading-tight">{name}</p>
                    <p className="break-all text-xs leading-snug text-muted-foreground">{user.email}</p>
                    {user.publicId ? <p className="font-mono text-[11px] text-muted-foreground">Account ID {user.publicId}</p> : null}
                    {showPlan ? <PlanMemberBadge className="mt-1 w-fit" /> : null}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {links.map(({ label, href, icon: Icon }) => (
                    <DropdownMenuItem key={href} asChild><Link href={href} className="cursor-pointer"><Icon className="mr-2 h-4 w-4" aria-hidden="true" />{label}</Link></DropdownMenuItem>
                ))}
                {children}
                <DropdownMenuItem onSelect={() => setTheme(dark ? "light" : "dark")}>{dark ? <Sun className="mr-2 h-4 w-4" aria-hidden="true" /> : <Moon className="mr-2 h-4 w-4" aria-hidden="true" />}{dark ? "Light mode" : "Dark mode"}</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => void signOut()} className="text-destructive focus:text-destructive dark:text-[#f2a097]"><LogOut className="mr-2 h-4 w-4" aria-hidden="true" />Log out</DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
