'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  LoginFormSchema,
  RegisterFormSchema,
  type LoginFormInput,
  type RegisterFormInput,
} from '@codetoscale/contracts';
import { loginWithApi, registerWithApi } from '@/lib/apiClient';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';

export default function AuthFormView({ mode }: { mode: 'login' | 'register' }) {
  const isRegister = mode === 'register';
  const router = useRouter();
  const { refreshAuth } = useAuth();
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<RegisterFormInput>({
    resolver: zodResolver(isRegister ? RegisterFormSchema : (LoginFormSchema as unknown as typeof RegisterFormSchema)),
    defaultValues: { fullName: '', email: '', password: '' },
  });

  async function onSubmit(values: RegisterFormInput | LoginFormInput) {
    setServerError('');
    setSubmitting(true);
    const res = isRegister
      ? await registerWithApi(values as RegisterFormInput)
      : await loginWithApi({ email: values.email, password: values.password });
    setSubmitting(false);

    if (!res.ok || !res.data?.user) {
      setServerError(res.error || 'Authentication failed. Ensure the Fastify API is running.');
      return;
    }

    await refreshAuth();
    router.push(res.data.user.role === 'admin' ? '/admin/' : '/');
  }

  return (
    <div className="ed-page">
      <header className="ed-header">
        <div className="ed-container ed-header__inner">
          <a href="/" className="ed-brand">
            <img src="/logo.jpg" alt="Code to Scale" width={38} height={38} className="ed-brand__logo" />
            <div>
              <strong>Code to Scale</strong>
              <small>Engineering Academy</small>
            </div>
          </a>
          <nav className="ed-nav" aria-label="Auth Navigation">
            <a href="/">← Back to Academy</a>
            <a href="/login/" className={!isRegister ? 'is-active' : ''}>Sign In</a>
            <a href="/register/" className={isRegister ? 'is-active' : ''}>Create Account</a>
          </nav>
        </div>
      </header>

      <main className="ed-container" style={{ maxWidth: 480, padding: '64px 24px 96px' }}>
        <div
          style={{
            background: 'var(--ed-card)',
            border: '1px solid var(--ed-border)',
            borderRadius: 12,
            padding: '36px 32px',
            boxShadow: 'var(--ed-shadow)',
          }}
        >
          <span className="ed-eyebrow-pill">{isRegister ? 'NEW LEARNER ACCOUNT' : 'ACCOUNT SIGN IN'}</span>
          <h1
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 34,
              margin: '6px 0 8px',
              color: 'var(--ed-heading)',
            }}
          >
            {isRegister ? 'Join Code to Scale' : 'Welcome Back'}
          </h1>
          <p style={{ margin: '0 0 24px', color: 'var(--ed-body)', fontSize: 15 }}>
            {isRegister
              ? 'Sync your 159-lesson progress, 20 Design Lab drafts, and AI Interview scorecards in PostgreSQL.'
              : 'Sign in with your learner or admin account to sync progress or open the Admin Portal.'}
          </p>

          {serverError && (
            <div
              role="alert"
              style={{
                padding: '12px 14px',
                borderRadius: 10,
                background: 'var(--warn-bg)',
                border: '1px solid var(--warn-line)',
                color: 'var(--warn-ink)',
                fontSize: 13.5,
                marginBottom: 18,
              }}
            >
              {serverError}
            </div>
          )}

          <form onSubmit={form.handleSubmit(onSubmit)} style={{ display: 'grid', gap: 16 }}>
            {isRegister && (
              <label className="iv-field">
                <span>Full Name</span>
                <input
                  type="text"
                  placeholder="Alex Nguyen"
                  {...form.register('fullName')}
                />
                {form.formState.errors.fullName && (
                  <small style={{ color: '#ff0844' }}>{form.formState.errors.fullName.message}</small>
                )}
              </label>
            )}

            <label className="iv-field">
              <span>Email Address</span>
              <input
                type="email"
                placeholder="you@codetoscale.dev"
                autoComplete="email"
                {...form.register('email')}
              />
              {form.formState.errors.email && (
                <small style={{ color: '#ff0844' }}>{form.formState.errors.email.message}</small>
              )}
            </label>

            <label className="iv-field">
              <span>Password</span>
              <input
                type="password"
                placeholder="At least 8 characters"
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                {...form.register('password')}
              />
              {form.formState.errors.password && (
                <small style={{ color: '#ff0844' }}>{form.formState.errors.password.message}</small>
              )}
            </label>

            <Button type="submit" variant="coral" size="lg" disabled={submitting} className="w-full mt-2">
              {submitting ? 'Please wait...' : isRegister ? 'Create Account' : 'Sign In'}
            </Button>
          </form>

          <p style={{ marginTop: 20, fontSize: 14, textAlign: 'center', color: 'var(--ed-body)' }}>
            {isRegister ? (
              <>
                Already have an account? <a href="/login/" style={{ color: 'var(--ed-royal)', fontWeight: 700 }}>Sign In</a>
              </>
            ) : (
              <>
                New to Code to Scale? <a href="/register/" style={{ color: 'var(--ed-royal)', fontWeight: 700 }}>Create Account</a>
              </>
            )}
          </p>
        </div>
      </main>
    </div>
  );
}
