"use client";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { DataTableSkeleton } from "@/components/ui/data-table-skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
    LearningPageHeader,
    LearningSurface,
    Panel,
} from "@/components/learning/learning-surface";
import { OpsList, OpsPager, ResultCount, type OpsColumn } from "@/components/learning/ops-list";
import { StatusPill } from "@/components/learning/status-pill";
import { sentenceCaseEnum } from "@/components/learning/format";
import { useUsers } from "@/features/users/hooks/use-users";
import type { User } from "@/features/users/types";
import { ROLE_OPTIONS, roleLabel } from "@/lib/roles";
import { UserDetailsDialog } from "@/features/users/components/user-details-dialog";
import { EditUserDialog } from "@/features/users/components/edit-user-dialog";
import { useDebounce } from "@/hooks/use-debounce";

function displayName(user: User) {
    if (!user.firstName && !user.lastName) return "N/A";
    return `${user.firstName || ""} ${user.lastName || ""}`.trim();
}

export default function AdminUserManagementPage() {
    const [mounted, setMounted] = useState(false);
    const [search, setSearch] = useState("");
    const debouncedSearch = useDebounce(search, 500);
    const [roleFilter, setRoleFilter] = useState<string>("all");
    const [page, setPage] = useState(1);
    const limit = 20;
    const [viewingUser, setViewingUser] = useState<User | null>(null);
    const [editingUser, setEditingUser] = useState<User | null>(null);
    const [isEditOpen, setIsEditOpen] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    const { data: usersData, isLoading, isFetching } = useUsers({
        enabled: true,
        filters: {
            search: debouncedSearch || undefined,
            role: roleFilter === "all" ? undefined : roleFilter,
            page,
            limit,
        },
    });

    const handleEditClick = (user: User) => {
        setEditingUser(user);
        setIsEditOpen(true);
    };
    const handleRoleChange = (value: string) => {
        setRoleFilter(value);
        setPage(1);
    };

    const usersArray: User[] = Array.isArray(usersData)
        ? usersData
        : (usersData as any)?.data || [];
    const totalPages = (usersData as any)?.pagination?.totalPages || 1;
    const currentPage = (usersData as any)?.pagination?.page || 1;
    const total = (usersData as any)?.pagination?.total;

    const columns: OpsColumn<User>[] = [
        {
            key: "user",
            header: "User",
            primary: true,
            // Name over email in one column, so the table fits without scrolling sideways.
            cell: (user) => (
                <span className="flex min-w-0 flex-col">
                    <span className="font-medium text-[var(--ls-ink)]">{displayName(user)}</span>
                    <span className="max-w-[12.5rem] truncate text-xs font-normal text-[var(--ls-ink-quiet)] min-[1440px]:max-w-[17rem]" title={user.email}>{user.email}</span>
                </span>
            ),
        },
        { key: "accountId", header: "Account ID", nowrap: true, cell: (user) => <span className="font-mono text-xs">{user.publicId ?? "—"}</span> },
        {
            key: "plan",
            header: "Plan",
            nowrap: true,
            cell: (user) =>
                user.plan ? (
                    <span className="inline-flex flex-col whitespace-nowrap">
                        <span className="inline-flex w-fit items-center rounded-full border border-[var(--ls-accent)] bg-[var(--ls-accent-tint)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ls-accent-ink)]">{user.plan.name}</span>
                        <span className="mt-0.5 text-[11px] text-[var(--ls-ink-quiet)]" title={`Member since ${new Date(user.plan.since).toLocaleDateString(undefined, { dateStyle: "long" })}`}>
                            {new Date(user.plan.since).toLocaleDateString(undefined, { month: "short", year: "numeric" })}
                            {user.plan.upgrades > 0 ? " · upgraded" : ""}
                        </span>
                    </span>
                ) : (
                    <span className="text-xs text-[var(--ls-ink-quiet)]">No plan</span>
                ),
        },
        {
            key: "role",
            header: "Role",
            badge: true,
            nowrap: true,
            cell: (user) => {
                const tone = user.role === "PLATFORM_ADMIN" ? "accent"
                    : user.role === "CONTENT_ADMIN" ? "neutral"
                    : user.role === "INSTRUCTOR" ? "ok"
                    : user.role === "CORPORATE_ADMIN" ? "neutral"
                    : "neutral";
                return <StatusPill tone={tone}>{roleLabel(user.role)}</StatusPill>;
            },
        },
        {
            key: "created",
            header: "Created",
            numeric: true,
            nowrap: true,
            cell: (user) => (user.createdAt ? new Date(user.createdAt).toLocaleDateString() : "N/A"),
        },
    ];

    return (
        <LearningSurface width="wide">
            <LearningPageHeader
                title="User management"
                description="Manage all platform users, roles, and permissions."
            />

            <div className="space-y-4">
                <Panel className="p-4">
                    <div className="grid gap-3 md:grid-cols-2">
                        <div className="relative">
                            <Search
                                aria-hidden="true"
                                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ls-ink-quiet)]"
                            />
                            <Input
                                aria-label="Search users"
                                placeholder="Search users..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="h-9 pl-8 text-sm"
                            />
                        </div>
                        {mounted ? (
                            <Select value={roleFilter} onValueChange={handleRoleChange}>
                                <SelectTrigger
                                    aria-label="Filter users by role"
                                    className="h-9 w-full text-sm md:w-[200px]"
                                >
                                    <SelectValue placeholder="All roles" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All roles</SelectItem>
                                    {ROLE_OPTIONS.map((option) => (
                                        <SelectItem key={option.value} value={option.value}>
                                            {option.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        ) : (
                            <Skeleton className="h-9 w-full md:w-[200px]" />
                        )}
                    </div>
                </Panel>

                <ResultCount
                    isLoading={isLoading}
                    total={total}
                    shown={usersArray.length}
                    noun="user"
                />

                {isLoading && !isFetching ? (
                    <DataTableSkeleton columnCount={6} rowCount={10} />
                ) : usersArray.length === 0 ? (
                    <Panel>
                        <EmptyState
                            title="No users found"
                            description="Users will appear here once they register."
                            illustration="/illustrations/engineering_team.svg"
                        />
                    </Panel>
                ) : (
                    <OpsList
                        caption={`Platform users, page ${currentPage} of ${totalPages}`}
                        columns={columns}
                        fit
                        breakpoint="xl"
                        rows={usersArray}
                        getRowKey={(user) => user.id}
                        isFetching={isFetching}
                        renderActions={(user) => (
                            <div className="flex gap-2"><Button variant="outline" size="sm" className="px-2.5" onClick={() => setViewingUser(user)} aria-label={`View details for ${displayName(user)}`}>Details</Button><Button
                                variant="outline"
                                size="sm"
                                className="w-full px-2.5 sm:w-auto"
                                onClick={() => handleEditClick(user)}
                            >
                                Edit
                                <span className="sr-only"> {displayName(user)}</span>
                            </Button></div>
                        )}
                        footer={
                            <OpsPager
                                currentPage={currentPage}
                                totalPages={totalPages}
                                onPageChange={setPage}
                                disabled={isFetching}
                            />
                        }
                    />
                )}

                <UserDetailsDialog user={viewingUser} onClose={() => setViewingUser(null)} />
                <EditUserDialog open={isEditOpen} onOpenChange={setIsEditOpen} user={editingUser} />
            </div>
        </LearningSurface>
    );
}
