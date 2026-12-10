import AdminClientProfiles from './AdminClientProfiles';
import React, { useEffect, useState } from 'react';
import {
  ShieldAlert,
  Boxes,
  Truck,
  Users,
  MapPin,
  MessageCircle,
  Sliders,
  Plus,
  LogOut,
  Shield,
} from 'lucide-react';
import { TRUCK_CLASSES } from '../data/constants';
import { getAdminSession, logoutAdmin } from '../services/authService';
import {
  loadOperationsData,
  saveOperationsData,
  subscribeToOperations,
  formatPHP,
  sendAdminOrderMessage,
  updateDownPaymentStatus,
  markBalancePaidOnArrival,
} from '../services/logisticsService';
import CebuMap from '../components/CebuMap';
import AdminAuth from './AdminAuth';
import AdminChatSupport from './AdminChatSupport';
import {
  fetchFleet,
  addTruckToDb,
  addDriverToDb,
  updateTruckStatusInDb,
  updateDriverStatusInDb,
} from '../services/fleetService';

export default function AdminApp() {
  const [adminUser, setAdminUser] = useState(() => getAdminSession());
  const [db, setDb] = useState(() => loadOperationsData());
  const [activeTab, setActiveTab] = useState('dispatch');
  const [selectedOrderId, setSelectedOrderId] = useState(null);

  const [newTruckPlate, setNewTruckPlate] = useState('');
  const [newTruckClass, setNewTruckClass] = useState(TRUCK_CLASSES[0].id);
  const [newDriverName, setNewDriverName] = useState('');
  const [newDriverPhone, setNewDriverPhone] = useState('');

  const [lastSeenAdminChatAt, setLastSeenAdminChatAt] = useState(() => Date.now());
  const [adminChatToast, setAdminChatToast] = useState(null);
  const [fleetError, setFleetError] = useState('');

  useEffect(() => {
    return subscribeToOperations((next) => setDb(next));
  }, []);

  useEffect(() => {
    let active = true;
    fetchFleet()
        .then(({ trucks, drivers }) => {
          if (!active) return;
          if (trucks.length > 0 || drivers.length > 0) {
            const next = loadOperationsData();
            if (trucks.length > 0) next.trucks = trucks;
            if (drivers.length > 0) next.drivers = drivers;
            saveOperationsData(next);
          }
        })
        .catch((err) => {
          if (active) setFleetError(`Fleet sync failed: ${err.message}`);
        });
    return () => {
      active = false;
    };
  }, []);

  const unreadClientMessages = (db.chatThreads || []).flatMap((thread) =>
      (thread.messages || [])
          .filter(
              (m) =>
                  m.sender === 'client' &&
                  new Date(m.createdAt).getTime() > lastSeenAdminChatAt
          )
          .map((m) => ({
            ...m,
            orderId: thread.orderId,
            companyName: thread.companyName,
          }))
  );

  useEffect(() => {
    if (activeTab === 'chat') {
      setLastSeenAdminChatAt(Date.now());
      setAdminChatToast(null);
      return;
    }
    if (unreadClientMessages.length > 0) {
      const latest = unreadClientMessages[unreadClientMessages.length - 1];
      setAdminChatToast({
        orderId: latest.orderId,
        companyName: latest.companyName,
        text: latest.text,
      });
    }
  }, [activeTab, unreadClientMessages.length]);

  if (!adminUser) {
    return <AdminAuth onAuthenticated={(admin) => setAdminUser(admin)} />;
  }

  const handleSignOut = () => {
    logoutAdmin();
    setAdminUser(null);
  };

  const toggleAutoDispatch = () => {
    const next = loadOperationsData();
    next.autoDispatch = !next.autoDispatch;
    saveOperationsData(next);
  };

  const updateMaterialField = (matId, field, value) => {
    const next = loadOperationsData();
    const mat = next.materials.find((m) => m.id === matId);
    if (!mat) return;
    mat[field] = Math.max(0, Number(value) || 0);
    saveOperationsData(next);
  };

  const quickRestock = (matId, amount) => {
    const next = loadOperationsData();
    const mat = next.materials.find((m) => m.id === matId);
    if (!mat) return;
    mat.stockCubic += amount;
    saveOperationsData(next);
  };

  const updateTruckStatus = async (truckId, status) => {
    setFleetError('');
    try {
      await updateTruckStatusInDb(truckId, status);
      const next = loadOperationsData();
      const t = next.trucks.find((x) => x.id === truckId);
      if (t) t.status = status;
      saveOperationsData(next);
    } catch (err) {
      setFleetError(`Could not update truck status: ${err.message}`);
    }
  };

  const updateDriverStatus = async (driverId, status) => {
    setFleetError('');
    try {
      await updateDriverStatusInDb(driverId, status);
      const next = loadOperationsData();
      const d = next.drivers.find((x) => x.id === driverId);
      if (d) d.status = status;
      saveOperationsData(next);
    } catch (err) {
      setFleetError(`Could not update driver status: ${err.message}`);
    }
  };

  const handleAddTruck = async (e) => {
    e.preventDefault();
    if (!newTruckPlate.trim()) return;
    setFleetError('');
    try {
      const added = await addTruckToDb({
        plate: newTruckPlate,
        classId: newTruckClass,
      });
      const next = loadOperationsData();
      next.trucks.push(added);
      saveOperationsData(next);
      setNewTruckPlate('');
    } catch (err) {
      setFleetError(`Could not add truck: ${err.message}`);
    }
  };

  const handleAddDriver = async (e) => {
    e.preventDefault();
    if (!newDriverName.trim()) return;
    setFleetError('');
    try {
      const added = await addDriverToDb({
        name: newDriverName,
        phone: newDriverPhone,
      });
      const next = loadOperationsData();
      next.drivers.push(added);
      saveOperationsData(next);
      setNewDriverName('');
      setNewDriverPhone('');
    } catch (err) {
      setFleetError(`Could not add driver: ${err.message}`);
    }
  };

  const assignFleetManually = (orderId, truckId, driverId) => {
    const next = loadOperationsData();
    const order = next.orders.find((o) => o.id === orderId);
    if (!order) return;

    if (order.assignedTruckId) {
      const prevT = next.trucks.find((t) => t.id === order.assignedTruckId);
      if (prevT) prevT.status = 'Available';
    }
    if (order.assignedDriverId) {
      const prevD = next.drivers.find((d) => d.id === order.assignedDriverId);
      if (prevD) prevD.status = 'Available';
    }

    const truck = next.trucks.find((t) => t.id === truckId);
    const driver = next.drivers.find((d) => d.id === driverId);

    if (truck) {
      truck.status = 'On Haul';
      order.assignedTruckId = truck.id;
      order.assignedTruckPlate = truck.plate;
    } else {
      order.assignedTruckId = null;
      order.assignedTruckPlate = 'Unassigned';
    }

    if (driver) {
      driver.status = 'On Duty';
      order.assignedDriverId = driver.id;
      order.assignedDriverName = driver.name;
    } else {
      order.assignedDriverId = null;
      order.assignedDriverName = 'Unassigned';
    }

    if (truck && driver) {
      order.status = 'Dispatched';
      order.progress = Math.max(order.progress || 0, 10);
      order.dispatchMode = 'Manual Override';
    }
    saveOperationsData(next);
  };

  const updateOrderTransit = (orderId, nextStatus, nextProgress) => {
    const next = loadOperationsData();
    const order = next.orders.find((o) => o.id === orderId);
    if (!order) return;

    order.status = nextStatus;
    order.progress = nextProgress;

    if (nextStatus === 'Delivered') {
      order.progress = 100;
      const truck = next.trucks.find((t) => t.id === order.assignedTruckId);
      const driver = next.drivers.find((d) => d.id === order.assignedDriverId);
      if (truck) truck.status = 'Available';
      if (driver) driver.status = 'Available';
    }
    saveOperationsData(next);
  };

  const activeHauls = db.orders.filter(
      (o) => o.status === 'Dispatched' || o.status === 'In Transit'
  );
  const availableTrucks = db.trucks.filter((t) => t.status === 'Available').length;
  const availableDrivers = db.drivers.filter((d) => d.status === 'Available').length;
  const totalRevenue = db.orders.reduce((sum, o) => sum + (o.totalCost || 0), 0);

  return (
      <div>
        <header className="topbar">
          <div className="brand">
            <div className="brand-badge">ADMIN</div>
            <div>
              <div className="brand-title">4HIM Logistics — Operations & Dispatch Console</div>
              <div className="brand-sub">Stock Control · Fleet Override · Live Dispatched Orders</div>
            </div>
          </div>
          <div className="topbar-actions">
            <div className="user-pill">
              <Shield size={14} color="#ff4d4d" />
              <strong>{adminUser.fullName}</strong>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={handleSignOut}>
              <LogOut size={14} /> Sign Out
            </button>
          </div>
        </header>

        <main className="container">
          <div className="stats-row">
            <div className="stat-card">
              <div className="stat-label">Active Dispatched Hauls</div>
              <div className="stat-value" style={{ color: '#ff4d4d' }}>
                {activeHauls.length}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Available Trucks</div>
              <div className="stat-value">
                {availableTrucks} / {db.trucks.length}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Available Drivers</div>
              <div className="stat-value">
                {availableDrivers} / {db.drivers.length}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Total Booked Revenue (PHP)</div>
              <div className="stat-value" style={{ color: '#4ade80' }}>
                {formatPHP(totalRevenue)}
              </div>
            </div>
          </div>

          {/* Automatic vs Manual Override Switch */}
          <div className="toggle-box" style={{ marginBottom: '1.25rem' }}>
            <div>
              <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Sliders size={16} color="#ff4d4d" />
                Dispatch Mode:{' '}
                {db.autoDispatch ? 'Automatic Assignment (Default)' : 'Manual Override Active'}
              </div>
              <div className="muted">
                {db.autoDispatch
                    ? 'Incoming client orders automatically assign the first available matching truck and driver.'
                    : 'Manual Override active: incoming orders hold in Pending Dispatch and fleet statuses are unlocked for manual editing.'}
              </div>
            </div>
            <button className="btn btn-primary btn-sm" onClick={toggleAutoDispatch}>
              Switch to {db.autoDispatch ? 'Manual Override' : 'Automatic Mode'}
            </button>
          </div>

          <div className="tabs">
            <button
                className={`tab-btn ${activeTab === 'dispatch' ? 'active' : ''}`}
                onClick={() => setActiveTab('dispatch')}
            >
              <MapPin size={16} /> Dispatched Orders & Tracking ({db.orders.length})
            </button>
            <button
                className={`tab-btn ${activeTab === 'stock' ? 'active' : ''}`}
                onClick={() => setActiveTab('stock')}
            >
              <Boxes size={16} /> Material Stock Editor
            </button>
            <button
                className={`tab-btn ${activeTab === 'fleet' ? 'active' : ''}`}
                onClick={() => setActiveTab('fleet')}
            >
              <Truck size={16} /> Trucks & Drivers ({db.trucks.length} / {db.drivers.length})
            </button>
            <button
                className={`tab-btn ${activeTab === 'chat' ? 'active' : ''}`}
                onClick={() => {
                  setActiveTab('chat');
                  setLastSeenAdminChatAt(Date.now());
                }}
            >
              <MessageCircle size={16} /> Chat Support
              {unreadClientMessages.length > 0 && (
                  <span className="badge badge-red" style={{ marginLeft: '0.35rem' }}>
                {unreadClientMessages.length}
              </span>
              )}
            </button>
            <button
                className={`tab-btn ${activeTab === 'profiles' ? 'active' : ''}`}
                onClick={() => setActiveTab('profiles')}
            >
              <Users size={16} /> Client Profiles
            </button>
          </div>

          {activeTab === 'chat' && (
              <AdminChatSupport
                  threads={db.chatThreads || []}
                  bookings={db.orders}
                  onSendAdminMessage={sendAdminOrderMessage}
              />
          )}

          {activeTab === 'profiles' && <AdminClientProfiles />}

          {/* TAB 1: DISPATCHED ORDERS & MAP */}
          {activeTab === 'dispatch' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <section className="card">
                  <div className="card-header">
                    <div className="card-title">
                      <MapPin size={18} color="#ff4d4d" /> Live Fleet & Order Map
                    </div>
                    {selectedOrderId && (
                        <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => setSelectedOrderId(null)}
                        >
                          Show All Routes
                        </button>
                    )}
                  </div>
                  <CebuMap orders={db.orders} selectedOrderId={selectedOrderId} />
                </section>

                <section className="card">
                  <div className="card-header">
                    <div className="card-title">Dispatched Orders & Company Details</div>
                  </div>
                  {db.orders.length === 0 ? (
                      <div className="empty-state">
                        <p>No client orders have been placed yet.</p>
                        <p className="muted" style={{ marginTop: '0.3rem' }}>
                          Orders submitted by registered companies will appear here automatically.
                        </p>
                      </div>
                  ) : (
                      <div className="table-wrap">
                        <table>
                          <thead>
                          <tr>
                            <th>Order ID</th>
                            <th>Company & Contact</th>
                            <th>Order Details</th>
                            <th>Delivery Site</th>
                            <th>Truck & Driver</th>
                            <th>Payment (50% / 50%)</th>
                            <th>Dispatch Progress</th>
                          </tr>
                          </thead>
                          <tbody>
                          {db.orders.map((ord) => {
                            const matchingTrucks = db.trucks.filter(
                                (t) =>
                                    t.classId === ord.truckClassId &&
                                    (t.status === 'Available' || t.id === ord.assignedTruckId)
                            );
                            const selectableDrivers = db.drivers.filter(
                                (d) => d.status === 'Available' || d.id === ord.assignedDriverId
                            );

                            return (
                                <tr
                                    key={ord.id}
                                    onClick={() => setSelectedOrderId(ord.id)}
                                    style={{ cursor: 'pointer' }}
                                >
                                  <td>
                                    <strong>{ord.id}</strong>
                                    <div className="muted">{ord.createdAt}</div>
                                    <span className="badge badge-blue" style={{ marginTop: '0.2rem' }}>
                                {ord.dispatchMode}
                              </span>
                                  </td>
                                  <td>
                                    <strong>{ord.companyName}</strong>
                                    <div className="muted">{ord.contactPerson}</div>
                                    <div className="muted">{ord.contactPhone}</div>
                                    <div className="muted">{ord.clientEmail}</div>
                                  </td>
                                  <td>
                                    <strong>
                                      {ord.volumeCubic} m³ {ord.materialName}
                                    </strong>
                                    <div className="muted">{ord.truckClassName}</div>
                                  </td>
                                  <td>
                                    {ord.deliverySite}
                                    <div className="muted">{ord.distanceKm} km from hub</div>
                                  </td>
                                  <td onClick={(e) => e.stopPropagation()}>
                                    {!db.autoDispatch ||
                                    ord.status.startsWith('Pending') ||
                                    ord.status.startsWith('Queued') ? (
                                        <div
                                            style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}
                                        >
                                          <select
                                              className="select"
                                              style={{ padding: '0.35rem' }}
                                              value={ord.assignedTruckId || ''}
                                              onChange={(e) =>
                                                  assignFleetManually(
                                                      ord.id,
                                                      e.target.value,
                                                      ord.assignedDriverId
                                                  )
                                              }
                                          >
                                            <option value="">-- Assign Truck --</option>
                                            {matchingTrucks.map((t) => (
                                                <option key={t.id} value={t.id}>
                                                  {t.plate} ({t.status})
                                                </option>
                                            ))}
                                          </select>
                                          <select
                                              className="select"
                                              style={{ padding: '0.35rem' }}
                                              value={ord.assignedDriverId || ''}
                                              onChange={(e) =>
                                                  assignFleetManually(
                                                      ord.id,
                                                      ord.assignedTruckId,
                                                      e.target.value
                                                  )
                                              }
                                          >
                                            <option value="">-- Assign Driver --</option>
                                            {selectableDrivers.map((d) => (
                                                <option key={d.id} value={d.id}>
                                                  {d.name}
                                                </option>
                                            ))}
                                          </select>
                                        </div>
                                    ) : (
                                        <>
                                          <strong>{ord.assignedTruckPlate}</strong>
                                          <div className="muted">{ord.assignedDriverName}</div>
                                        </>
                                    )}
                                  </td>
                                  <td onClick={(e) => e.stopPropagation()}>
                                    <strong style={{ color: '#ff4d4d' }}>
                                      Total: {formatPHP(ord.totalCost)}
                                    </strong>
                                    {ord.payment && (
                                        <div style={{ marginTop: '0.3rem', fontSize: '0.8rem' }}>
                                          <div className="muted">
                                            DP (50%):{' '}
                                            <strong>{formatPHP(ord.payment.downPaymentAmount)}</strong> (
                                            {ord.payment.mode === 'online'
                                                ? `${ord.payment.channel}${
                                                    ord.payment.referenceNo
                                                        ? ` · ${ord.payment.referenceNo}`
                                                        : ''
                                                }`
                                                : `On-Site · ${ord.payment.onsiteOption}`}
                                            )
                                          </div>
                                          <span
                                              className={`badge ${
                                                  ord.payment.downPaymentStatus?.includes('Verified') ||
                                                  ord.payment.downPaymentStatus?.includes('Collected')
                                                      ? 'badge-green'
                                                      : ord.payment.downPaymentStatus?.includes('Not Received') ||
                                                      ord.payment.downPaymentStatus?.includes('Rejected')
                                                          ? 'badge-red'
                                                          : 'badge-amber'
                                              }`}
                                              style={{ marginTop: '0.2rem' }}
                                          >
                                    {ord.payment.downPaymentStatus}
                                  </span>

                                          {!ord.payment.downPaymentStatus?.includes('Verified') &&
                                              !ord.payment.downPaymentStatus?.includes('Collected') && (
                                                  <div
                                                      style={{
                                                        display: 'flex',
                                                        flexWrap: 'wrap',
                                                        gap: '0.3rem',
                                                        marginTop: '0.25rem',
                                                      }}
                                                  >
                                                    <button
                                                        type="button"
                                                        className="btn btn-secondary btn-sm"
                                                        onClick={() =>
                                                            updateDownPaymentStatus(
                                                                ord.id,
                                                                ord.payment.mode === 'online'
                                                                    ? 'Downpayment Verified'
                                                                    : 'Downpayment Collected On-Site'
                                                            )
                                                        }
                                                    >
                                                      {ord.payment.mode === 'online'
                                                          ? 'Verify 50% DP'
                                                          : 'Confirm On-Site DP'}
                                                    </button>

                                                    {ord.payment.downPaymentStatus !==
                                                        'Downpayment Not Received' && (
                                                            <button
                                                                type="button"
                                                                className="btn btn-secondary btn-sm"
                                                                style={{
                                                                  color: '#fca5a5',
                                                                  borderColor: 'rgba(239, 68, 68, 0.4)',
                                                                }}
                                                                onClick={() =>
                                                                    updateDownPaymentStatus(
                                                                        ord.id,
                                                                        'Downpayment Not Received'
                                                                    )
                                                                }
                                                            >
                                                              Not Received
                                                            </button>
                                                        )}
                                                  </div>
                                              )}

                                          <div className="muted" style={{ marginTop: '0.35rem' }}>
                                            Arrival (50%):{' '}
                                            <strong>
                                              {ord.payment.balanceStatus === 'Paid Upon Arrival'
                                                  ? 'Paid'
                                                  : formatPHP(ord.payment.balanceDueOnArrival)}
                                            </strong>
                                          </div>
                                          {ord.payment.balanceStatus !== 'Paid Upon Arrival' ? (
                                              <button
                                                  type="button"
                                                  className="btn btn-secondary btn-sm"
                                                  style={{ marginTop: '0.2rem', display: 'block' }}
                                                  onClick={() => markBalancePaidOnArrival(ord.id)}
                                              >
                                                Mark 50% Paid on Arrival
                                              </button>
                                          ) : (
                                              <span
                                                  className="badge badge-green"
                                                  style={{ marginTop: '0.2rem' }}
                                              >
                                      Paid Upon Arrival
                                    </span>
                                          )}
                                        </div>
                                    )}
                                  </td>
                                  <td onClick={(e) => e.stopPropagation()}>
                                    <div
                                        style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}
                                    >
                                <span
                                    className={`badge ${
                                        ord.status === 'Delivered'
                                            ? 'badge-green'
                                            : ord.status === 'In Transit' || ord.status === 'Dispatched'
                                                ? 'badge-blue'
                                                : 'badge-amber'
                                    }`}
                                >
                                  {ord.status} ({ord.progress}%)
                                </span>

                                      {(ord.status === 'Dispatched' || ord.status === 'In Transit') && (
                                          <>
                                            <input
                                                type="range"
                                                min="10"
                                                max="95"
                                                value={ord.progress}
                                                onChange={(e) =>
                                                    updateOrderTransit(
                                                        ord.id,
                                                        'In Transit',
                                                        Number(e.target.value)
                                                    )
                                                }
                                                style={{ accentColor: '#e53935' }}
                                            />
                                            <button
                                                className="btn btn-primary btn-sm"
                                                onClick={() => updateOrderTransit(ord.id, 'Delivered', 100)}
                                            >
                                              Confirm Delivered
                                            </button>
                                          </>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                            );
                          })}
                          </tbody>
                        </table>
                      </div>
                  )}
                </section>
              </div>
          )}

          {/* TAB 2: MATERIAL STOCK EDITOR */}
          {activeTab === 'stock' && (
              <section className="card">
                <div className="card-header">
                  <div className="card-title">
                    <Boxes size={18} color="#ff4d4d" /> Quarry Material Stock & Pricing
                  </div>
                  <span className="muted">Updates sync immediately to the Client Portal</span>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                    <tr>
                      <th>Material</th>
                      <th>Category</th>
                      <th>Price / m³ (PHP)</th>
                      <th>Current Stock (m³)</th>
                      <th>Capacity</th>
                      <th>Restock</th>
                    </tr>
                    </thead>
                    <tbody>
                    {db.materials.map((mat) => {
                      const pct = Math.min(100, Math.round((mat.stockCubic / mat.maxStock) * 100));
                      const barColor = pct < 25 ? '#e53935' : pct < 55 ? '#f59e0b' : '#22c55e';
                      return (
                          <tr key={mat.id}>
                            <td>
                              <strong>{mat.name}</strong>
                              <div className="muted">{mat.quarryNote}</div>
                            </td>
                            <td>{mat.category}</td>
                            <td>
                              <input
                                  type="number"
                                  className="input"
                                  style={{ width: '110px' }}
                                  value={mat.pricePerCubic}
                                  onChange={(e) =>
                                      updateMaterialField(mat.id, 'pricePerCubic', e.target.value)
                                  }
                              />
                            </td>
                            <td>
                              <input
                                  type="number"
                                  className="input"
                                  style={{ width: '110px' }}
                                  value={mat.stockCubic}
                                  onChange={(e) =>
                                      updateMaterialField(mat.id, 'stockCubic', e.target.value)
                                  }
                              />
                            </td>
                            <td style={{ minWidth: '160px' }}>
                              <div
                                  style={{
                                    fontSize: '0.78rem',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                  }}
                              >
                                <span>{pct}%</span>
                                <span className="muted">Max {mat.maxStock} m³</span>
                              </div>
                              <div className="stock-bar-bg">
                                <div
                                    className="stock-bar-fill"
                                    style={{ width: `${pct}%`, background: barColor }}
                                />
                              </div>
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: '0.4rem' }}>
                                <button
                                    className="btn btn-secondary btn-sm"
                                    onClick={() => quickRestock(mat.id, 50)}
                                >
                                  +50 m³
                                </button>
                                <button
                                    className="btn btn-secondary btn-sm"
                                    onClick={() => quickRestock(mat.id, 100)}
                                >
                                  +100 m³
                                </button>
                              </div>
                            </td>
                          </tr>
                      );
                    })}
                    </tbody>
                  </table>
                </div>
              </section>
          )}

          {/* TAB 3: TRUCKS & DRIVERS (MANUAL OVERRIDE) */}
          {activeTab === 'fleet' && (
              <div>
                {fleetError && (
                    <div className="alert-banner alert-error">
                      <ShieldAlert size={16} />
                      <span>{fleetError}</span>
                    </div>
                )}

                {db.autoDispatch && (
                    <div className="alert-banner alert-warn">
                      <ShieldAlert size={16} />
                      <span>
                  Automatic Dispatch is active. Switch to <strong>Manual Override</strong> above to
                  manually edit truck or driver availability.
                </span>
                    </div>
                )}

                <div className="grid-equal">
                  <section className="card">
                    <div className="card-header">
                      <div className="card-title">
                        <Truck size={18} color="#ff4d4d" /> Dump Truck Fleet
                      </div>
                    </div>
                    <div className="table-wrap">
                      <table>
                        <thead>
                        <tr>
                          <th>ID & Plate</th>
                          <th>Class</th>
                          <th>Status</th>
                        </tr>
                        </thead>
                        <tbody>
                        {db.trucks.map((trk) => {
                          const cls = TRUCK_CLASSES.find((c) => c.id === trk.classId);
                          return (
                              <tr key={trk.id}>
                                <td>
                                  <strong>{trk.plate}</strong>
                                  <div className="muted">{trk.id}</div>
                                </td>
                                <td>{cls?.name}</td>
                                <td>
                                  {!db.autoDispatch ? (
                                      <select
                                          className="select"
                                          style={{ padding: '0.35rem' }}
                                          value={trk.status}
                                          onChange={(e) => updateTruckStatus(trk.id, e.target.value)}
                                      >
                                        <option value="Available">Available</option>
                                        <option value="On Haul">On Haul</option>
                                        <option value="Maintenance">Maintenance</option>
                                      </select>
                                  ) : (
                                      <span
                                          className={`badge ${
                                              trk.status === 'Available'
                                                  ? 'badge-green'
                                                  : trk.status === 'On Haul'
                                                      ? 'badge-blue'
                                                      : 'badge-red'
                                          }`}
                                      >
                                  {trk.status}
                                </span>
                                  )}
                                </td>
                              </tr>
                          );
                        })}
                        </tbody>
                      </table>
                    </div>

                    <form
                        onSubmit={handleAddTruck}
                        style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}
                    >
                      <input
                          className="input"
                          placeholder="Plate (e.g. GAM 1120)"
                          value={newTruckPlate}
                          onChange={(e) => setNewTruckPlate(e.target.value)}
                      />
                      <select
                          className="select"
                          value={newTruckClass}
                          onChange={(e) => setNewTruckClass(e.target.value)}
                      >
                        {TRUCK_CLASSES.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                        ))}
                      </select>
                      <button type="submit" className="btn btn-primary btn-sm">
                        <Plus size={14} /> Add
                      </button>
                    </form>
                  </section>

                  <section className="card">
                    <div className="card-header">
                      <div className="card-title">
                        <Users size={18} color="#ff4d4d" /> Registered Drivers
                      </div>
                    </div>
                    <div className="table-wrap">
                      <table>
                        <thead>
                        <tr>
                          <th>Driver</th>
                          <th>Phone</th>
                          <th>Status</th>
                        </tr>
                        </thead>
                        <tbody>
                        {db.drivers.map((drv) => (
                            <tr key={drv.id}>
                              <td>
                                <strong>{drv.name}</strong>
                                <div className="muted">{drv.id}</div>
                              </td>
                              <td>{drv.phone}</td>
                              <td>
                                {!db.autoDispatch ? (
                                    <select
                                        className="select"
                                        style={{ padding: '0.35rem' }}
                                        value={drv.status}
                                        onChange={(e) => updateDriverStatus(drv.id, e.target.value)}
                                    >
                                      <option value="Available">Available</option>
                                      <option value="On Duty">On Duty</option>
                                      <option value="Off Duty">Off Duty</option>
                                    </select>
                                ) : (
                                    <span
                                        className={`badge ${
                                            drv.status === 'Available'
                                                ? 'badge-green'
                                                : drv.status === 'On Duty'
                                                    ? 'badge-blue'
                                                    : 'badge-red'
                                        }`}
                                    >
                                {drv.status}
                              </span>
                                )}
                              </td>
                            </tr>
                        ))}
                        </tbody>
                      </table>
                    </div>

                    <form
                        onSubmit={handleAddDriver}
                        style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}
                    >
                      <input
                          className="input"
                          placeholder="Driver full name"
                          value={newDriverName}
                          onChange={(e) => setNewDriverName(e.target.value)}
                      />
                      <input
                          className="input"
                          placeholder="Phone"
                          value={newDriverPhone}
                          onChange={(e) => setNewDriverPhone(e.target.value)}
                      />
                      <button type="submit" className="btn btn-primary btn-sm">
                        <Plus size={14} /> Add
                      </button>
                    </form>
                  </section>
                </div>
              </div>
          )}
        </main>

        {adminChatToast && activeTab !== 'chat' && (
            <div
                onClick={() => {
                  setActiveTab('chat');
                  setLastSeenAdminChatAt(Date.now());
                  setAdminChatToast(null);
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
                  {adminChatToast.companyName || adminChatToast.orderId}
                </strong>
                <span className="badge badge-red">{unreadClientMessages.length} New</span>
              </div>
              <p className="muted" style={{ marginTop: '0.35rem', color: '#fff' }}>
                {adminChatToast.text}
              </p>
            </div>
        )}
      </div>
  );
}