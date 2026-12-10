import ClientProfilePanel from './ClientProfilePanel';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Truck,
  Package,
  MapPin,
  Calculator,
  CheckCircle2,
  Lock,
  Navigation,
  Building2,
  LogOut,
  AlertCircle,
  MessageCircle,
  User,
} from 'lucide-react';
import { DELIVERY_ZONES, TRUCK_CLASSES } from '../data/constants';
import { getClientSession, logoutClient } from '../services/authService';
import {
  loadOperationsData,
  saveOperationsData,
  subscribeToOperations,
  evaluateTruckEligibility,
  calculateEstimate,
  submitClientOrder,
  formatPHP,
  sendClientOrderMessage,
} from '../services/logisticsService';
import { fetchFleet } from '../services/fleetService';
import CebuMap from '../components/CebuMap';
import PaymentModal from '../components/PaymentModal';
import ClientAuth from './ClientAuth';
import ClientChatSupport from './ClientChatSupport';

export default function ClientApp() {
  const [clientUser, setClientUser] = useState(() => getClientSession());
  const [db, setDb] = useState(() => loadOperationsData());
  const [activeTab, setActiveTab] = useState('book'); // 'book' | 'track' | 'support' | 'profile'

  // Order form state
  const [zoneId, setZoneId] = useState(DELIVERY_ZONES[0].id);
  const [customAddress, setCustomAddress] = useState('');
  const [selectedMaterialId, setSelectedMaterialId] = useState(db.materials[0]?.id || '');
  const [volumeCubic, setVolumeCubic] = useState(8);
  const [selectedTruckClassId, setSelectedTruckClassId] = useState('10w-dump');

  // Downpayment modal state
  const [pendingOrderPayload, setPendingOrderPayload] = useState(null);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);

  // Tracking & feedback state
  const [trackedOrderId, setTrackedOrderId] = useState(null);
  const [feedback, setFeedback] = useState(null);

  // Chat support notification state
  const [lastSeenSupportAt, setLastSeenSupportAt] = useState(() => Date.now());
  const [chatToast, setChatToast] = useState(null);

  useEffect(() => {
    return subscribeToOperations((next) => setDb(next));
  }, []);

  useEffect(() => {
    let active = true;
    fetchFleet()
        .then(({ trucks, drivers }) => {
          if (!active) return;
          const next = loadOperationsData();
          next.trucks = trucks;
          next.drivers = drivers;
          saveOperationsData(next);
        })
        .catch((err) => {
          console.error('Client fleet sync failed:', err.message);
        });
    return () => {
      active = false;
    };
  }, []);

  // Only show orders belonging to the currently logged-in company
  const clientOrders = useMemo(() => {
    if (!clientUser) return [];
    return db.orders.filter((o) => o.clientId === clientUser.id);
  }, [db.orders, clientUser]);

  const clientOrderIds = useMemo(
      () => new Set(clientOrders.map((o) => o.id)),
      [clientOrders]
  );

  const unreadSupportMessages = useMemo(() => {
    const threads = (db.chatThreads || []).filter((t) => clientOrderIds.has(t.orderId));
    return threads.flatMap((thread) =>
        (thread.messages || [])
            .filter(
                (m) =>
                    m.sender === 'admin' &&
                    new Date(m.createdAt).getTime() > lastSeenSupportAt
            )
            .map((m) => ({ ...m, orderId: thread.orderId }))
    );
  }, [db.chatThreads, clientOrderIds, lastSeenSupportAt]);

  useEffect(() => {
    if (activeTab === 'support') {
      setLastSeenSupportAt(Date.now());
      setChatToast(null);
      return;
    }
    if (unreadSupportMessages.length > 0) {
      const latest = unreadSupportMessages[unreadSupportMessages.length - 1];
      setChatToast({
        orderId: latest.orderId,
        text: latest.text,
      });
    }
  }, [activeTab, unreadSupportMessages]);

  const selectedMaterial = useMemo(
      () => db.materials.find((m) => m.id === selectedMaterialId) || db.materials[0],
      [db.materials, selectedMaterialId]
  );

  const selectedZone = useMemo(
      () => DELIVERY_ZONES.find((z) => z.id === zoneId) || DELIVERY_ZONES[0],
      [zoneId]
  );

  const truckEvaluations = useMemo(() => {
    return TRUCK_CLASSES.map((tc) => ({
      truckClass: tc,
      ...evaluateTruckEligibility(tc, selectedMaterial, volumeCubic, db.trucks),
    }));
  }, [selectedMaterial, volumeCubic, db.trucks]);

  useEffect(() => {
    const current = truckEvaluations.find((e) => e.truckClass.id === selectedTruckClassId);
    if (!current || !current.allowed) {
      const firstValid = truckEvaluations.find((e) => e.allowed);
      setSelectedTruckClassId(firstValid ? firstValid.truckClass.id : '');
    }
  }, [truckEvaluations, selectedTruckClassId]);

  const selectedTruckClass = useMemo(
      () => TRUCK_CLASSES.find((t) => t.id === selectedTruckClassId) || null,
      [selectedTruckClassId]
  );

  const estimate = useMemo(
      () => calculateEstimate(selectedMaterial, selectedTruckClass, volumeCubic, selectedZone),
      [selectedMaterial, selectedTruckClass, volumeCubic, selectedZone]
  );

  const trackedOrder = useMemo(
      () => clientOrders.find((o) => o.id === trackedOrderId) || clientOrders[0] || null,
      [clientOrders, trackedOrderId]
  );

  if (!clientUser) {
    return <ClientAuth onAuthenticated={(user) => setClientUser(user)} />;
  }

  const formattedDeliverySite = customAddress?.trim()
      ? `${selectedZone.name} (${customAddress.trim()})`
      : selectedZone.name;

  const handleSignOut = () => {
    logoutClient();
    setClientUser(null);
    setTrackedOrderId(null);
    setFeedback(null);
  };

  const handleSubmitOrder = (e) => {
    e.preventDefault();
    setFeedback(null);

    if (!selectedTruckClass) {
      setFeedback({
        type: 'error',
        text: 'No truck class matches your current material and volume. Adjust volume or material.',
      });
      return;
    }

    setPendingOrderPayload({
      zoneId,
      customAddress,
      materialId: selectedMaterial.id,
      volumeCubic,
      truckClassId: selectedTruckClass.id,
    });
    setIsPaymentOpen(true);
  };

  const handleConfirmPayment = (paymentData) => {
    if (!pendingOrderPayload) return;

    try {
      const order = submitClientOrder(clientUser, pendingOrderPayload, paymentData);
      setIsPaymentOpen(false);
      setPendingOrderPayload(null);
      setTrackedOrderId(order.id);
      setCustomAddress('');
      setFeedback({
        type: 'success',
        text: `Order ${order.id} confirmed (${
            paymentData.mode === 'online'
                ? `${paymentData.channel} · Ref ${paymentData.referenceNo}`
                : `On-Site · ${paymentData.onsiteOption}`
        }). Status: ${order.status}.`,
      });
      setActiveTab('track');
    } catch (err) {
      setIsPaymentOpen(false);
      setFeedback({ type: 'error', text: err.message });
    }
  };

  return (
      <div>
        <header className="topbar">
          <div className="brand">
            <div className="brand-badge">4HIM</div>
            <div>
              <div className="brand-title">4HIM Logistics — Client Portal</div>
              <div className="brand-sub">Aggregate Hauling & Dispatch · Cebu</div>
            </div>
          </div>
          <div className="topbar-actions">
            <div className="user-pill">
              <Building2 size={14} color="#ff4d4d" />
              <strong>{clientUser.companyName}</strong>
              <span className="muted">({clientUser.contactPerson})</span>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={handleSignOut}>
              <LogOut size={14} /> Sign Out
            </button>
          </div>
        </header>

        <main className="container">
          <div className="tabs">
            <button
                className={`tab-btn ${activeTab === 'book' ? 'active' : ''}`}
                onClick={() => setActiveTab('book')}
            >
              <Package size={16} /> New Material Order
            </button>
            <button
                className={`tab-btn ${activeTab === 'track' ? 'active' : ''}`}
                onClick={() => setActiveTab('track')}
            >
              <Navigation size={16} /> Track My Orders ({clientOrders.length})
            </button>
            <button
                className={`tab-btn ${activeTab === 'support' ? 'active' : ''}`}
                onClick={() => {
                  setActiveTab('support');
                  setLastSeenSupportAt(Date.now());
                }}
            >
              <MessageCircle size={16} /> Chat Support
              {unreadSupportMessages.length > 0 && (
                  <span className="badge badge-red" style={{ marginLeft: '0.35rem' }}>
                {unreadSupportMessages.length}
              </span>
              )}
            </button>
            <button
                className={`tab-btn ${activeTab === 'profile' ? 'active' : ''}`}
                onClick={() => setActiveTab('profile')}
            >
              <User size={16} /> Profile
            </button>
          </div>

          {feedback && (
              <div
                  className={`alert-banner ${
                      feedback.type === 'success' ? 'alert-success' : 'alert-error'
                  }`}
              >
                {feedback.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                <span>{feedback.text}</span>
              </div>
          )}

          {activeTab === 'book' && (
              <form onSubmit={handleSubmitOrder} className="grid-2">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  {/* Delivery Location */}
                  <section className="card">
                    <div className="card-header">
                      <div className="card-title">
                        <MapPin size={18} color="#ff4d4d" /> 1. Delivery Site Details
                      </div>
                    </div>
                    <div className="form-grid">
                      <div className="field">
                        <label>Delivery Zone (Cebu)</label>
                        <select
                            className="select"
                            value={zoneId}
                            onChange={(e) => setZoneId(e.target.value)}
                        >
                          {DELIVERY_ZONES.map((z) => (
                              <option key={z.id} value={z.id}>
                                {z.name} ({z.distanceKm} km from hub)
                              </option>
                          ))}
                        </select>
                      </div>
                      <div className="field">
                        <label>Site Landmark / Gate Instructions (Optional)</label>
                        <input
                            className="input"
                            placeholder="e.g., Gate 2 near Tower B excavation pit"
                            value={customAddress}
                            onChange={(e) => setCustomAddress(e.target.value)}
                        />
                      </div>
                    </div>
                  </section>

                  {/* Material & Volume */}
                  <section className="card">
                    <div className="card-header">
                      <div className="card-title">
                        <Package size={18} color="#ff4d4d" /> 2. Select Aggregate Material & Volume
                      </div>
                    </div>
                    <div className="option-grid">
                      {db.materials.map((mat) => {
                        const outOfStock = mat.stockCubic <= 0;
                        const isSelected = mat.id === selectedMaterial?.id;
                        return (
                            <button
                                type="button"
                                key={mat.id}
                                disabled={outOfStock}
                                className={`option-card ${isSelected ? 'selected' : ''} ${
                                    outOfStock ? 'disabled' : ''
                                }`}
                                onClick={() => setSelectedMaterialId(mat.id)}
                            >
                              <strong style={{ fontSize: '0.92rem' }}>{mat.name}</strong>
                              <span className="muted">{mat.category}</span>
                              <div style={{ fontWeight: 800, color: '#ff4d4d', marginTop: '0.2rem' }}>
                                {formatPHP(mat.pricePerCubic)} / m³
                              </div>
                              <span className="muted">
                          Available Stock: <strong>{mat.stockCubic} m³</strong>
                        </span>
                            </button>
                        );
                      })}
                    </div>

                    <div className="field" style={{ marginTop: '1.1rem', marginBottom: 0 }}>
                      <label>
                        Order Volume: <strong style={{ color: '#fff' }}>{volumeCubic} m³</strong> (Max
                        22 m³ per single haul · Stock available: {selectedMaterial?.stockCubic ?? 0} m³)
                      </label>
                      <input
                          type="range"
                          min="1"
                          max={Math.max(1, Math.min(22, selectedMaterial?.stockCubic || 22))}
                          value={volumeCubic}
                          onChange={(e) => setVolumeCubic(Number(e.target.value))}
                          style={{ accentColor: '#e53935', cursor: 'pointer' }}
                      />
                    </div>
                  </section>

                  {/* Restricted Truck Selection */}
                  <section className="card">
                    <div className="card-header">
                      <div className="card-title">
                        <Truck size={18} color="#ff4d4d" /> 3. Choose Dump Truck Class
                      </div>
                    </div>
                    <p className="muted" style={{ marginBottom: '0.9rem' }}>
                      Truck options are automatically filtered based on your selected material (
                      <strong>{selectedMaterial?.name}</strong>) and volume (
                      <strong>{volumeCubic} m³</strong>).
                    </p>
                    <div className="option-grid">
                      {truckEvaluations.map(({ truckClass, allowed, reason, availableUnits }) => {
                        const isSelected = truckClass.id === selectedTruckClassId && allowed;
                        return (
                            <button
                                type="button"
                                key={truckClass.id}
                                disabled={!allowed}
                                className={`option-card ${isSelected ? 'selected' : ''} ${
                                    !allowed ? 'disabled' : ''
                                }`}
                                onClick={() => allowed && setSelectedTruckClassId(truckClass.id)}
                            >
                              <div
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                  }}
                              >
                                <strong style={{ fontSize: '0.9rem' }}>{truckClass.name}</strong>
                                {!allowed && <Lock size={14} color="#fca5a5" />}
                              </div>
                              <span className="muted">
                          Capacity: {truckClass.minVolume}–{truckClass.maxVolume} m³
                        </span>
                              <span className="muted">
                          Base {formatPHP(truckClass.baseFee)} + {formatPHP(truckClass.perKmRate)}/km
                        </span>
                              {!allowed ? (
                                  <div className="restriction-tag">Restricted: {reason}</div>
                              ) : (
                                  <span
                                      className={`badge ${
                                          availableUnits > 0 ? 'badge-green' : 'badge-amber'
                                      }`}
                                      style={{ marginTop: '0.35rem', width: 'fit-content' }}
                                  >
                            {reason}
                          </span>
                              )}
                            </button>
                        );
                      })}
                    </div>
                  </section>
                </div>

                {/* Cost Estimate Summary */}
                <aside className="card" style={{ position: 'sticky', top: '88px' }}>
                  <div className="card-header">
                    <div className="card-title">
                      <Calculator size={18} color="#ff4d4d" /> Cost Estimate Breakdown
                    </div>
                  </div>

                  <div className="cost-row">
                    <span>Account</span>
                    <strong>{clientUser.companyName}</strong>
                  </div>
                  <div className="cost-row">
                    <span>Material ({selectedMaterial?.name})</span>
                    <strong>
                      {volumeCubic} m³ × {formatPHP(selectedMaterial?.pricePerCubic)}
                    </strong>
                  </div>
                  <div className="cost-row">
                    <span>Material Subtotal</span>
                    <span>{formatPHP(estimate.materialCost)}</span>
                  </div>
                  <div className="cost-row">
                    <span>Truck Dispatch Base ({selectedTruckClass?.name || 'None'})</span>
                    <span>{formatPHP(estimate.baseFee)}</span>
                  </div>
                  <div className="cost-row">
                <span>
                  Distance Hauling ({selectedZone.distanceKm} km to {selectedZone.name})
                </span>
                    <span>{formatPHP(estimate.distanceFee)}</span>
                  </div>

                  <div className="cost-total">
                    <span>Total Estimate</span>
                    <span style={{ color: '#ff4d4d' }}>{formatPHP(estimate.totalCost)}</span>
                  </div>

                  <div className="cost-row" style={{ marginTop: '0.4rem' }}>
                    <span className="muted">50% Downpayment (Before Dispatch)</span>
                    <strong>{formatPHP(Math.round(estimate.totalCost * 0.5))}</strong>
                  </div>
                  <div className="cost-row" style={{ borderBottom: 'none' }}>
                    <span className="muted">50% Balance (Upon Arrival)</span>
                    <strong>
                      {formatPHP(Math.max(0, estimate.totalCost - Math.round(estimate.totalCost * 0.5)))}
                    </strong>
                  </div>

                  <button
                      type="submit"
                      className="btn btn-primary"
                      style={{ width: '100%', marginTop: '1.15rem', padding: '0.85rem' }}
                      disabled={!selectedTruckClass || volumeCubic > (selectedMaterial?.stockCubic || 0)}
                  >
                    Proceed to Downpayment & Booking
                  </button>
                </aside>
              </form>
          )}

          {activeTab === 'track' && (
              <div className="grid-2">
                <section className="card">
                  <div className="card-header">
                    <div className="card-title">
                      <MapPin size={18} color="#ff4d4d" /> Live Delivery Tracking Map
                    </div>
                  </div>

                  {trackedOrder ? (
                      <>
                        <CebuMap orders={[trackedOrder]} selectedOrderId={trackedOrder.id} />
                        <div className="grid-equal" style={{ marginTop: '1rem' }}>
                          <div className="stat-card">
                            <div className="stat-label">Order Status</div>
                            <div style={{ fontWeight: 700, marginTop: '0.25rem' }}>
                              {trackedOrder.id} ·{' '}
                              <span style={{ color: '#ff4d4d' }}>{trackedOrder.status}</span>
                            </div>
                            <div className="muted">
                              Transit Progress: {trackedOrder.progress}% · {trackedOrder.volumeCubic} m³{' '}
                              {trackedOrder.materialName}
                            </div>
                          </div>
                          <div className="stat-card">
                            <div className="stat-label">Assigned Fleet</div>
                            <div style={{ fontWeight: 700, marginTop: '0.25rem' }}>
                              {trackedOrder.assignedTruckPlate} ({trackedOrder.truckClassName})
                            </div>
                            <div className="muted">Driver: {trackedOrder.assignedDriverName}</div>
                          </div>
                        </div>
                      </>
                  ) : (
                      <div className="empty-state">
                        <p>No active orders found for {clientUser.companyName}.</p>
                        <p className="muted" style={{ marginTop: '0.35rem' }}>
                          Submit a material order to begin real-time delivery tracking.
                        </p>
                      </div>
                  )}
                </section>

                <section className="card">
                  <div className="card-header">
                    <div className="card-title">Company Order History</div>
                  </div>
                  {clientOrders.length === 0 ? (
                      <div className="empty-state">
                        <p className="muted">Your submitted orders will appear here.</p>
                      </div>
                  ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        {clientOrders.map((ord) => (
                            <div
                                key={ord.id}
                                onClick={() => setTrackedOrderId(ord.id)}
                                className={`option-card ${trackedOrder?.id === ord.id ? 'selected' : ''}`}
                            >
                              <div
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                  }}
                              >
                                <strong>{ord.id}</strong>
                                <span
                                    className={`badge ${
                                        ord.status === 'Delivered'
                                            ? 'badge-green'
                                            : ord.status === 'In Transit' || ord.status === 'Dispatched'
                                                ? 'badge-blue'
                                                : 'badge-amber'
                                    }`}
                                >
                          {ord.status}
                        </span>
                              </div>
                              <div className="muted">
                                {ord.volumeCubic} m³ {ord.materialName} · {ord.truckClassName}
                              </div>
                              <div className="muted">Destination: {ord.deliverySite}</div>
                              {ord.payment && (
                                  <div style={{ marginTop: '0.3rem', fontSize: '0.82rem' }}>
                                    <div className="muted">
                                      50% DP ({ord.payment.mode === 'online' ? ord.payment.channel : 'On-Site'}):{' '}
                                      <strong>{formatPHP(ord.payment.downPaymentAmount)}</strong> ·{' '}
                                      <strong
                                          style={{
                                            color:
                                                ord.payment.downPaymentStatus?.includes('Verified') ||
                                                ord.payment.downPaymentStatus?.includes('Collected')
                                                    ? '#4ade80'
                                                    : ord.payment.downPaymentStatus?.includes('Not Received') ||
                                                    ord.payment.downPaymentStatus?.includes('Rejected')
                                                        ? '#f87171'
                                                        : '#f59e0b',
                                          }}
                                      >
                                        {ord.payment.downPaymentStatus}
                                      </strong>
                                    </div>
                                    <div className="muted">
                                      50% On Arrival:{' '}
                                      <strong
                                          style={{
                                            color:
                                                ord.payment.balanceStatus === 'Paid Upon Arrival'
                                                    ? '#4ade80'
                                                    : '#f59e0b',
                                          }}
                                      >
                                        {ord.payment.balanceStatus === 'Paid Upon Arrival'
                                            ? 'Settled'
                                            : formatPHP(ord.payment.balanceDueOnArrival)}
                                      </strong>{' '}
                                      ({ord.payment.balanceStatus})
                                    </div>
                                  </div>
                              )}
                              <div
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    marginTop: '0.35rem',
                                  }}
                              >
                                <span className="muted">Truck: {ord.assignedTruckPlate}</span>
                                <strong style={{ color: '#ff4d4d' }}>{formatPHP(ord.totalCost)}</strong>
                              </div>
                            </div>
                        ))}
                      </div>
                  )}
                </section>
              </div>
          )}

          {activeTab === 'support' && (
              <ClientChatSupport
                  clientUser={clientUser}
                  orders={clientOrders}
                  threads={db.chatThreads || []}
                  onSendMessage={(orderId, message) =>
                      sendClientOrderMessage(clientUser, orderId, message)
                  }
              />
          )}

          {activeTab === 'profile' && (
              <ClientProfilePanel
                  clientUser={clientUser}
                  onProfileUpdated={(updatedUser) => setClientUser(updatedUser)}
              />
          )}
        </main>

        <PaymentModal
            isOpen={isPaymentOpen}
            onClose={() => setIsPaymentOpen(false)}
            totalCost={estimate.totalCost}
            deliverySite={formattedDeliverySite}
            companyName={clientUser.companyName}
            onConfirm={handleConfirmPayment}
        />

        {chatToast && activeTab !== 'support' && (
            <div
                onClick={() => {
                  setActiveTab('support');
                  setLastSeenSupportAt(Date.now());
                  setChatToast(null);
                }}
                style={{
                  position: 'fixed',
                  right: '1.25rem',
                  bottom: '1.25rem',
                  zIndex: 998,
                  maxWidth: '340px',
                  cursor: 'pointer',
                }}
                className="card"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ color: '#ff4d4d', fontSize: '0.85rem' }}>
                  New Dispatch Reply · {chatToast.orderId}
                </strong>
                <span className="badge badge-red">New</span>
              </div>
              <p className="muted" style={{ marginTop: '0.35rem', color: '#fff' }}>
                {chatToast.text}
              </p>
            </div>
        )}
      </div>
  );
}