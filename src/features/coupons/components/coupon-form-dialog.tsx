"use client";
import { toLocalDateTime } from "../coupon-dates";
import { toast } from "sonner";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Dialog, DialogContent, DialogHeader, DialogTitle, } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useCreateCoupon, useUpdateCoupon } from "../hooks";
import type { Coupon, DiscountType } from "../types";
import { CouponPlanPicker } from "./coupon-plan-picker";
const couponFormSchema = z.object({
    couponCode: z
        .string()
        .min(3, "Coupon code must be at least 3 characters")
        .max(50)
        .transform((v) => v.toUpperCase()),
    discountType: z.enum(["PERCENTAGE", "FIXED_AMOUNT"]),
    discountValue: z.coerce.number().min(0.01, "Discount value must be greater than 0"),
    maxDiscountAmount: z.coerce.number().min(0).optional().nullable(),
    minPurchaseAmount: z.coerce.number().min(0).optional().nullable(),
    validFrom: z.string().min(1, "Valid from date is required"),
    validTill: z.string().min(1, "Valid till date is required"),
    usageLimit: z.coerce.number().min(1).optional().nullable(),
    usageLimitPerUser: z.coerce.number().min(1).default(1),
    audiences: z.array(z.enum(["PUBLIC", "INTERNAL"])).min(1, "Choose at least one audience"),
    planIds: z.array(z.string()).min(1, "Choose at least one plan"),
    isActive: z.boolean().default(false),
});
type CouponFormValues = z.infer<typeof couponFormSchema>;
interface CouponFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    coupon?: Coupon | null;
}
export function CouponFormDialog({ open, onOpenChange, coupon, }: CouponFormDialogProps) {
    const isEditing = !!coupon;
    const createCoupon = useCreateCoupon();
    const updateCoupon = useUpdateCoupon();
    const form = useForm<CouponFormValues>({
        resolver: zodResolver(couponFormSchema),
        defaultValues: {
            couponCode: "",
            discountType: "PERCENTAGE",
            discountValue: 10,
            maxDiscountAmount: null,
            minPurchaseAmount: null,
            validFrom: toLocalDateTime(new Date()),
            validTill: toLocalDateTime(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)),
            usageLimit: null,
            usageLimitPerUser: 1,
            audiences: ["PUBLIC", "INTERNAL"],
            planIds: [],
            isActive: false,
        },
    });
    useEffect(() => {
        if (coupon) {
            form.reset({
                couponCode: coupon.couponCode,
                discountType: coupon.discountType as DiscountType,
                discountValue: parseFloat(coupon.discountValue),
                maxDiscountAmount: coupon.maxDiscountAmount
                    ? parseFloat(coupon.maxDiscountAmount)
                    : null,
                minPurchaseAmount: coupon.minPurchaseAmount
                    ? parseFloat(coupon.minPurchaseAmount)
                    : null,
                validFrom: toLocalDateTime(coupon.validFrom),
                validTill: toLocalDateTime(coupon.validTill),
                usageLimit: coupon.usageLimit,
                usageLimitPerUser: coupon.usageLimitPerUser,
                audiences: coupon.audiences ?? ["PUBLIC", "INTERNAL"],
                planIds: (coupon.targetPlans ?? []).map((plan) => plan.planId),
                isActive: coupon.isScheduled ?? coupon.isActive,
            });
        }
        else {
            form.reset({
                couponCode: "",
                discountType: "PERCENTAGE",
                discountValue: 10,
                maxDiscountAmount: null,
                minPurchaseAmount: null,
                validFrom: toLocalDateTime(new Date()),
                validTill: toLocalDateTime(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)),
                usageLimit: null,
                usageLimitPerUser: 1,
                audiences: ["PUBLIC", "INTERNAL"],
                planIds: [],
                isActive: false,
            });
        }
    }, [coupon, form]);
    const onSubmit = async (values: CouponFormValues) => {
        if (new Date(values.validTill) <= new Date(values.validFrom)) { toast.error("End date must be after the start date"); return; }
        const payload = {
            ...values,
            maxDiscountAmount: values.maxDiscountAmount || undefined,
            minPurchaseAmount: values.minPurchaseAmount || undefined,
            usageLimit: values.usageLimit || undefined,
            validFrom: new Date(values.validFrom).toISOString(),
            validTill: new Date(values.validTill).toISOString(),
        };
        try {
            if (isEditing && coupon) {
                await updateCoupon.mutateAsync({
                    couponId: coupon.couponId,
                    dto: payload,
                });
            }
            else {
                await createCoupon.mutateAsync(payload);
            }
            onOpenChange(false);
        }
        catch {
        }
    };
    const isPending = createCoupon.isPending || updateCoupon.isPending;
    return (<Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Coupon" : "Create New Coupon"}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="couponCode" render={({ field }) => (<FormItem>
                    <FormLabel>Coupon Code</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="SUMMER2024" className="uppercase"/>
                    </FormControl>
                    <FormMessage />
                  </FormItem>)}/>

              <FormField control={form.control} name="discountType" render={({ field }) => (<FormItem>
                    <FormLabel>Discount Type</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="PERCENTAGE">Percentage</SelectItem>
                        <SelectItem value="FIXED_AMOUNT">Fixed Amount</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>)}/>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="discountValue" render={({ field }) => (<FormItem>
                    <FormLabel>
                      Discount Value{" "}
                      {form.watch("discountType") === "PERCENTAGE" ? "(%)" : "($)"}
                    </FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" min="0" {...field} onChange={(e) => field.onChange(parseFloat(e.target.value))}/>
                    </FormControl>
                    <FormMessage />
                  </FormItem>)}/>

              {form.watch("discountType") === "PERCENTAGE" && (<FormField control={form.control} name="maxDiscountAmount" render={({ field }) => (<FormItem>
                      <FormLabel>Max Discount ($)</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.01" min="0" placeholder="Optional" value={field.value || ""} onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : null)}/>
                      </FormControl>
                      <FormMessage />
                    </FormItem>)}/>)}
            </div>

            <FormField control={form.control} name="minPurchaseAmount" render={({ field }) => (<FormItem>
                  <FormLabel>Minimum Purchase Amount ($)</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" min="0" placeholder="Optional" value={field.value || ""} onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : null)}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>)}/>

            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="validFrom" render={({ field }) => (<FormItem>
                    <FormLabel>Valid From</FormLabel>
                    <FormControl>
                      <Input type="datetime-local" {...field}/>
                    </FormControl>
                    <FormMessage />
                  </FormItem>)}/>

              <FormField control={form.control} name="validTill" render={({ field }) => (<FormItem>
                    <FormLabel>Valid Till</FormLabel>
                    <FormControl>
                      <Input type="datetime-local" {...field}/>
                    </FormControl>
                    <FormMessage />
                  </FormItem>)}/>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="usageLimit" render={({ field }) => (<FormItem>
                    <FormLabel>Total Usage Limit</FormLabel>
                    <FormControl>
                      <Input type="number" min="1" placeholder="Unlimited" value={field.value || ""} onChange={(e) => field.onChange(e.target.value ? parseInt(e.target.value) : null)}/>
                    </FormControl>
                    <FormMessage />
                  </FormItem>)}/>

              <FormField control={form.control} name="usageLimitPerUser" render={({ field }) => (<FormItem>
                    <FormLabel>Usage Limit Per User</FormLabel>
                    <FormControl>
                      <Input type="number" min="1" {...field} onChange={(e) => field.onChange(parseInt(e.target.value) || 1)}/>
                    </FormControl>
                    <FormMessage />
                  </FormItem>)}/>
            </div>

            <FormField control={form.control} name="audiences" render={({ field }) => (<FormItem>
                  <FormLabel>Who is this coupon for?</FormLabel>
                  <div role="group" aria-label="Coupon audience" className="flex flex-wrap gap-2" data-testid="coupon-audiences">
                    {([['PUBLIC', 'Public site'], ['INTERNAL', 'Internal users']] as const).map(([value, label]) => (
                      <Button key={value} type="button" variant={field.value.includes(value) ? "default" : "outline"} aria-pressed={field.value.includes(value)} onClick={() => field.onChange(field.value.includes(value) ? field.value.filter((item) => item !== value) : [...field.value, value])}>{label}</Button>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">Select either or both. Public offers remain applied when a visitor signs in to pay. Activate the schedule and use “Advertise on website” to show an offer.</p>
                  {!field.value.length ? <p role="alert" className="text-sm font-medium text-destructive">Choose at least one audience</p> : <FormMessage />}
                </FormItem>)}/>

            <FormField control={form.control} name="planIds" render={({ field }) => (<FormItem>
                  <FormLabel>Plans</FormLabel>
                  <CouponPlanPicker value={field.value ?? []} onChange={field.onChange}/>
                  <p className="text-xs text-muted-foreground">
                    Coupons work for membership plans only, never for single modules or submodules.
                  </p>
                  <FormMessage />
                </FormItem>)}/>

            <FormField control={form.control} name="isActive" render={({ field }) => (<FormItem className="flex items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">Enable schedule</FormLabel>
                    <p className="text-sm text-muted-foreground">
                      Activate at the start time and stop at the end time. Dates use your browser’s local time.
                    </p>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange}/>
                  </FormControl>
                </FormItem>)}/>

            <div className="flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending
            ? "Saving..."
            : isEditing
                ? "Update Coupon"
                : "Create Coupon"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>);
}
