import {
  DELIVERY_ZONES,
  TRUCK_CLASSES,
  INITIAL_OPERATIONAL_DATA,
} from '../data/constants';
import { supabase } from './supabaseClient';

const DATA_KEY = '4him_operations_db_v1';
const STATE_ROW_ID = 'main';

function normalizeState(data) {
  return {
    ...data,
    chatThreads: Array.isArray(data?.chatThreads) ? data.chatThreads : [],
  };
}

export function loadOperationsData() {
  try {
    const raw = localStorage.getItem(DATA_KEY);
    if (!raw) {
      const initial = normalizeState(structuredClone(INITIAL_OPERATIONAL_DATA));
      localStorage.setItem(DATA_KEY, JSON.stringify(initial));
      return initial;
    }
    return normalizeState(JSON.parse(raw));
  } catch {
    return normalizeState(structuredClone(INITIAL_OPERATIONAL_DATA));
  }
}

export function saveOperationsData(nextData) {
  const normalized = normalizeState(nextData);
  localStorage.setItem(DATA_KEY, JSON.stringify(normalized));
  window.dispatchEvent(new Event('4him-ops-updated'));

  // Persist to Supabase in the background
  supabase
      .from('operations_state')
      .upsert({
        id: STATE_ROW_ID,
        data: normalized,
        updated_at: new Date().toISOString(),
      })
      .then(({ error }) => {
        if (error) console.error('Supabase sync failed:', error.message);
      });
}

export function subscribeToOperations(callback) {
  const onStorage = (e) => {
    if (e.key === DATA_KEY) callback(loadOperationsData());
  };
  const onLocal = () => callback(loadOperationsData());

  window.addEventListener('storage', onStorage);
  window.addEventListener('4him-ops-updated', onLocal);

  // Hydrate from Supabase on mount
  supabase
      .from('operations_state')
      .select('data')
      .eq('id', STATE_ROW_ID)
      .maybeSingle()
      .then(({ data: row, error }) => {
        if (error) {
          console.error('Supabase load failed:', error.message);
          return;
        }
        if (row?.data) {
          const remote = normalizeState(row.data);
          localStorage.setItem(DATA_KEY, JSON.stringify(remote));
          callback(remote);
        } else {
          // Seed Supabase with initial operational data if empty
          saveOperationsData(loadOperationsData());
        }
      });

  // Listen for live cross-browser updates via Supabase Realtime
  const channel = supabase
      .channel('operations-state-live')
      .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'operations_state',
            filter: `id=eq.${STATE_ROW_ID}`,
          },
          (payload) => {
            if (payload.new?.data) {
              const remote = normalizeState(payload.new.data);
              localStorage.setItem(DATA_KEY, JSON.stringify(remote));
              callback(remote);
            }
          }
      )
      .subscribe();

  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('4him-ops-updated', onLocal);
    supabase.removeChannel(channel);
  };
}

export function evaluateTruckEligibility(truckClass, material, volume, trucks) {
  if (!material) {
    return { allowed: false, reason: 'Select a material first' };
  }
  if (truckClass.restrictedMaterials.includes(material.id)) {
    return {
      allowed: false,
      reason: `Not rated for ${material.name}`,
    };
  }
  if (volume < truckClass.minVolume) {
    return {
      allowed: false,
      reason: `Minimum load is ${truckClass.minVolume} m³`,
    };
  }
  if (volume > truckClass.maxVolume) {
    return {
      allowed: false,
      reason: `Exceeds ${truckClass.maxVolume} m³ max capacity`,
    };
  }

  const availableUnits = trucks.filter(
      (t) => t.classId === truckClass.id && t.status === 'Available'
  ).length;

  return {
    allowed: true,
    availableUnits,
    reason: availableUnits > 0 ? `${availableUnits} unit(s) ready` : 'All units busy (queued)',
  };
}

export function calculateEstimate(material, truckClass, volume, zone) {
  if (!material || !truckClass || !zone || !volume) {
    return { materialCost: 0, baseFee: 0, distanceFee: 0, haulingCost: 0, totalCost: 0 };
  }
  const materialCost = material.pricePerCubic * volume;
  const baseFee = truckClass.baseFee;
  const distanceFee = zone.distanceKm * truckClass.perKmRate;
  const haulingCost = baseFee + distanceFee;
  return {
    materialCost,
    baseFee,
    distanceFee,
    haulingCost,
    totalCost: materialCost + haulingCost,
  };
}

export function submitClientOrder(clientUser, payload, paymentPayload = null) {
  const state = loadOperationsData();
  const material = state.materials.find((m) => m.id === payload.materialId);
  const truckClass = TRUCK_CLASSES.find((t) => t.id === payload.truckClassId);
  const zone = DELIVERY_ZONES.find((z) => z.id === payload.zoneId);

  if (!material || !truckClass || !zone) {
    throw new Error('Invalid material, truck, or delivery zone selection.');
  }

  const eligibility = evaluateTruckEligibility(
      truckClass,
      material,
      payload.volumeCubic,
      state.trucks
  );
  if (!eligibility.allowed) {
    throw new Error(`Truck restriction violation: ${eligibility.reason}`);
  }

  if (payload.volumeCubic > material.stockCubic) {
    throw new Error(`Insufficient quarry stock. Only ${material.stockCubic} m³ available.`);
  }

  // Deduct stock
  material.stockCubic = Math.max(0, material.stockCubic - payload.volumeCubic);

  const est = calculateEstimate(material, truckClass, payload.volumeCubic, zone);

  const downPaymentAmount = Math.round(est.totalCost * 0.5);
  const balanceDueOnArrival = Math.max(0, est.totalCost - downPaymentAmount);

  const payment = {
    mode: paymentPayload?.mode || 'onsite',
    channel: paymentPayload?.channel || 'Cash',
    referenceNo: paymentPayload?.referenceNo || '',
    onsiteOption: paymentPayload?.onsiteOption || 'Before Dispatch (Yard/Office)',
    downPaymentAmount,
    balanceDueOnArrival,
    downPaymentStatus:
        paymentPayload?.mode === 'online'
            ? 'Downpayment Submitted (Pending Verification)'
            : 'Downpayment Awaiting On-Site Collection',
    balanceStatus: 'Due Upon Arrival',
    paidAt: new Date().toISOString(),
    balancePaidAt: null,
  };

  let assignedTruck = null;
  let assignedDriver = null;
  let status = 'Pending Dispatch';
  let progress = 0;
  const dispatchMode = state.autoDispatch ? 'Automatic' : 'Manual Override';

  if (state.autoDispatch) {
    assignedTruck = state.trucks.find(
        (t) => t.classId === truckClass.id && t.status === 'Available'
    );
    assignedDriver = state.drivers.find((d) => d.status === 'Available');

    if (assignedTruck && assignedDriver) {
      assignedTruck.status = 'On Haul';
      assignedDriver.status = 'On Duty';
      status = 'Dispatched';
      progress = 10;
    } else {
      status = 'Queued (Awaiting Fleet)';
    }
  }

  const orderNumber = String(1001 + state.orders.length);
  const newOrder = {
    id: `4HIM-${orderNumber}`,
    clientId: clientUser.id,
    clientEmail: clientUser.email,
    companyName: clientUser.companyName,
    contactPerson: clientUser.contactPerson,
    contactPhone: clientUser.contactPhone,
    createdAt: new Date().toLocaleString('en-PH', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }),
    materialId: material.id,
    materialName: material.name,
    volumeCubic: payload.volumeCubic,
    truckClassId: truckClass.id,
    truckClassName: truckClass.name,
    assignedTruckId: assignedTruck ? assignedTruck.id : null,
    assignedTruckPlate: assignedTruck ? assignedTruck.plate : 'Unassigned',
    assignedDriverId: assignedDriver ? assignedDriver.id : null,
    assignedDriverName: assignedDriver ? assignedDriver.name : 'Unassigned',
    zoneId: zone.id,
    deliverySite: payload.customAddress?.trim()
        ? `${zone.name} (${payload.customAddress.trim()})`
        : zone.name,
    destLat: zone.lat,
    destLng: zone.lng,
    distanceKm: zone.distanceKm,
    materialCost: est.materialCost,
    haulingCost: est.haulingCost,
    totalCost: est.totalCost,
    payment,
    status,
    progress,
    dispatchMode,
  };

  state.orders.unshift(newOrder);
  saveOperationsData(state);
  return newOrder;
}

export function updateDownPaymentStatus(orderId, nextStatus) {
  const state = loadOperationsData();
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return;

  const isRejected =
      nextStatus?.includes('Not Received') || nextStatus?.includes('Rejected');

  order.payment = {
    ...(order.payment || {}),
    downPaymentStatus: nextStatus,
    verifiedAt: new Date().toISOString(),
  };

  if (isRejected) {
    state.chatThreads = state.chatThreads || [];
    let thread = state.chatThreads.find((t) => t.orderId === order.id);

    if (!thread) {
      thread = {
        id: order.id,
        orderId: order.id,
        clientId: order.clientId,
        companyName: order.companyName,
        contactPerson: order.contactPerson,
        messages: [],
      };
      state.chatThreads.push(thread);
    }

    const refInfo =
        order.payment?.mode === 'online' && order.payment?.referenceNo
            ? ` (Ref: ${order.payment.referenceNo})`
            : '';

    thread.messages.push({
      id: `MSG-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      sender: 'admin',
      text: `We haven't received your 50% downpayment for order ${order.id}${refInfo} yet. Please double-check your payment or reply here with your proof/reference number (or settle on-site) so we can verify it and proceed.`,
      createdAt: new Date().toISOString(),
    });
  }

  saveOperationsData(state);
}

export function markBalancePaidOnArrival(orderId) {
  const state = loadOperationsData();
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return;
  order.payment = {
    ...(order.payment || {}),
    balanceDueOnArrival: 0,
    balanceStatus: 'Paid Upon Arrival',
    balancePaidAt: new Date().toISOString(),
  };
  saveOperationsData(state);
}

export function sendClientOrderMessage(clientUser, orderId, text) {
  const messageText = text.trim();
  if (!messageText) {
    throw new Error('Message cannot be empty.');
  }

  const state = loadOperationsData();
  const order = state.orders.find(
      (item) => item.id === orderId && item.clientId === clientUser.id
  );
  if (!order) {
    throw new Error('This order is not available in your account.');
  }

  if (!Array.isArray(state.chatThreads)) state.chatThreads = [];
  let thread = state.chatThreads.find(
      (item) => item.orderId === order.id && item.clientId === clientUser.id
  );
  if (!thread) {
    thread = {
      id: order.id,
      orderId: order.id,
      clientId: clientUser.id,
      companyName: clientUser.companyName,
      contactPerson: clientUser.contactPerson,
      messages: [],
    };
    state.chatThreads.push(thread);
  }

  thread.messages.push({
    id: `MSG-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    sender: 'client',
    text: messageText,
    createdAt: new Date().toISOString(),
  });
  saveOperationsData(state);
}

export function sendAdminOrderMessage(orderId, text) {
  const messageText = text.trim();
  if (!messageText) {
    throw new Error('Message cannot be empty.');
  }

  const state = loadOperationsData();
  const thread = (state.chatThreads || []).find((item) => item.orderId === orderId);
  if (!thread) {
    throw new Error('No client conversation exists for this order yet.');
  }

  thread.messages.push({
    id: `MSG-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    sender: 'admin',
    text: messageText,
    createdAt: new Date().toISOString(),
  });
  saveOperationsData(state);
}

export function formatPHP(amount) {
  return '₱' + Number(amount || 0).toLocaleString('en-PH');
}