import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, Check, User, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function AuthPage({ mode = 'login' }) {
  const isRegister = mode === 'register';
  const navigate = useNavigate();
  const location = useLocation();
  const { login, beginRegistration, resendRegistrationOtp, completeRegistration } = useAuth();
  const { showSuccess } = useToast();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [resendCountdown, setResendCountdown] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const from = location.state?.from?.pathname || '/dashboard';

  useEffect(() => {
    if (!challengeId || resendCountdown <= 0) return undefined;
    const timer = window.setInterval(() => {
      setResendCountdown((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [challengeId, resendCountdown]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (isRegister && !challengeId && username.trim().length < 3) {
      setError('Username must be at least 3 characters.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (isRegister && challengeId && !/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit verification code.');
      return;
    }

    setSubmitting(true);
    try {
      if (isRegister) {
        if (!challengeId) {
          const result = await beginRegistration(username.trim(), email.trim());
          setChallengeId(result.challengeId);
          setResendCountdown(result.resendAfterSeconds || 60);
          return;
        }
        await completeRegistration(challengeId, otp, password);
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

  const handleResend = async () => {
    setError('');
    setSubmitting(true);
    try {
      const result = await resendRegistrationOtp(challengeId);
      setResendCountdown(result.resendAfterSeconds || 60);
      setOtp('');
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to resend the code. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const changeRegistrationEmail = () => {
    setChallengeId('');
    setOtp('');
    setResendCountdown(0);
    setError('');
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
            {isRegister
              ? challengeId
                ? 'Verify your email'
                : 'Create your account'
              : 'Sign in to TaskFlow'}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {isRegister && challengeId
              ? `Enter the 6-digit code sent to ${email}.`
              : isRegister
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
            {isRegister && !challengeId && (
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
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="bushra_dev"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-10 pr-4 py-2 text-[13px] outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            )}

            {(!isRegister || !challengeId) && (
              <>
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
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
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
              </>
            )}

            {isRegister && challengeId && (
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Verification Code
                </label>
                <input
                  type="text"
                  required
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  pattern="\d{6}"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit code"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm tracking-widest text-center outline-none focus:ring-2 focus:ring-blue-500"
                />
                <div className="mt-3 flex items-center justify-between text-sm">
                  <button
                    type="button"
                    disabled={submitting || resendCountdown > 0}
                    onClick={handleResend}
                    className="font-medium text-taskflow-primary hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {resendCountdown > 0 ? `Resend code in ${resendCountdown}s` : 'Resend OTP'}
                  </button>
                  <button
                    type="button"
                    onClick={changeRegistrationEmail}
                    className="text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                  >
                    Change email
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg btn-accent py-2.5 text-sm font-medium text-white transition disabled:opacity-60"
            >
              {submitting
                ? isRegister
                  ? challengeId
                    ? 'Verifying...'
                    : 'Sending Code...'
                  : 'Signing In...'
                : isRegister
                ? challengeId
                  ? 'Verify & Create Account'
                  : 'Send Verification Code'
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
