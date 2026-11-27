"use client";
import { INDIAN_STATES, isIndianState } from "@/lib/indian-states";
import { ROLE_OPTIONS } from "@/lib/roles";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useUpdateUser } from "../hooks/use-users";
import { User } from "../types";
const formSchema = z.object({
    address: z.string().trim().min(5, "Enter the full billing address").max(300),
    state: z.string(),
    firstName: z.string().min(1, "First name is required"),
    lastName: z.string().min(1, "Last name is required"),
    // Two roles only: User (LEARNER) and Admin (PLATFORM_ADMIN).
    role: z.enum(["LEARNER", "PLATFORM_ADMIN"]),
});
interface EditUserDialogProps {
    user: User | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}
export function EditUserDialog({ user, open, onOpenChange }: EditUserDialogProps) {
    const updateUser = useUpdateUser();
    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema.superRefine((values, ctx) => { if (user?.country === "IN" && !isIndianState(values.state)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["state"], message: "Select a State / Union Territory" }); })),
        defaultValues: {
            state: user?.state ?? "",
            address: user?.address ?? "",
            firstName: user?.firstName || "",
            lastName: user?.lastName || "",
            role: user?.role === "PLATFORM_ADMIN" ? "PLATFORM_ADMIN" : "LEARNER",
        },
        values: {
            state: user?.state ?? "",
            address: user?.address ?? "",
            firstName: user?.firstName || "",
            lastName: user?.lastName || "",
            role: user?.role === "PLATFORM_ADMIN" ? "PLATFORM_ADMIN" : "LEARNER",
        }
    });
    const onSubmit = async (values: z.infer<typeof formSchema>) => {
        if (!user)
            return;
        try {
            await updateUser.mutateAsync({
                id: user.id,
                data: { ...values, state: user.country === "IN" ? values.state : undefined },
            });
            onOpenChange(false);
        }
        catch (error) {
        }
    };
    return (<Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Edit User</DialogTitle>
          <DialogDescription>
            Make changes to the user's profile and role here.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField control={form.control} name="firstName" render={({ field }) => (<FormItem>
                  <FormLabel>First Name</FormLabel>
                  <FormControl>
                    <Input {...field}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>)}/>
            <FormField control={form.control} name="lastName" render={({ field }) => (<FormItem>
                  <FormLabel>Last Name</FormLabel>
                  <FormControl>
                    <Input {...field}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>)}/>
            {user?.country === "IN" && <FormField control={form.control} name="state" render={({ field }) => <FormItem><FormLabel>State / Union Territory</FormLabel><FormControl><select {...field} className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"><option value="" disabled>Select a State / Union Territory</option>{INDIAN_STATES.map(state => <option key={state} value={state}>{state}</option>)}</select></FormControl><FormMessage /></FormItem>} />}
            <FormField control={form.control} name="address" render={({ field }) => <FormItem><FormLabel>Address</FormLabel><FormControl><Input autoComplete="street-address" {...field} /></FormControl><FormMessage /></FormItem>} />
            <FormField control={form.control} name="role" render={({ field }) => (<FormItem>
                  <FormLabel>Role</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a role"/>
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {ROLE_OPTIONS.map((option) => (<SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>)}/>
            <DialogFooter>
              <Button type="submit" disabled={updateUser.isPending}>
                Save changes
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>);
}
