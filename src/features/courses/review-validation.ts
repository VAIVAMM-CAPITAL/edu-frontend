import { z } from 'zod';
export type ReviewAction = 'approve' | 'changes' | 'reject';
export function reviewSchemaFor(action: ReviewAction) {
  return z.object({ reviewNotes: z.string().trim().optional(), rejectionReason: z.string().trim().optional() }).superRefine((values, ctx) => {
    if (action === 'reject' && !values.rejectionReason) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['rejectionReason'], message: 'Enter a rejection reason' });
    if (action === 'changes' && !values.reviewNotes) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['reviewNotes'], message: 'Explain what the instructor needs to change' });
  });
}
export type ReviewFormData = z.infer<ReturnType<typeof reviewSchemaFor>>;
