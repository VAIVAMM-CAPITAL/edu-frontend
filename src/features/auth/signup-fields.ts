import { isIndianState } from '@/lib/indian-states';
import { z } from 'zod';
import { MARKETS } from '@/lib/market';

const DIAL_CODES = { US: '+1', GB: '+44', AE: '+971', IN: '+91', SG: '+65', MY: '+60' } satisfies Record<(typeof MARKETS)[number]['country'], string>;
export const CONTACT_COUNTRIES = MARKETS.map(market => ({ country: market.country, name: market.name, flag: market.flag, dialCode: DIAL_CODES[market.country] }));

/** Contact only. Never changes the billing market or triggers an SMS. */
export function contactPhone(country: string, input: string): string | null {
    const dialCode = CONTACT_COUNTRIES.find(item => item.country === country)?.dialCode;
    if (!dialCode || !/^\+?[\d\s()-]+$/.test(input.trim())) return null;
    let digits = input.replace(/\D/g, '');
    if (input.trim().startsWith('+')) {
        if (!digits.startsWith(dialCode.slice(1))) return null;
        digits = digits.slice(dialCode.length - 1);
    }
    digits = digits.replace(/^0+/, '');
    const phone = dialCode + digits;
    return digits.length >= 6 && /^\+[1-9]\d{7,14}$/.test(phone) ? phone : null;
}

export const signupSchema = z.object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100, 'Full name is too long')
        .regex(/^[a-zA-Z\s]+$/, 'Name can only contain letters and spaces')
        .refine(name => { const [first, ...rest] = name.split(/\s+/); const last = rest.join(' '); return first.length >= 2 && first.length <= 50 && (!last || last.length >= 2 && last.length <= 50); }, 'Use 2–50 characters for each name'),
    email: z.string().trim().min(1, 'Email is required').email('Please provide a valid email address').transform(value => value.toLowerCase()),
    password: z.string().min(8, 'Password must be at least 8 characters long').max(128, 'Password must not exceed 128 characters')
        .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, 'Include uppercase, lowercase, a number and a special character (@$!%*?&)'),
    phoneCountry: z.string().refine(country => CONTACT_COUNTRIES.some(item => item.country === country), 'Choose a dial code'),
    phoneNumber: z.string().min(1, 'Phone number is required').max(30, 'Phone number is too long'),
    state: z.string(),
    country: z.string().refine(country => MARKETS.some(market => market.country === country), 'Select your country'),
    address: z.string().trim().min(5, 'Address must be at least 5 characters').max(300, 'Address must not exceed 300 characters'),
}).superRefine((data, ctx) => {
    if (data.country === 'IN' && !isIndianState(data.state)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['state'], message: 'Select your State / Union Territory' });
    if (!contactPhone(data.phoneCountry, data.phoneNumber)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['phoneNumber'], message: 'Enter a valid contact number for the selected dial code' });
});
export type SignupFormData = z.infer<typeof signupSchema>;
