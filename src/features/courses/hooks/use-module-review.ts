"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { reviewSchemaFor, type ReviewFormData } from "../review-validation";
export type { ReviewFormData } from "../review-validation";
import { toast } from "sonner";
import { useApproveCourse, useRejectCourse, useRequestCourseChanges } from "./use-courses";

/** Review form, mutations and outcomes share one lifecycle, separate from the page layout. */
export function useModuleReview(courseId?: string) {
    const router = useRouter();
    const approveMutation = useApproveCourse();
    const rejectMutation = useRejectCourse();
    const requestChangesMutation = useRequestCourseChanges();
    const [reviewAction, changeReviewAction] = useState<"approve" | "changes" | "reject">("approve");
    const form = useForm<ReviewFormData>({ resolver: zodResolver(reviewSchemaFor(reviewAction)), defaultValues: { reviewNotes: "", rejectionReason: "" } });
    const setReviewAction = (action: "approve" | "changes" | "reject") => { form.clearErrors(); changeReviewAction(action); };
    const afterReview = (message: string) => {
        toast.success(message);
        router.push("/admin/courses");
    };
    const failed = (error: unknown, fallback: string) => {
        const message = (error as { response?: { data?: { message?: string } }; message?: string })?.response?.data?.message || (error as { message?: string })?.message || fallback;
        toast.error(message);
    };
    const handleApprove = async (data: ReviewFormData) => {
        if (!courseId) return;
        try {
            await approveMutation.mutateAsync({ id: courseId, notes: data.reviewNotes, publish: true });
            afterReview("Module approved and published.");
        } catch (error) { failed(error, "Failed to approve the module"); }
    };
    const handleRequestChanges = async (data: ReviewFormData) => {
        if (!courseId) return;
        try {
            await requestChangesMutation.mutateAsync({ id: courseId, notes: data.reviewNotes });
            afterReview("Changes requested.");
        } catch (error) { failed(error, "Failed to request changes"); }
    };
    const handleReject = async (data: ReviewFormData) => {
        if (!courseId) return;
        try {
            await rejectMutation.mutateAsync({ id: courseId, reason: data.rejectionReason || "" });
            afterReview("Module rejected.");
        } catch (error) { failed(error, "Failed to reject the module"); }
    };

    return { form, reviewAction, setReviewAction, approveMutation, rejectMutation, requestChangesMutation, handleApprove, handleRequestChanges, handleReject };
}
