import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, Check, User, ArrowRight } from 'lucide-react';
import isEmail from 'validator/lib/isEmail.js';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function AuthPage({ mode = 'login' }) {
  const isRegister = mode === 'register';
  const navigate = useNavigate();
  const location = useLocation();
  const { login, register } = useAuth();
  const { showSuccess } = useToast();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const from = location.state?.from?.pathname || '/dashboard';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedUsername = username.trim();
    if (isRegister && trimmedUsername.length < 3) {
      setError('Username must be at least 3 characters.');
      return;
    }
    if (isRegister && trimmedUsername.length > 30) {
      setError('Username cannot exceed 30 characters.');
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    const validEmail = isRegister
      ? isEmail(normalizedEmail)
      : /^\S+@\S+\.\S+$/.test(email.trim());
    if (!validEmail) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < (isRegister ? 8 : 6)) {
      setError(
        isRegister
          ? 'Password must be at least 8 characters.'
          : 'Password must be at least 6 characters.'
      );
      return;
    }
    if (isRegister && password.length > 128) {
      setError('Password cannot exceed 128 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (isRegister) {
        await register(trimmedUsername, normalizedEmail, password);
        showSuccess('Welcome to TaskFlow! Your account is ready.');
      } else {
        await login(email.trim(), password);
        showSuccess('Signed in successfully!');
      }
      navigate(from, { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          (isRegister ? 'Registration failed. Please try again.' : 'Invalid email or password.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center bg-taskflow-bg dark:bg-slate-950 px-4 py-12">
      <div className="max-w-md w-full mx-auto">
        <div className="text-center mb-8">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 text-lg font-semibold text-slate-900 dark:text-white"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg btn-accent text-white">
              <Check className="w-4 h-4" strokeWidth={2.5} />
            </span>
            TaskFlow
          </Link>
          <h1 className="mt-5 text-xl font-semibold text-slate-900 dark:text-white">
            {isRegister ? 'Create your account' : 'Sign in to TaskFlow'}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {isRegister
              ? 'A focused workspace for the things you want to get done.'
              : 'Pick up where you left off.'}
          </p>
        </div>

        <div className="rounded-xl bg-white dark:bg-taskflow-surfaceDark p-5 sm:p-6 border border-slate-200 dark:border-slate-800">
          {error && (
            <div className="mb-4 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 px-4 py-3 text-sm text-red-700 dark:text-red-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Username
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={30}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="bushra_dev"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-10 pr-4 py-2 text-[13px] outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-10 pr-4 py-2 text-[13px] outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={isRegister ? 8 : 6}
                  maxLength={128}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isRegister ? 'At least 8 characters' : 'Your password'}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-10 pr-10 py-2 text-[13px] outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg btn-accent py-2.5 text-sm font-medium text-white transition disabled:opacity-60"
            >
              {submitting
                ? isRegister
                  ? 'Creating Account...'
                  : 'Signing In...'
                : isRegister
                ? 'Create Account'
                : 'Sign In'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
            {isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
            <Link
              to={isRegister ? '/login' : '/register'}
              className="font-semibold text-taskflow-primary hover:underline"
            >
              {isRegister ? 'Sign In' : 'Create one'}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
