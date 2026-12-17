'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase';
import { IconAlert, IconCheck, IconLoader, IconSparkles, IconUser } from '@/components/Icons';
import { cn } from '@/utils/format';

const MODES = [
  { id: 'signin', label: 'Sign in' },
  { id: 'signup', label: 'Create account' },
];

export default function LoginPage() {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);
    setMessage(null);

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError('Supabase is not connected. Add the keys to .env.local and restart the server.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'signin') {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
        router.push('/problems');
        router.refresh();
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
        });
        if (signUpError) throw signUpError;
        if (data?.session) {
          router.push('/problems');
          router.refresh();
        } else {
          setMessage('We sent you a confirmation email. Open it, then sign in.');
        }
      }
    } catch (caught) {
      setError(caught?.message || 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container-page py-14">
      <div className="mx-auto max-w-md">
        <div className="text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center border border-line bg-panel/60 text-brand">
            <IconUser className="h-5 w-5" />
          </span>
          <h1 className="mt-4 text-2xl font-extrabold">Your JudgeCraft account</h1>
          <p className="mt-2 text-sm text-muted">
            The account saves your progress, your weak-spot map and every attempt.
          </p>
        </div>

        {!configured ? (
          <div className="mt-6 flex items-start gap-2 border border-gold/30 bg-gold/10 px-4 py-3 text-xs leading-relaxed text-gold">
            <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Supabase is not connected, so accounts are closed for now. The site runs in demo
              mode and you can solve problems without an account.
            </span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="card mt-6 space-y-4 p-6">
          <div className="flex items-center gap-1 border border-line/70 bg-panel/40 p-1">
            {MODES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMode(item.id);
                  setError(null);
                  setMessage(null);
                }}
                className={cn(
                  'flex-1 px-3 py-2 text-xs font-bold transition-colors duration-150',
                  mode === item.id ? 'bg-surface text-ink' : 'text-muted hover:text-ink'
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div>
            <label htmlFor="email" className="text-[11px] font-semibold text-muted">
              Email
            </label>
            <input
              id="email"
              type="email"
              dir="ltr"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              className="input mt-1.5 text-left"
            />
          </div>

          <div>
            <label htmlFor="password" className="text-[11px] font-semibold text-muted">
              Password
            </label>
            <input
              id="password"
              type="password"
              dir="ltr"
              required
              minLength={6}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••"
              className="input mt-1.5 text-left"
            />
          </div>

          {error ? (
            <div className="flex items-start gap-2 border border-bad/30 bg-bad/10 px-3 py-2.5 text-xs leading-relaxed text-bad">
              <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span dir="auto">{error}</span>
            </div>
          ) : null}

          {message ? (
            <div className="flex items-start gap-2 border border-good/30 bg-good/10 px-3 py-2.5 text-xs leading-relaxed text-good">
              <IconCheck className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{message}</span>
            </div>
          ) : null}

          <button type="submit" disabled={busy || !configured} className="btn-primary w-full py-3 text-sm">
            {busy ? (
              <>
                <IconLoader className="h-4 w-4 animate-spin" />
                One moment
              </>
            ) : mode === 'signin' ? (
              'Sign in'
            ) : (
              'Create account'
            )}
          </button>

          <p className="flex items-center justify-center gap-1.5 text-[11px] text-muted">
            <IconSparkles className="h-3 w-3 text-gold" />
            Solving works without an account. An account just saves your progress.
          </p>
        </form>
      </div>
    </div>
  );
}
