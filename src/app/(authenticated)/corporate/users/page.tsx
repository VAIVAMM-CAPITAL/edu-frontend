"use client";
import { useState } from "react";
import { AlertCircle, Search, UserPlus, Users } from "lucide-react";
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

export default function CorporateUserManagementPage() {
    const [search, setSearch] = useState("");

    const { data: usersData, isLoading, isError, refetch } = useMyCompanyUsers({
        filters: {
            search: search || undefined,
            page: 1,
            limit: 50,
        },
    });

    const rows: UserRow[] = usersData?.data ?? [];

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
                            onChange={(e) => setSearch(e.target.value)}
                            className="pl-9"
                        />
                    </div>
                </Panel>

                {isLoading ? (
                    <DataTableSkeleton columnCount={3} rowCount={10} />
                ) : isError ? (
                    <Panel className="p-8">
                        <div role="alert" className="flex flex-col items-center gap-3 text-center">
                            <AlertCircle className="h-8 w-8 text-[var(--ls-ink-quiet)]" aria-hidden="true" />
                            <p className="text-sm font-medium text-[var(--ls-ink)]">
                                Could not load company users
                            </p>
                            <p className="text-sm text-[var(--ls-ink-quiet)]">
                                Check your connection and try again.
                            </p>
                            <Button variant="outline" size="sm" onClick={() => void refetch()}>
                                Retry
                            </Button>
                        </div>
                    </Panel>
                ) : (
                    <>
                        <ResultCount
                            isLoading={false}
                            total={rows.length}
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
                    </>
                )}
            </div>
        </LearningSurface>
    );
}
