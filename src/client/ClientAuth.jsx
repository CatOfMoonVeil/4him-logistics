import React, { useState } from 'react';
import { Lock, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  loginClient,
  registerClient,
  requestClientPasswordResetByEmail,
} from '../services/authService';

export default function ClientAuth({ onAuthenticated }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot'
  const [companyName, setCompanyName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetNote, setResetNote] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setSuccessMsg('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      if (mode === 'forgot') {
        await requestClientPasswordResetByEmail(email, resetNote);
        setResetNote('');
        setSuccessMsg(
            'Password reset request sent. An administrator will issue your new password.'
        );
      } else if (mode === 'register') {
        if (password !== confirmPassword) {
          throw new Error('Passwords do not match.');
        }
        const user = await registerClient({
          companyName,
          contactPerson,
          contactPhone,
          email,
          password,
        });
        onAuthenticated(user);
      } else {
        const user = await loginClient({ email, password });
        onAuthenticated(user);
      }
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
      <div className="auth-wrapper">
        <div className="auth-card">
          <div className="auth-header">
            <div className="brand-badge">4HIM LOGISTICS</div>
            <h1 style={{ fontSize: '1.3rem', marginBottom: '0.25rem' }}>
              {mode === 'forgot'
                  ? 'Request Password Reset'
                  : 'Contractor & Client Portal'}
            </h1>
            <p className="muted">
              {mode === 'forgot'
                  ? 'Enter your registered business email to notify 4HIM Admin for a password reset.'
                  : 'Sign in or register your company to order aggregates and track deliveries.'}
            </p>
          </div>

          {mode !== 'forgot' && (
              <div className="auth-switch">
                <button
                    type="button"
                    className={mode === 'login' ? 'active' : ''}
                    onClick={() => switchMode('login')}
                >
                  Sign In
                </button>
                <button
                    type="button"
                    className={mode === 'register' ? 'active' : ''}
                    onClick={() => switchMode('register')}
                >
                  Register Company
                </button>
              </div>
          )}

          {error && (
              <div className="alert-banner alert-error">
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
          )}

          {successMsg && (
              <div className="alert-banner alert-success">
                <CheckCircle2 size={16} />
                <span>{successMsg}</span>
              </div>
          )}

          <form onSubmit={handleSubmit}>
            {mode === 'register' && (
                <>
                  <div className="field">
                    <label>Company / Contractor Name</label>
                    <input
                        className="input"
                        placeholder="e.g. Cebu Apex Construction Inc."
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        required
                    />
                  </div>
                  <div className="form-grid">
                    <div className="field">
                      <label>Contact Person</label>
                      <input
                          className="input"
                          placeholder="Site Engineer / Buyer"
                          value={contactPerson}
                          onChange={(e) => setContactPerson(e.target.value)}
                          required
                      />
                    </div>
                    <div className="field">
                      <label>Contact Phone</label>
                      <input
                          className="input"
                          placeholder="09XX-XXX-XXXX"
                          value={contactPhone}
                          onChange={(e) => setContactPhone(e.target.value)}
                          required
                      />
                    </div>
                  </div>
                </>
            )}

            <div className="field">
              <label>Business Email</label>
              <input
                  type="email"
                  className="input"
                  placeholder="name@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
              />
            </div>

            {mode === 'forgot' ? (
                <div className="field">
                  <label>Note for Admin (Optional)</label>
                  <input
                      className="input"
                      placeholder="e.g., Locked out — please text new password to 0917..."
                      value={resetNote}
                      onChange={(e) => setResetNote(e.target.value)}
                  />
                </div>
            ) : (
                <div className="field">
                  <label>Password</label>
                  <input
                      type="password"
                      className="input"
                      placeholder={
                        mode === 'register' ? 'Minimum 8 characters' : 'Enter password'
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={8}
                  />
                </div>
            )}

            {mode === 'register' && (
                <div className="field">
                  <label>Confirm Password</label>
                  <input
                      type="password"
                      className="input"
                      placeholder="Re-enter password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      minLength={8}
                  />
                </div>
            )}

            <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%', marginTop: '0.5rem', padding: '0.78rem' }}
                disabled={submitting}
            >
              <Lock size={15} />
              {submitting
                  ? 'Processing...'
                  : mode === 'forgot'
                      ? 'Send Password Reset Request'
                      : mode === 'register'
                          ? 'Create Company Account'
                          : 'Sign In to Portal'}
            </button>

            {mode === 'login' && (
                <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ width: '100%', marginTop: '0.6rem', padding: '0.65rem' }}
                    onClick={() => switchMode('forgot')}
                >
                  Forgot Password?
                </button>
            )}

            {mode === 'forgot' && (
                <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ width: '100%', marginTop: '0.6rem', padding: '0.65rem' }}
                    onClick={() => switchMode('login')}
                >
                  Back to Sign In
                </button>
            )}
          </form>
        </div>
      </div>
  );
}