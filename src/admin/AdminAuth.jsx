import React, { useState } from 'react';
import { Shield, AlertCircle } from 'lucide-react';
import {
  hasAnyAdminAccount,
  loginAdmin,
  registerAdmin,
} from '../services/authService';

export default function AdminAuth({ onAuthenticated }) {
  const [needsInitialSetup, setNeedsInitialSetup] = useState(() => !hasAnyAdminAccount());
  const [fullName, setFullName] = useState('');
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
      if (needsInitialSetup) {
        if (password !== confirmPassword) {
          throw new Error('Passwords do not match.');
        }
        const admin = await registerAdmin({ fullName, email, password });
        setNeedsInitialSetup(false);
        onAuthenticated(admin);
      } else {
        const admin = await loginAdmin({ email, password });
        onAuthenticated(admin);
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
          <div className="brand-badge">4HIM ADMIN</div>
          <h1 style={{ fontSize: '1.3rem', marginBottom: '0.25rem' }}>
            {needsInitialSetup ? 'Initial Administrator Setup' : 'Operations & Dispatch Sign In'}
          </h1>
          <p className="muted">
            {needsInitialSetup
              ? 'No administrator account exists yet. Create the master admin account to lock this console.'
              : 'Restricted to authorized 4HIM Logistics staff. Customer accounts are not permitted.'}
          </p>
        </div>

        {error && (
          <div className="alert-banner alert-error">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {needsInitialSetup && (
            <div className="field">
              <label>Administrator Full Name</label>
              <input
                className="input"
                placeholder="e.g. Operations Manager"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
          )}

          <div className="field">
            <label>Admin Email</label>
            <input
              type="email"
              className="input"
              placeholder="admin@4himlogistics.com"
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
              placeholder={needsInitialSetup ? 'Minimum 8 characters' : 'Enter admin password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
            />
          </div>

          {needsInitialSetup && (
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
            <Shield size={15} />
            {submitting
              ? 'Verifying...'
              : needsInitialSetup
              ? 'Create Master Admin Account'
              : 'Sign In to Admin Console'}
          </button>
        </form>
      </div>
    </div>
  );
}
