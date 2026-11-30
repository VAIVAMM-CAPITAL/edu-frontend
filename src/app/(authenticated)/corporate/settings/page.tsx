"use client";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import {
    LearningPageHeader,
    LearningSurface,
    Panel,
    SectionHeading,
} from "@/components/learning/learning-surface";
import { PageLoader } from "@/components/ui/page-loader";
import { getQueryGate, QueryStatusPanel } from "@/components/ui/query-status-panel";
import { useMyCompany, useUpdateMyCompany } from "@/features/companies/hooks/use-companies";

const companySchema = z.object({
    name: z.string().min(1, "Company name is required"),
    email: z.string().email().optional().or(z.literal("")),
    phone: z.string().optional(),
    address: z.string().optional(),
});
type CompanyFormData = z.infer<typeof companySchema>;

export default function CorporateSettingsPage() {
    const {
        data: company,
        status,
        fetchStatus,
        refetch,
    } = useMyCompany();
    const gate = getQueryGate({ status, fetchStatus, hasData: !!company });
    const updateCompany = useUpdateMyCompany();
    const {
        register,
        handleSubmit,
        formState: { errors },
        reset,
    } = useForm<CompanyFormData>({ resolver: zodResolver(companySchema) });

    useEffect(() => {
        if (company) {
            reset({
                name: (company as any).name || "",
                email: (company as any).email || "",
                phone: (company as any).phone || "",
                address: (company as any).address || "",
            });
        }
    }, [company, reset]);

    const onSubmit = (data: CompanyFormData) => {
        updateCompany.mutate(data);
    };

    if (gate === "loading") {
        return (
            <LearningSurface>
                <PageLoader label="Loading settings" />
            </LearningSurface>
        );
    }

    if (gate === "offline" || gate === "error") {
        return (
            <LearningSurface>
                <LearningPageHeader
                    eyebrow="Company"
                    title="Corporate settings"
                    description="Manage your company account information and preferences."
                />
                <QueryStatusPanel gate={gate} noun="company settings" onRetry={() => void refetch()} />
            </LearningSurface>
        );
    }

    return (
        <LearningSurface>
            <LearningPageHeader
                eyebrow="Company"
                title="Corporate settings"
                description="Manage your company account information and preferences."
            />

            <section aria-labelledby="company-heading" className="space-y-3">
                <SectionHeading
                    id="company-heading"
                    title="Company information"
                    description="Update your company details"
                />
                <Panel className="p-5">
                    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                        <FormField
                            label="Company Name"
                            required
                            error={errors.name?.message}
                            description="Your company's official name"
                        >
                            <Input
                                id="name"
                                {...register("name")}
                                placeholder="Enter company name"
                            />
                        </FormField>
                        <FormField
                            label="Email"
                            error={errors.email?.message}
                            description="Company contact email address"
                        >
                            <Input
                                id="email"
                                type="email"
                                {...register("email")}
                                placeholder="company@example.com"
                            />
                        </FormField>
                        <FormField label="Phone" description="Company contact phone number">
                            <Input
                                id="phone"
                                {...register("phone")}
                                placeholder="+1 234 567 8900"
                            />
                        </FormField>
                        <FormField label="Address" description="Company headquarters address">
                            <Input
                                id="address"
                                {...register("address")}
                                placeholder="Company address"
                            />
                        </FormField>
                        {updateCompany.isError && (
                            <p role="alert" className="text-sm text-destructive">
                                Could not save changes. Please try again.
                            </p>
                        )}
                        <Button type="submit" disabled={updateCompany.isPending}>
                            {updateCompany.isPending ? "Saving..." : "Save Changes"}
                        </Button>
                    </form>
                </Panel>
            </section>
        </LearningSurface>
    );
}
