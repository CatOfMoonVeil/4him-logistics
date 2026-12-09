import React, { useEffect, useState } from 'react';
import {
    getClientProfile,
    updateClientProfile,
    requestClientPasswordReset,
} from '../services/authService';

export default function ClientProfilePanel({ clientUser, onProfileUpdated }) {
    const [form, setForm] = useState({
        companyName: clientUser?.companyName || '',
        contactPerson: clientUser?.contactPerson || '',
        contactPhone: clientUser?.contactPhone || '',
    });
    const [resetNote, setResetNote] = useState('');
    const [saving, setSaving] = useState(false);
    const [requestingReset, setRequestingReset] = useState(false);
    const [statusMsg, setStatusMsg] = useState('');
    const [errorMsg, setErrorMsg] = useState('');

    useEffect(() => {
        if (!clientUser?.id) return;
        getClientProfile(clientUser.id)
            .then((fresh) => {
                setForm({
                    companyName: fresh.companyName || '',
                    contactPerson: fresh.contactPerson || '',
                    contactPhone: fresh.contactPhone || '',
                });
                onProfileUpdated?.(fresh);
            })
            .catch((err) => setErrorMsg(err.message));
    }, [clientUser?.id]);

    async function handleSaveProfile(e) {
        e.preventDefault();
        setSaving(true);
        setErrorMsg('');
        setStatusMsg('');
        try {
            const updated = await updateClientProfile(clientUser.id, form);
            onProfileUpdated?.(updated);
            setStatusMsg('Company profile updated successfully.');
        } catch (err) {
            setErrorMsg(err.message);
        } finally {
            setSaving(false);
        }
    }

    async function handlePasswordResetRequest(e) {
        e.preventDefault();
        setRequestingReset(true);
        setErrorMsg('');
        setStatusMsg('');
        try {
            const updated = await requestClientPasswordReset(clientUser.id, resetNote);
            onProfileUpdated?.(updated);
            setResetNote('');
            setStatusMsg('Password reset request sent to 4HIM Admin.');
        } catch (err) {
            setErrorMsg(err.message);
        } finally {
            setRequestingReset(false);
        }
    }

    return (
        <div style={{ display: 'grid', gap: '1.5rem', maxWidth: '640px' }}>
            {statusMsg && (
                <div
                    style={{
                        padding: '0.75rem',
                        borderRadius: '8px',
                        background: 'rgba(16, 185, 129, 0.15)',
                        color: '#34d399',
                    }}
                >
                    {statusMsg}
                </div>
            )}
            {errorMsg && (
                <div
                    style={{
                        padding: '0.75rem',
                        borderRadius: '8px',
                        background: 'rgba(239, 68, 68, 0.15)',
                        color: '#f87171',
                    }}
                >
                    {errorMsg}
                </div>
            )}

            {/* Company & Contact Details (Read + Write) */}
            <form
                onSubmit={handleSaveProfile}
                style={{
                    display: 'grid',
                    gap: '0.9rem',
                    padding: '1.25rem',
                    borderRadius: '12px',
                    border: '1px solid rgba(255,255,255,0.12)',
                }}
            >
                <h3 style={{ margin: 0 }}>Company Profile</h3>
                <p style={{ margin: 0, opacity: 0.75, fontSize: '0.9rem' }}>
                    Account Email: <strong>{clientUser?.email}</strong>
                </p>

                <label style={{ display: 'grid', gap: '0.35rem' }}>
                    <span>Company Name</span>
                    <input
                        type="text"
                        value={form.companyName}
                        onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                        required
                    />
                </label>

                <label style={{ display: 'grid', gap: '0.35rem' }}>
                    <span>Contact Person</span>
                    <input
                        type="text"
                        value={form.contactPerson}
                        onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                        required
                    />
                </label>

                <label style={{ display: 'grid', gap: '0.35rem' }}>
                    <span>Contact Phone</span>
                    <input
                        type="text"
                        value={form.contactPhone}
                        onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                        required
                    />
                </label>

                <button type="submit" disabled={saving}>
                    {saving ? 'Saving...' : 'Save Profile Changes'}
                </button>
            </form>

            {/* Password Reset Request */}
            <form
                onSubmit={handlePasswordResetRequest}
                style={{
                    display: 'grid',
                    gap: '0.9rem',
                    padding: '1.25rem',
                    borderRadius: '12px',
                    border: '1px solid rgba(255,255,255,0.12)',
                }}
            >
                <h3 style={{ margin: 0 }}>Password Reset Request</h3>

                {clientUser?.passwordResetRequested ? (
                    <div
                        style={{
                            padding: '0.75rem',
                            borderRadius: '8px',
                            background: 'rgba(245, 158, 11, 0.15)',
                            color: '#fbbf24',
                        }}
                    >
                        Pending admin approval
                        {clientUser.passwordResetRequestedAt
                            ? ` (requested ${new Date(clientUser.passwordResetRequestedAt).toLocaleString()})`
                            : ''}
                        . An administrator will issue your new password.
                    </div>
                ) : (
                    <>
                        <label style={{ display: 'grid', gap: '0.35rem' }}>
                            <span>Reason / Note for Admin (optional)</span>
                            <input
                                type="text"
                                placeholder="e.g., Need temporary password reset for staff handoff"
                                value={resetNote}
                                onChange={(e) => setResetNote(e.target.value)}
                            />
                        </label>
                        <button type="submit" disabled={requestingReset}>
                            {requestingReset ? 'Submitting...' : 'Request Password Reset'}
                        </button>
                    </>
                )}
            </form>
        </div>
    );
}