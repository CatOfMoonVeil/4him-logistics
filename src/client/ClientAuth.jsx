import React, { useState } from 'react';
import { Lock, AlertCircle } from 'lucide-react';
import { loginClient, registerClient } from '../services/authService';

export default function ClientAuth({ onAuthenticated }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [companyName, setCompanyName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      if (mode === 'register') {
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
            Contractor &amp; Client Portal
          </h1>
          <p className="muted">
            Sign in or register your company to order aggregates and track deliveries.
          </p>
        </div>

        <div className="auth-switch">
          <button
            type="button"
            className={mode === 'login' ? 'active' : ''}
            onClick={() => {
              setMode('login');
              setError('');
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            className={mode === 'register' ? 'active' : ''}
            onClick={() => {
              setMode('register');
              setError('');
            }}
          >
            Register Company
          </button>
        </div>

        {error && (
          <div className="alert-banner alert-error">
            <AlertCircle size={16} />
            <span>{error}</span>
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

          <div className="field">
            <label>Password</label>
            <input
              type="password"
              className="input"
              placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
            />
          </div>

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
              : mode === 'register'
              ? 'Create Company Account'
              : 'Sign In to Portal'}
          </button>
        </form>
      </div>
    </div>
  );
}
