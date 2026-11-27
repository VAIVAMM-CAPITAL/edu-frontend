"use client";
import { useEffect, useState } from 'react';
import { apiClient } from '@/lib/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
const message = (error: any) => error?.response?.data?.message || 'Email verification could not be completed. Please try again.';
export function SignupEmailVerification({ email, verified, onVerified }: { email: string; verified: boolean; onVerified: (proof: string) => void }) {
  const [challenge, setChallenge] = useState<{ challengeId: string; expiresAt: string; resendAt: string } | null>(null);
  const [code, setCode] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState(''), [now, setNow] = useState(Date.now());
  useEffect(() => { setChallenge(null); setCode(''); setError(''); }, [email]);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(timer); }, []);
  const remaining = challenge ? Math.max(0, Math.ceil((Date.parse(challenge.expiresAt) - now) / 1000)) : 0;
  async function send() {
    setBusy(true); setError('');
    try { const { data } = await apiClient.post('/auth/signup-otp/request', { email }); setChallenge(data); setNow(Date.now()); setCode(''); }
    catch (error) { setError(message(error)); } finally { setBusy(false); }
  }
  async function verify() {
    setBusy(true); setError('');
    try { const { data } = await apiClient.post('/auth/signup-otp/verify', { email, challengeId: challenge!.challengeId, code }); onVerified(data.verificationProof); setCode(''); }
    catch (error) { setError(message(error)); } finally { setBusy(false); }
  }
  if (verified) return <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">Email verified. Continue to create your account.</p>;
  return <div className="space-y-3 border-t border-border pt-4" onBlurCapture={event => event.stopPropagation()}>
    {challenge && <div className="space-y-2"><Label htmlFor="signup-otp">Email verification code</Label><Input id="signup-otp" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={event => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} maxLength={6} placeholder="6-digit code" disabled={busy || remaining === 0} /><p role="status" className="text-xs text-muted-foreground">{remaining > 0 ? `Code expires in ${remaining}s. Check your inbox or spam folder.` : 'Code expired. Request a new code.'}</p><Button type="button" onClick={() => void verify()} disabled={busy || remaining === 0 || code.length !== 6}>Verify email</Button></div>}
    <Button type="button" variant="outline" onClick={() => void send()} disabled={busy || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || remaining > 0}>{busy ? 'Please wait…' : challenge ? 'Resend verification code' : 'Send verification code'}</Button>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </div>;
}
