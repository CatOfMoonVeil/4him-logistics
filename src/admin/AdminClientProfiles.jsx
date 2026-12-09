import React, { useEffect, useState } from 'react';
import {
    getAllClientProfiles,
    adminResetClientPassword,
} from '../services/authService';

export default function AdminClientProfiles() {
    const [clients, setClients] = useState([]);
    const [loading, setLoading] = useState(true);
    const [passwords, setPasswords] = useState({});
    const [busyId, setBusyId] = useState(null);
    const [statusMsg, setStatusMsg] = useState('');
    const [errorMsg, setErrorMsg] = useState('');

    async function loadClients() {
        setLoading(true);
        setErrorMsg('');
        try {
            const list = await getAllClientProfiles();
            setClients(list);
        } catch (err) {
            setErrorMsg(err.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadClients();
    }, []);

    async function handleResetPassword(clientId) {
        const newPassword = (passwords[clientId] || '').trim();
        if (newPassword.length < 8) {
            setErrorMsg('Temporary password must be at least 8 characters.');
            return;
        }

        setBusyId(clientId);
        setErrorMsg('');
        setStatusMsg('');
        try {
            await adminResetClientPassword(clientId, newPassword);
            setPasswords((prev) => ({ ...prev, [clientId]: '' }));
            setStatusMsg(`Password reset completed for client ${clientId}.`);
            await loadClients();
        } catch (err) {
            setErrorMsg(err.message);
        } finally {
            setBusyId(null);
        }
    }

    return (
        <div style={{ display: 'grid', gap: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0 }}>Client Profiles & Password Resets</h3>
                <button type="button" onClick={loadClients} disabled={loading}>
                    {loading ? 'Refreshing...' : 'Refresh'}
                </button>
            </div>

            {statusMsg && (
                <div style={{ padding: '0.75rem', borderRadius: '8px', background: 'rgba(16, 185, 129, 0.15)', color: '#34d399' }}>
                    {statusMsg}
                </div>
            )}
            {errorMsg && (
                <div style={{ padding: '0.75rem', borderRadius: '8px', background: 'rgba(239, 68, 68, 0.15)', color: '#f87171' }}>
                    {errorMsg}
                </div>
            )}

            {loading && clients.length === 0 ? (
                <p>Loading client profiles...</p>
            ) : clients.length === 0 ? (
                <p>No client accounts found.</p>
            ) : (
                <div style={{ display: 'grid', gap: '0.85rem' }}>
                    {clients.map((client) => (
                        <div
                            key={client.id}
                            style={{
                                padding: '1rem',
                                borderRadius: '10px',
                                border: client.passwordResetRequested
                                    ? '1px solid #f59e0b'
                                    : '1px solid rgba(255,255,255,0.12)',
                                display: 'grid',
                                gap: '0.6rem',
                            }}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                                <strong>{client.companyName || 'Unnamed Company'}</strong>
                                {client.passwordResetRequested && (
                                    <span style={{ padding: '0.2rem 0.6rem', borderRadius: '999px', background: 'rgba(245, 158, 11, 0.2)', color: '#fbbf24', fontSize: '0.8rem', fontWeight: 600 }}>
                    Password Reset Requested
                  </span>
                                )}
                            </div>

                            <div style={{ fontSize: '0.9rem', opacity: 0.85, display: 'grid', gap: '0.2rem' }}>
                                <span>Contact: {client.contactPerson} • {client.contactPhone}</span>
                                <span>Email: {client.email} • ID: {client.id}</span>
                                {client.passwordResetRequested && client.passwordResetNote && (
                                    <span style={{ color: '#fbbf24' }}>
                    Client Note: &ldquo;{client.passwordResetNote}&rdquo;
                  </span>
                                )}
                            </div>

                            {/* Admin Reset Password Control */}
                            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.35rem', flexWrap: 'wrap' }}>
                                <input
                                    type="text"
                                    placeholder="New password (min 8 chars)"
                                    value={passwords[client.id] || ''}
                                    onChange={(e) =>
                                        setPasswords((prev) => ({ ...prev, [client.id]: e.target.value }))
                                    }
                                    style={{ flex: '1 1 220px' }}
                                />
                                <button
                                    type="button"
                                    disabled={busyId === client.id}
                                    onClick={() => handleResetPassword(client.id)}
                                >
                                    {busyId === client.id ? 'Resetting...' : 'Reset Password'}
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}