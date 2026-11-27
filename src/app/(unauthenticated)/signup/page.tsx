"use client";
import { SignupEmailVerification } from "@/features/auth/components/signup-email-verification";
import { apiClient } from "@/lib/api/client";
import { INDIAN_STATES } from "@/lib/indian-states";
import { MARKETS, readMarketCookie } from "@/lib/market";
import { safeReturnPath, rememberAuthReturn, authReturnHref } from "@/lib/auth-return";
import { AuthSplitLayout } from "@/components/layout/auth-split-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { useRegister } from "@/features/auth/hooks/use-auth";
import { useForm, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuthStore } from "@/lib/store/auth-store";
import { GoogleSignInButton } from "@/components/auth/google-sign-in-button";
import { GoogleOneTap } from "@/components/auth/google-one-tap";
import { SignedInGate } from "@/components/auth/signed-in-gate";
import { Suspense, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { toast } from "sonner";
import { contactPhone, signupSchema, type SignupFormData } from "@/features/auth/signup-fields";
import { PhoneCountryPicker } from "@/features/auth/components/phone-country-picker";

const STEPS: { title: string; fields: FieldPath<SignupFormData>[] }[] = [
    { title: 'Full Name', fields: ['fullName'] },
    { title: 'Email Address', fields: ['email'] },
    { title: 'Password', fields: ['password'] },
    { title: 'Phone Number', fields: ['phoneCountry', 'phoneNumber'] },
    { title: 'Country & Address', fields: ['country', 'state', 'address'] },
];
const inputClass = "h-12 bg-background text-foreground border-border focus:ring-primary/20 focus:border-primary";

export default function SignupPage() { return <Suspense fallback={null}><SignupPageInner /></Suspense>; }
function SignupPageInner() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const redirectTarget = safeReturnPath(searchParams.get("redirect"));
    useEffect(() => { rememberAuthReturn(redirectTarget); }, [redirectTarget]);
    const { user } = useAuthStore();
    const registerUser = useRegister(redirectTarget);
    const [step, setStep] = useState(0);
    const [otpRequired, setOtpRequired] = useState<boolean | null>(null);
    const [verification, setVerification] = useState<{ email: string; proof: string } | null>(null);
    useEffect(() => { void apiClient.get('/auth/providers').then(({ data }) => setOtpRequired(!!data.signupOtpRequired)).catch(() => setOtpRequired(null)); }, []);
    const [direction, setDirection] = useState(1);
    const [dialOpen, setDialOpen] = useState(false);
    const advancing = useRef(false);
    const reduceMotion = useReducedMotion();
    const form = useForm<SignupFormData>({ resolver: zodResolver(signupSchema), shouldUnregister: false, mode: 'onTouched', defaultValues: { fullName: '', email: '', password: '', phoneCountry: 'US', phoneNumber: '', country: '', state: '', address: '' } });
    const { register, handleSubmit, trigger, setFocus, setValue, watch, formState: { errors } } = form;
    const email = watch('email').toLowerCase().trim();
    const emailVerified = verification?.email === email;
    const billingCountry = watch('country');
    useEffect(() => { if (billingCountry !== 'IN') setValue('state', ''); }, [billingCountry, setValue]);
    const password = watch('password');
    const passwordRules = [
        { label: '8–128 characters', valid: password.length >= 8 && password.length <= 128 },
        { label: 'Uppercase', valid: /[A-Z]/.test(password) },
        { label: 'Lowercase', valid: /[a-z]/.test(password) },
        { label: 'Number', valid: /\d/.test(password) },
        { label: 'Special character', valid: /[@$!%*?&]/.test(password) },
    ];
    useEffect(() => { const market = MARKETS.find(item => item.code === readMarketCookie()); if (market) setValue('phoneCountry', market.country); }, [setValue]);
    const advance = async () => {
        if (advancing.current || registerUser.isPending || step === STEPS.length - 1) return;
        if (step === 1 && (otpRequired === null || (otpRequired && !emailVerified))) return;
        advancing.current = true;
        if (await trigger(STEPS[step].fields, { shouldFocus: true })) { setDirection(1); setStep(current => current + 1); }
        else advancing.current = false;
    };
    const back = () => { if (registerUser.isPending || advancing.current) return; setDirection(-1); setStep(current => Math.max(0, current - 1)); };
    const handleFormSubmit = async (data: SignupFormData) => {
        const [firstName, ...rest] = data.fullName.trim().split(/\s+/);
        try {
            const result = await registerUser.mutateAsync({ country: data.country, ...(data.country === 'IN' ? { state: data.state } : {}), email: data.email, ...(otpRequired && emailVerified ? { verificationProof: verification!.proof } : {}), password: data.password, firstName, ...(rest.length ? { lastName: rest.join(' ') } : {}), phone: contactPhone(data.phoneCountry, data.phoneNumber)!, address: data.address });
            toast.success(result.verificationRequired === false ? 'Account created. Sign in to start learning.' : 'Account created! Please check your email to verify your account.');
        } catch (error) {
            const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message || (error instanceof Error ? error.message : 'Registration failed. Please try again.');
            if (/verification|verify.*email/i.test(message)) setVerification(null);
            if (/email/i.test(message)) { form.setError('email', { message }); setDirection(-1); setStep(1); }
            toast.error(message);
        }
    };
    const error = (name: keyof SignupFormData) => errors[name] ? <p id={`${name}-error`} className="text-xs text-destructive" role="alert">{errors[name]?.message}</p> : null;
    return <AuthSplitLayout title="Phantom King" subtitle="Create your account and start learning today.">
      <SignedInGate action="create an account">
        <div className="space-y-6">
            <header className="space-y-2"><h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Create Account</h1><p className="text-sm text-muted-foreground">Your next chapter starts here.</p></header>
            <div className="space-y-2" role="progressbar" aria-label="Signup progress" aria-valuemin={1} aria-valuemax={5} aria-valuenow={step + 1} aria-valuetext={`Step ${step + 1} of 5: ${STEPS[step].title}`}>
                <div className="flex items-center justify-between text-xs text-muted-foreground"><span>Step {step + 1} of 5</span><span>{STEPS[step].title}</span></div>
                <div className="flex gap-1.5" aria-hidden="true">{STEPS.map((item, index) => <span key={item.title} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${index <= step ? 'bg-primary' : 'bg-muted'}`} />)}</div>
            </div>
            <form noValidate aria-label="Registration form" onSubmit={event => { if (step < 4) { event.preventDefault(); void advance(); } else void handleSubmit(handleFormSubmit, invalid => { const index = STEPS.findIndex(item => item.fields.some(field => invalid[field])); if (index >= 0 && index !== step) { setDirection(-1); setStep(index); } })(event); }} onKeyDown={event => { if (event.key === 'Enter' && event.nativeEvent.isComposing) event.preventDefault(); }} className="space-y-5">
                <div className="overflow-hidden px-1 -mx-1">
                    <AnimatePresence mode="wait" initial={false} custom={direction}>
                        <motion.div key={step} custom={direction} variants={{ enterFrom: (dir: number) => ({ opacity: 0, x: reduceMotion ? 0 : dir * 32 }), enter: { opacity: 1, x: 0 }, exit: (dir: number) => ({ opacity: 0, x: reduceMotion ? 0 : dir * -32 }) }} initial="enterFrom" animate="enter" exit="exit" transition={{ duration: reduceMotion ? 0 : .22, ease: 'easeOut' }} onAnimationComplete={definition => { if (definition === 'enter') { advancing.current = false; setFocus(STEPS[step].fields[0] === 'phoneCountry' ? 'phoneNumber' : STEPS[step].fields[0]); } }} onBlurCapture={event => {
                            const target = event.relatedTarget as HTMLElement | null;
                            // Confirm a valid field when leaving its group; never advance while typing,
                            // using the password toggle/dial picker, or going Back.
                            if (target && !event.currentTarget.contains(target) && !target.closest('[data-signup-back], [data-dial-picker]') && !dialOpen && step < 4) void advance();
                        }} className="min-h-[236px] space-y-3" data-testid="signup-step" data-step={step + 1}>
                            {step === 0 && <><Label htmlFor="fullName">Full Name</Label><Input id="fullName" autoFocus autoComplete="name" placeholder="Your full name" className={inputClass} {...register('fullName')} disabled={registerUser.isPending} aria-invalid={!!errors.fullName} aria-describedby={errors.fullName ? 'fullName-error' : undefined} />{error('fullName')}</>}
                            {step === 1 && <><Label htmlFor="email">Email Address</Label><Input id="email" type="email" autoComplete="email" placeholder="you@example.com" className={inputClass} {...register('email')} disabled={registerUser.isPending} aria-invalid={!!errors.email} aria-describedby={errors.email ? 'email-error' : undefined} />{error('email')}{otpRequired && <SignupEmailVerification email={email} verified={emailVerified} onVerified={proof => setVerification({ email, proof })} />}</>}
                            {step === 2 && <><Label htmlFor="password">Password</Label><PasswordInput id="password" autoComplete="new-password" placeholder="Create a strong password" className={inputClass} {...register('password')} disabled={registerUser.isPending} aria-invalid={!!errors.password} aria-describedby="password-requirements" />{error('password')}<div id="password-requirements" className="grid grid-cols-2 gap-x-3 gap-y-2 pt-2" aria-label="Password requirements">{passwordRules.map(rule => <span key={rule.label} className={`flex items-center gap-1.5 text-xs ${rule.valid ? 'text-emerald-700 dark:text-emerald-400' : 'text-muted-foreground'}`}><Check className={`h-3 w-3 ${rule.valid ? 'opacity-100' : 'opacity-30'}`} aria-hidden="true" />{rule.label}</span>)}</div></>}
                            {step === 3 && <><Label htmlFor="phoneNumber">Phone Number</Label><div className="flex gap-2"><PhoneCountryPicker value={watch('phoneCountry')} onChange={country => { setValue('phoneCountry', country, { shouldValidate: true }); setFocus('phoneNumber'); }} disabled={registerUser.isPending} onOpenChange={setDialOpen} /><Input id="phoneNumber" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="Your contact number" className={`${inputClass} min-w-0 flex-1`} {...register('phoneNumber')} disabled={registerUser.isPending} aria-invalid={!!errors.phoneNumber} aria-describedby={errors.phoneNumber ? 'phoneNumber-error' : 'phone-hint'} /></div>{error('phoneNumber')}<p id="phone-hint" className="text-xs text-muted-foreground">For contact only. No SMS verification.</p></>}
                            {step === 4 && <><Label htmlFor="country">Billing Country</Label><select id="country" autoComplete="country" {...register('country')} disabled={registerUser.isPending} aria-invalid={!!errors.country} aria-describedby="country-hint" className={`${inputClass} w-full rounded-md border border-input px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}><option value="" disabled>Select your country</option>{MARKETS.map(market => <option key={market.code} value={market.country}>{market.flag} {market.name} · {market.currency}</option>)}</select>{error('country')}<p id="country-hint" className="text-xs leading-relaxed text-muted-foreground">Your billing country sets your currency and payment options and is locked after signup. Review the final price before paying.</p>{billingCountry === 'IN' && <div className="space-y-2 pt-2"><Label htmlFor="state">State / Union Territory</Label><select id="state" autoComplete="address-level1" {...register('state')} aria-required="true" aria-invalid={!!errors.state} aria-describedby={errors.state ? 'state-error' : undefined} className={`${inputClass} w-full rounded-md border border-input px-3 text-sm`}><option value="" disabled>Select your State / Union Territory</option>{INDIAN_STATES.map(state => <option key={state} value={state}>{state}</option>)}</select>{error('state')}</div>}<div className="space-y-2 pt-2"><Label htmlFor="address">Address</Label><Input id="address" autoComplete="street-address" placeholder="Street, city, state and postal code" maxLength={300} className={inputClass} {...register('address')} disabled={registerUser.isPending} aria-invalid={!!errors.address} aria-describedby={errors.address ? 'address-error' : undefined} />{error('address')}</div></>}
                        </motion.div>
                    </AnimatePresence>
                </div>
                <div className="flex gap-3">
                    {step > 0 ? <Button type="button" variant="outline" className="h-12 gap-1.5" data-signup-back="" disabled={registerUser.isPending} onClick={back}><ArrowLeft className="h-4 w-4" aria-hidden="true" />Back</Button> : null}
                    <Button type="submit" onPointerDown={event => event.preventDefault()} className="h-12 flex-1 gap-2 font-semibold" disabled={registerUser.isPending}>{registerUser.isPending ? 'Creating Account…' : step === 4 ? 'Create Account' : 'Continue'}{step < 4 ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}</Button>
                </div>
            </form>
            {registerUser.isError && <p role="alert" className="text-sm text-destructive">{registerUser.error instanceof Error ? registerUser.error.message : 'Unable to create your account. Please try again.'}</p>}
            <GoogleSignInButton label="Sign up with Google" redirect={redirectTarget} />
            <GoogleOneTap redirect={redirectTarget} context="signup" />
            <div className="text-center text-sm"><span className="text-muted-foreground">Already a member? </span><Link href={authReturnHref('/login', redirectTarget)} className="font-semibold text-primary hover:underline">Sign In</Link></div>
        </div>
      </SignedInGate>
    </AuthSplitLayout>;
}
