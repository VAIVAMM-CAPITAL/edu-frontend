"use client";
import { useState } from "react";
import { Search, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { DataTableSkeleton } from "@/components/ui/data-table-skeleton";
import {
    LearningPageHeader,
    LearningSurface,
    Panel,
} from "@/components/learning/learning-surface";
import { OpsList, ResultCount, type OpsColumn } from "@/components/learning/ops-list";
import { StatusPill } from "@/components/learning/status-pill";
import { sentenceCaseEnum } from "@/components/learning/format";
import { getQueryGate, QueryStatusPanel } from "@/components/ui/query-status-panel";
import { useMyCompanyUsers } from "@/features/companies/hooks/use-companies";

type UserRow = {
    id: string;
    email: string;
    firstName?: string | null;
    lastName?: string | null;
    role: string;
    emailVerified?: boolean;
    createdAt?: string;
};

function displayName(user: UserRow) {
    if (!user.firstName && !user.lastName) return "N/A";
    return `${user.firstName || ""} ${user.lastName || ""}`.trim();
}

const PAGE_SIZE = 20;

export default function CorporateUserManagementPage() {
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);

    const { data: usersData, status, fetchStatus, isFetching, refetch } = useMyCompanyUsers({
        filters: {
            search: search || undefined,
            page,
            limit: PAGE_SIZE,
        },
    });

    const gate = getQueryGate({ status, fetchStatus, hasData: !!usersData });
    const rows: UserRow[] = usersData?.data ?? [];
    const total: number = usersData?.pagination?.total ?? rows.length;
    const totalPages: number = Math.max(1, usersData?.pagination?.totalPages ?? 1);

    const columns: OpsColumn<UserRow>[] = [
        { key: "name", header: "Name", primary: true, cell: displayName },
        { key: "email", header: "Email", secondary: true, cell: (u) => u.email },
        {
            key: "role",
            header: "Role",
            badge: true,
            cell: (u) => <StatusPill tone="neutral">{sentenceCaseEnum(u.role)}</StatusPill>,
        },
    ];

    return (
        <LearningSurface width="wide">
            <LearningPageHeader
                eyebrow="Corporate"
                title="User management"
                description="Manage your company's users and their course access."
                actions={
                    <Button
                        onClick={() => {
                            toast.info(
                                "Add users feature coming soon. You'll be able to add users via CSV upload or manual entry.",
                            );
                        }}
                    >
                        <UserPlus aria-hidden="true" className="mr-2 h-4 w-4" />
                        Add Users
                    </Button>
                }
            />

            <div className="space-y-4">
                <Panel className="p-4">
                    <div className="relative">
                        <Search
                            aria-hidden="true"
                            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ls-ink-quiet)]"
                        />
                        <Input
                            aria-label="Search users by name or email"
                            placeholder="Search users..."
                            value={search}
                            onChange={(e) => {
                                setSearch(e.target.value);
                                setPage(1);
                            }}
                            className="pl-9"
                        />
                    </div>
                </Panel>

                {gate === "loading" ? (
                    <DataTableSkeleton columnCount={3} rowCount={10} />
                ) : gate === "offline" || gate === "error" ? (
                    <QueryStatusPanel gate={gate} noun="company users" onRetry={() => void refetch()} />
                ) : (
                    <>
                        <ResultCount
                            isLoading={false}
                            total={total}
                            shown={rows.length}
                            noun="user"
                        />
                        {rows.length === 0 ? (
                            <Panel>
                                <EmptyState
                                    title="No users found"
                                    description="Add users to your company account to get started."
                                    icon={<Users className="h-12 w-12" />}
                                    action={{ label: "Add Users", onClick: () => {} }}
                                />
                            </Panel>
                        ) : (
                            <OpsList
                                caption="Company users"
                                columns={columns}
                                rows={rows}
                                getRowKey={(u) => u.id}
                                renderActions={(u) => (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="w-full sm:w-auto"
                                        onClick={() => {
                                            toast.info(
                                                `User management for ${u.email}: feature coming soon`,
                                            );
                                        }}
                                    >
                                        Manage
                                        <span className="sr-only"> {displayName(u)}</span>
                                    </Button>
                                )}
                            />
                        )}
                        {totalPages > 1 ? (
                            <nav aria-label="Company users pages" className="flex items-center justify-between gap-3">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={page <= 1 || isFetching}
                                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                                >
                                    Previous
                                </Button>
                                <span className="ls-nums text-sm text-[var(--ls-ink-quiet)]">
                                    Page {page} of {totalPages}
                                </span>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={page >= totalPages || isFetching}
                                    onClick={() => setPage((current) => current + 1)}
                                >
                                    Next
                                </Button>
                            </nav>
                        ) : null}
                    </>
                )}
            </div>
        </LearningSurface>
    );
}
