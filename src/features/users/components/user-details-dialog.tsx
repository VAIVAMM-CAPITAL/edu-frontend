"use client";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { MARKETS } from '@/lib/market';
import { roleLabel } from '@/lib/roles';
import type { User } from '../types';

export function UserDetailsDialog({ user, onClose }: { user: User | null; onClose: () => void }) {
    const name = [user?.firstName, user?.lastName].filter(Boolean).join(' ');
    const details = user ? [
        ['Account ID', user.publicId], ['Email', user.email],
        ['Phone Number', user.phone], ['Address', user.address],
        ...(user.country === 'IN' ? [['State / Union Territory', user.state]] : []),
        ['Billing Country', MARKETS.find(market => market.country === user.country)?.name ?? user.country],
        ['Role', roleLabel(user.role)], ['Membership', user.plan?.name],
        ['Email status', user.emailVerified ? 'Verified' : 'Unverified'],
        ['Joined', user.createdAt ? new Date(user.createdAt).toLocaleDateString() : undefined],
    ] : [];
    return <Dialog open={!!user} onOpenChange={open => { if (!open) onClose(); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
            <DialogHeader><DialogTitle>User Details</DialogTitle><DialogDescription>{name || 'Account profile'}</DialogDescription></DialogHeader>
            <dl className="grid gap-4 rounded-xl border bg-muted/30 p-4 sm:grid-cols-2">{details.map(([label, value]) => <div key={label} className={label === 'Address' ? 'sm:col-span-2' : undefined}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 break-words whitespace-pre-wrap text-sm font-medium">{value || 'Not provided'}</dd></div>)}</dl>
            <p className="text-xs text-muted-foreground">Phone number is for contact only and is not SMS-verified.</p>
        </DialogContent>
    </Dialog>;
}
