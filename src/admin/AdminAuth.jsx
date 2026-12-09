import React, { useState } from 'react';
import { Shield, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  hasAnyAdminAccount,
  loginAdmin,
  registerAdmin,
  resetAdminPasswordWithRecoveryKey,
} from '../services/authService';

export default function AdminAuth({ onAuthenticated }) {
  const [needsInitialSetup, setNeedsInitialSetup] = useState(
      () => !hasAnyAdminAccount()
  );
  const [isForgotMode, setIsForgotMode] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [recoveryKey, setRecoveryKey] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      if (isForgotMode) {
        if (password !== confirmPassword) {
          throw new Error('New passwords do not match.');
        }
        await resetAdminPasswordWithRecoveryKey({
          email,
          recoveryKey,
          newPassword: password,
        });
        setPassword('');
        setConfirmPassword('');
        setRecoveryKey('');
        setIsForgotMode(false);
        setSuccessMsg('Admin password updated. You can now sign in with your new password.');
      } else if (needsInitialSetup) {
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
              {isForgotMode
                  ? 'Admin Password Recovery'
                  : needsInitialSetup
                      ? 'Initial Administrator Setup'
                      : 'Operations & Dispatch Sign In'}
            </h1>
            <p className="muted">
              {isForgotMode
                  ? 'Enter your admin email and deployment recovery key to set a new password.'
                  : needsInitialSetup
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

          {successMsg && (
              <div className="alert-banner alert-success">
                <CheckCircle2 size={16} />
                <span>{successMsg}</span>
              </div>
          )}

          <form onSubmit={handleSubmit}>
            {needsInitialSetup && !isForgotMode && (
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

            {isForgotMode && (
                <div className="field">
                  <label>Admin Recovery Key</label>
                  <input
                      type="password"
                      className="input"
                      placeholder="Enter VITE_ADMIN_RECOVERY_KEY"
                      value={recoveryKey}
                      onChange={(e) => setRecoveryKey(e.target.value)}
                      required
                  />
                </div>
            )}

            <div className="field">
              <label>{isForgotMode ? 'New Password' : 'Password'}</label>
              <input
                  type="password"
                  className="input"
                  placeholder={
                    isForgotMode || needsInitialSetup
                        ? 'Minimum 8 characters'
                        : 'Enter admin password'
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
              />
            </div>

            {(needsInitialSetup || isForgotMode) && (
                <div className="field">
                  <label>
                    {isForgotMode ? 'Confirm New Password' : 'Confirm Password'}
                  </label>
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
                  : isForgotMode
                      ? 'Reset Admin Password'
                      : needsInitialSetup
                          ? 'Create Master Admin Account'
                          : 'Sign In to Admin Console'}
            </button>

            {!needsInitialSetup && !isForgotMode && (
                <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ width: '100%', marginTop: '0.6rem', padding: '0.65rem' }}
                    onClick={() => {
                      setIsForgotMode(true);
                      setError('');
                      setSuccessMsg('');
                      setPassword('');
                    }}
                >
                  Forgot Password?
                </button>
            )}

            {isForgotMode && (
                <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ width: '100%', marginTop: '0.6rem', padding: '0.65rem' }}
                    onClick={() => {
                      setIsForgotMode(false);
                      setError('');
                      setPassword('');
                      setConfirmPassword('');
                      setRecoveryKey('');
                    }}
                >
                  Back to Admin Sign In
                </button>
            )}
          </form>
        </div>
      </div>
  );
}