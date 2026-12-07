import React, { useEffect, useState } from 'react';
import {
  X,
  Smartphone,
  Banknote,
  CheckCircle2,
  ShieldCheck,
  QrCode,
  Copy,
  Check,
} from 'lucide-react';
import { formatPHP } from '../services/logisticsService';

const PAYMENT_CHANNEL_INFO = {
  GCash: {
    accountName: '4HIM Logistics — Cebu Ops',
    accountLabel: 'GCash Mobile No.',
    accountNumber: '0917-555-4146',
    placeholder: 'e.g., GCASH-984320194',
    instruction:
      'Scan the QR code or send the exact 50% downpayment via GCash, then enter your Reference No. below.',
  },
  Maya: {
    accountName: '4HIM Logistics — Cebu Ops',
    accountLabel: 'Maya Mobile No.',
    accountNumber: '0918-555-4146',
    placeholder: 'e.g., MAYA-774120589',
    instruction:
      'Scan the QR code or transfer via Maya Wallet, then paste your transaction reference number below.',
  },
  'Bank Transfer': {
    accountName: '4HIM Logistics Corp.',
    accountLabel: 'Account Details',
    accountNumber: 'BPI · 1234-5678-90',
    placeholder: 'e.g., INSTAPAY-55201948',
    instruction:
      'Scan the QR code or transfer via InstaPay/PESONet (BDO / BPI / UnionBank), then enter the reference number.',
  },
};

export default function PaymentModal({
  isOpen,
  onClose,
  totalCost,
  deliverySite,
  companyName,
  onConfirm,
}) {
  const [mode, setMode] = useState('online'); // 'online' | 'onsite'
  const [channel, setChannel] = useState('GCash');
  const [referenceNo, setReferenceNo] = useState('');
  const [onsiteOption, setOnsiteOption] = useState('Before Dispatch (Yard/Office)');
  const [copiedAccount, setCopiedAccount] = useState(false);

  const downPaymentAmount = Math.round(totalCost * 0.5);
  const balanceDueOnArrival = Math.max(0, totalCost - downPaymentAmount);

  useEffect(() => {
    if (isOpen) {
      setMode('online');
      setChannel('GCash');
      setReferenceNo('');
      setOnsiteOption('Before Dispatch (Yard/Office)');
      setCopiedAccount(false);
    }
  }, [isOpen]);

  useEffect(() => {
    setCopiedAccount(false);
  }, [channel, mode]);

  if (!isOpen) return null;

  const activeChannelInfo = PAYMENT_CHANNEL_INFO[channel] || PAYMENT_CHANNEL_INFO.GCash;

  const handleCopyAccount = async () => {
    try {
      await navigator.clipboard.writeText(activeChannelInfo.accountNumber);
      setCopiedAccount(true);
      setTimeout(() => setCopiedAccount(false), 1800);
    } catch {
      setCopiedAccount(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onConfirm({
      mode,
      channel: mode === 'online' ? channel : 'Cash',
      referenceNo: mode === 'online' ? referenceNo.trim() : '',
      onsiteOption: mode === 'onsite' ? onsiteOption : '',
      downPaymentAmount,
      balanceDueOnArrival,
    });
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.72)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
        zIndex: 999,
      }}
    >
      <div
        className="card"
        onClick={(e) => e.stopPropagation()}
        style={{ width: '100%', maxWidth: '500px', maxHeight: '90vh', overflowY: 'auto' }}
      >
        <div className="card-header">
          <div className="card-title">
            <ShieldCheck size={18} color="#ff4d4d" /> 50% Downpayment & Arrival Terms
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div
          style={{
            background: 'rgba(255, 255, 255, 0.04)',
            borderRadius: '10px',
            padding: '0.85rem 1rem',
            marginBottom: '1rem',
          }}
        >
          <div className="cost-row">
            <span>Company</span>
            <strong>{companyName}</strong>
          </div>
          <div className="cost-row">
            <span>Delivery Location</span>
            <strong>{deliverySite}</strong>
          </div>
          <div className="cost-row">
            <span>Total Order Estimate</span>
            <strong>{formatPHP(totalCost)}</strong>
          </div>
          <div className="cost-row">
            <span>Pay Now (50% Before Dispatch)</span>
            <strong style={{ color: '#ff4d4d', fontSize: '1.05rem' }}>
              {formatPHP(downPaymentAmount)}
            </strong>
          </div>
          <div className="cost-row" style={{ borderBottom: 'none', paddingBottom: 0 }}>
            <span>Pay Upon Arrival (Remaining 50%)</span>
            <strong style={{ color: '#f59e0b' }}>{formatPHP(balanceDueOnArrival)}</strong>
          </div>
        </div>

        <div className="option-grid" style={{ gridTemplateColumns: '1fr 1fr', marginBottom: '1rem' }}>
          <button
            type="button"
            className={`option-card ${mode === 'online' ? 'selected' : ''}`}
            onClick={() => setMode('online')}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <Smartphone size={16} color="#ff4d4d" />
              <strong>Online Downpayment</strong>
            </div>
            <span className="muted">GCash, Maya, Bank Transfer</span>
          </button>

          <button
            type="button"
            className={`option-card ${mode === 'onsite' ? 'selected' : ''}`}
            onClick={() => setMode('onsite')}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <Banknote size={16} color="#4ade80" />
              <strong>On-Site Downpayment</strong>
            </div>
            <span className="muted">Cash at office/yard before dispatch</span>
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {mode === 'online' ? (
            <>
              <div className="field">
                <label>Payment Channel (50% Downpayment)</label>
                <select
                  className="select"
                  value={channel}
                  onChange={(e) => setChannel(e.target.value)}
                >
                  <option value="GCash">GCash</option>
                  <option value="Maya">Maya</option>
                  <option value="Bank Transfer">Bank Transfer (BDO / BPI / UnionBank)</option>
                </select>
              </div>

              {/* Payment Destination & QR Code Box */}
              <div
                style={{
                  display: 'flex',
                  gap: '0.9rem',
                  alignItems: 'center',
                  padding: '0.85rem',
                  borderRadius: '10px',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                  background: 'rgba(255, 255, 255, 0.03)',
                  marginBottom: '0.95rem',
                }}
              >
                <div
                  style={{
                    background: '#ffffff',
                    color: '#111111',
                    padding: '0.45rem',
                    borderRadius: '8px',
                    width: '86px',
                    height: '86px',
                    flexShrink: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.2rem',
                  }}
                >
                  <QrCode size={52} strokeWidth={1.8} />
                  <span style={{ fontSize: '0.62rem', fontWeight: 800, letterSpacing: '0.03em' }}>
                    {channel.toUpperCase()} QR
                  </span>
                </div>

                <div style={{ flex: 1, fontSize: '0.82rem', lineHeight: 1.45 }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '0.5rem',
                    }}
                  >
                    <strong style={{ color: '#ffffff' }}>{channel} Payment Details</strong>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={handleCopyAccount}
                      style={{ padding: '0.2rem 0.45rem', fontSize: '0.72rem' }}
                    >
                      {copiedAccount ? <Check size={12} /> : <Copy size={12} />}
                      {copiedAccount ? 'Copied' : 'Copy'}
                    </button>
                  </div>

                  <div className="muted">
                    Account Name: <strong style={{ color: '#e5e7eb' }}>{activeChannelInfo.accountName}</strong>
                  </div>
                  <div className="muted">
                    {activeChannelInfo.accountLabel}:{' '}
                    <strong style={{ color: '#ff4d4d' }}>{activeChannelInfo.accountNumber}</strong>
                  </div>
                  <div className="muted" style={{ fontSize: '0.75rem', marginTop: '0.2rem' }}>
                    {activeChannelInfo.instruction}
                  </div>
                </div>
              </div>

              <div className="field">
                <label>Reference / Transaction Number</label>
                <input
                  className="input"
                  required
                  placeholder={activeChannelInfo.placeholder}
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                />
              </div>
            </>
          ) : (
            <div className="field">
              <label>On-Site Downpayment Arrangement (Before Dispatch)</label>
              <select
                className="select"
                value={onsiteOption}
                onChange={(e) => setOnsiteOption(e.target.value)}
              >
                <option value="Before Dispatch (Yard/Office)">
                  Cash at Office / Yard Prior to Dispatch
                </option>
                <option value="Representative On-Site">
                  Company Representative On-Site Cash
                </option>
              </select>
            </div>
          )}

          <div className="alert-banner alert-warn" style={{ marginBottom: '1rem' }}>
            <span className="muted">
              Once your <strong>{formatPHP(downPaymentAmount)}</strong> downpayment is settled, the
              remaining <strong>{formatPHP(balanceDueOnArrival)}</strong> must be paid when the
              truck arrives at <strong>{deliverySite}</strong>.
            </span>
          </div>

          <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              <CheckCircle2 size={15} /> Confirm 50% Downpayment & Book
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}