const STORAGE_KEY = '4him_logistics_state_v1';

export const QUARRY_HUB = {
  name: '4HIM Naga Quarry & Dispatch Hub',
  lat: 10.2085,
  lng: 123.7580,
};

export const DELIVERY_ZONES = [
  { id: 'cebu-it', name: 'Cebu IT Park / Lahug', distanceKm: 23, lat: 10.3303, lng: 123.9064 },
  { id: 'srp', name: 'South Road Properties (SRP)', distanceKm: 16, lat: 10.2640, lng: 123.8780 },
  { id: 'mandaue', name: 'Mandaue Industrial Zone', distanceKm: 28, lat: 10.3333, lng: 123.9410 },
  { id: 'talisay', name: 'Talisay City Commercial Site', distanceKm: 11, lat: 10.2447, lng: 123.8494 },
  { id: 'lapu', name: 'Lapu-Lapu / Mactan MEPZ', distanceKm: 34, lat: 10.3103, lng: 123.9800 },
  { id: 'consolacion', name: 'Consolacion North Highway', distanceKm: 33, lat: 10.3765, lng: 123.9570 },
];

export const TRUCK_CLASSES = [
  {
    id: 'mini-dump',
    name: 'Mini Dump (4-Wheeler)',
    minVolume: 1,
    maxVolume: 4,
    baseFee: 1500,
    perKmRate: 65,
    restrictedMaterials: ['mat-boulders'],
    description: 'Best for tight urban job sites. Max 4 m³. Not rated for heavy boulders.',
  },
  {
    id: '6w-dump',
    name: '6-Wheeler Forward Dump',
    minVolume: 3,
    maxVolume: 8,
    baseFee: 2600,
    perKmRate: 90,
    restrictedMaterials: ['mat-boulders'],
    description: 'Standard contractor hauler. 3–8 m³ capacity. Not rated for rip-rap boulders.',
  },
  {
    id: '10w-dump',
    name: '10-Wheeler Dump Truck',
    minVolume: 6,
    maxVolume: 16,
    baseFee: 4200,
    perKmRate: 130,
    restrictedMaterials: [],
    description: 'Heavy-duty quarry hauler. 6–16 m³. Cleared for all aggregates & boulders.',
  },
  {
    id: '12w-dump',
    name: '12-Wheeler Heavy Dump',
    minVolume: 12,
    maxVolume: 22,
    baseFee: 5800,
    perKmRate: 165,
    restrictedMaterials: [],
    description: 'Bulk commercial infrastructure hauler. 12–22 m³. All materials allowed.',
  },
];

export const INITIAL_STATE = {
  autoDispatch: true,
  materials: [
    {
      id: 'mat-sand',
      name: 'Washed River Sand',
      category: 'Fine Aggregate',
      pricePerCubic: 1150,
      stockCubic: 240,
      maxStock: 300,
      quarryNote: 'Screened & washed for concrete mixing',
    },
    {
      id: 'mat-gravel',
      name: 'Crushed Gravel (3/4")',
      category: 'Coarse Aggregate',
      pricePerCubic: 1350,
      stockCubic: 190,
      maxStock: 300,
      quarryNote: 'Structural grade concrete aggregate',
    },
    {
      id: 'mat-boulders',
      name: 'Limestone Boulders (Rip-Rap)',
      category: 'Heavy Rock',
      pricePerCubic: 1600,
      stockCubic: 140,
      maxStock: 250,
      quarryNote: 'Requires 10-Wheeler or 12-Wheeler Heavy Dump',
    },
    {
      id: 'mat-subbase',
      name: 'Sub-Base Course (G1)',
      category: 'Road Base',
      pricePerCubic: 980,
      stockCubic: 310,
      maxStock: 400,
      quarryNote: 'Compaction grade for road & foundation beds',
    },
    {
      id: 'mat-earthfill',
      name: 'Filling Material (Earthfill)',
      category: 'Backfill',
      pricePerCubic: 650,
      stockCubic: 420,
      maxStock: 500,
      quarryNote: 'General site grading and land leveling',
    },
  ],
  trucks: [
    { id: 'TRK-01', plate: 'GAF 4821', classId: 'mini-dump', status: 'Available' },
    { id: 'TRK-02', plate: 'GAE 7710', classId: '6w-dump', status: 'Available' },
    { id: 'TRK-03', plate: 'GAC 9014', classId: '6w-dump', status: 'Available' },
    { id: 'TRK-04', plate: 'GAJ 3102', classId: '10w-dump', status: 'On Haul' },
    { id: 'TRK-05', plate: 'GAK 5529', classId: '10w-dump', status: 'Available' },
    { id: 'TRK-06', plate: 'GAL 8840', classId: '12w-dump', status: 'Available' },
  ],
  drivers: [
    { id: 'DRV-01', name: 'Ramon Dela Cruz', phone: '0917-554-1102', status: 'On Duty' },
    { id: 'DRV-02', name: 'Junjun Caballes', phone: '0918-442-8831', status: 'Available' },
    { id: 'DRV-03', name: 'Ernesto Bacalso', phone: '0922-910-3345', status: 'Available' },
    { id: 'DRV-04', name: 'Mark Anthony Abella', phone: '0917-609-7721', status: 'Available' },
    { id: 'DRV-05', name: 'Danilo Villamor', phone: '0995-331-4090', status: 'Available' },
  ],
  orders: [
    {
      id: '4HIM-1001',
      createdAt: '2026-12-01 08:30 AM',
      companyName: 'Visayas Prime Builders Corp.',
      contactPerson: 'Engr. Marco Villanueva',
      contactPhone: '0917-822-4410',
      materialId: 'mat-gravel',
      materialName: 'Crushed Gravel (3/4")',
      volumeCubic: 12,
      truckClassId: '10w-dump',
      truckClassName: '10-Wheeler Dump Truck',
      assignedTruckId: 'TRK-04',
      assignedTruckPlate: 'GAJ 3102',
      assignedDriverId: 'DRV-01',
      assignedDriverName: 'Ramon Dela Cruz',
      zoneId: 'srp',
      deliverySite: 'South Road Properties (SRP)',
      destLat: 10.2640,
      destLng: 123.8780,
      distanceKm: 16,
      materialCost: 16200,
      haulingCost: 6280,
      totalCost: 22480,
      status: 'In Transit',
      progress: 55,
      dispatchMode: 'Automatic',
    },
  ],
};

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_STATE));
      return structuredClone(INITIAL_STATE);
    }
    return JSON.parse(raw);
  } catch {
    return structuredClone(INITIAL_STATE);
  }
}

export function saveState(nextState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
  window.dispatchEvent(new Event('4him-state-updated'));
}

export function resetState() {
  const fresh = structuredClone(INITIAL_STATE);
  saveState(fresh);
  return fresh;
}

export function subscribeToState(callback) {
  const onStorage = (e) => {
    if (e.key === STORAGE_KEY) callback(loadState());
  };
  const onLocal = () => callback(loadState());
  window.addEventListener('storage', onStorage);
  window.addEventListener('4him-state-updated', onLocal);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('4him-state-updated', onLocal);
  };
}

/**
 * Evaluates whether a truck class is allowed for the chosen material and volume.
 */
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
    reason: availableUnits > 0 ? `${availableUnits} unit(s) ready` : 'All units busy (will queue)',
  };
}

/**
 * Calculates transparent PHP cost breakdown.
 */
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


export function createOrder(payload) {
  const state = loadState();
  const material = state.materials.find((m) => m.id === payload.materialId);
  const truckClass = TRUCK_CLASSES.find((t) => t.id === payload.truckClassId);
  const zone = DELIVERY_ZONES.find((z) => z.id === payload.zoneId);

  if (!material || !truckClass || !zone) {
    throw new Error('Invalid order selection.');
  }
  if (payload.volumeCubic > material.stockCubic) {
    throw new Error(`Insufficient stock. Only ${material.stockCubic} m³ available.`);
  }

  
  material.stockCubic = Math.max(0, material.stockCubic - payload.volumeCubic);

  const est = calculateEstimate(material, truckClass, payload.volumeCubic, zone);

  let assignedTruck = null;
  let assignedDriver = null;
  let status = 'Pending Dispatch';
  let progress = 0;
  let dispatchMode = state.autoDispatch ? 'Automatic' : 'Manual Override';

  if (state.autoDispatch) {
    assignedTruck = state.trucks.find(
      (t) => t.classId === truckClass.id && t.status === 'Available'
    );
    assignedDriver = state.drivers.find((d) => d.status === 'Available');

    if (assignedTruck && assignedDriver) {
      assignedTruck.status = 'On Haul';
      assignedDriver.status = 'On Duty';
      status = 'Dispatched';
      progress = 15;
    } else {
      status = 'Queued (Awaiting Fleet)';
    }
  }

  const nextNum = 1001 + state.orders.length;
  const newOrder = {
    id: `4HIM-${nextNum}`,
    createdAt: new Date().toLocaleString('en-PH', {
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }),
    companyName: payload.companyName.trim(),
    contactPerson: payload.contactPerson.trim(),
    contactPhone: payload.contactPhone.trim(),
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
    deliverySite: payload.customAddress
      ? `${zone.name} (${payload.customAddress.trim()})`
      : zone.name,
    destLat: zone.lat,
    destLng: zone.lng,
    distanceKm: zone.distanceKm,
    materialCost: est.materialCost,
    haulingCost: est.haulingCost,
    totalCost: est.totalCost,
    status,
    progress,
    dispatchMode,
  };

  state.orders.unshift(newOrder);
  saveState(state);
  return newOrder;
}

export function formatPHP(amount) {
  return '₱' + Number(amount || 0).toLocaleString('en-PH');
}
