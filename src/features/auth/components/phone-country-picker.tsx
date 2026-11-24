"use client";

import { useRef, useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Check, ChevronDown, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { CONTACT_COUNTRIES } from '../signup-fields';

export function PhoneCountryPicker({ value, onChange, disabled, onOpenChange }: { value: string; onChange: (country: string) => void; disabled?: boolean; onOpenChange: (open: boolean) => void }) {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');
    const list = useRef<HTMLDivElement>(null);
    const picked = useRef(false);
    const country = CONTACT_COUNTRIES.find(item => item.country === value) ?? CONTACT_COUNTRIES[0];
    const choices = CONTACT_COUNTRIES.filter(item => `${item.name} ${item.country} ${item.dialCode}`.toLowerCase().includes(search.trim().toLowerCase()));
    const changeOpen = (next: boolean) => { setOpen(next); onOpenChange(next); if (next) setSearch(''); };
    return <Popover.Root open={open} onOpenChange={changeOpen}>
        <Popover.Trigger asChild>
            <button type="button" disabled={disabled} role="combobox" aria-label="Phone country code" aria-expanded={open} className="flex h-12 shrink-0 items-center gap-2 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <span aria-hidden="true">{country.flag}</span><span>{country.dialCode}</span><ChevronDown className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            </button>
        </Popover.Trigger>
        <Popover.Portal>
            <Popover.Content align="start" sideOffset={8} className="z-[100] w-[min(320px,calc(100vw-2rem))] rounded-xl border bg-popover p-2 text-popover-foreground shadow-xl" data-dial-picker="" onCloseAutoFocus={event => { if (picked.current) { event.preventDefault(); picked.current = false; } }}>
                <div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden="true" /><Input aria-label="Search country or dial code" placeholder="Country or dial code" value={search} onChange={event => setSearch(event.target.value)} onKeyDown={event => { if (event.key === 'ArrowDown') { event.preventDefault(); list.current?.querySelector<HTMLButtonElement>('button')?.focus(); } }} className="pl-9" /></div>
                <div ref={list} role="listbox" aria-label="Country dial codes" className="mt-2 max-h-60 overflow-y-auto" onKeyDown={event => {
                    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
                    const options = [...(list.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
                    if (!options.length) return;
                    event.preventDefault(); const index = options.indexOf(document.activeElement as HTMLButtonElement);
                    options[event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length]?.focus();
                }}>
                    {choices.map(item => <button key={item.country} type="button" role="option" aria-selected={item.country === value} onClick={() => { picked.current = true; onChange(item.country); changeOpen(false); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-none">
                        <span aria-hidden="true">{item.flag}</span><span className="flex-1">{item.name}</span><span className="text-muted-foreground">{item.dialCode}</span>{item.country === value ? <Check className="h-4 w-4" aria-hidden="true" /> : null}
                    </button>)}
                    {!choices.length ? <p role="status" className="p-3 text-sm text-muted-foreground">No matching country</p> : null}
                </div>
            </Popover.Content>
        </Popover.Portal>
    </Popover.Root>;
}
