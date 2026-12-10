import { supabase } from './supabaseClient';

function mapTruck(row) {
    return {
        id: row.id,
        plate: row.plate,
        classId: row.class_id,
        status: row.status,
    };
}

function mapDriver(row) {
    return {
        id: row.id,
        name: row.name,
        phone: row.phone,
        status: row.status,
    };
}

export async function fetchFleet() {
    const [trucksRes, driversRes] = await Promise.all([
        supabase.from('trucks').select('*').order('created_at', { ascending: true }),
        supabase.from('drivers').select('*').order('created_at', { ascending: true }),
    ]);

    if (trucksRes.error) throw new Error(trucksRes.error.message);
    if (driversRes.error) throw new Error(driversRes.error.message);

    return {
        trucks: (trucksRes.data || []).map(mapTruck),
        drivers: (driversRes.data || []).map(mapDriver),
    };
}

export async function addTruckToDb({ plate, classId }) {
    const newRow = {
        id: `TRK-${Date.now()}`,
        plate: plate.trim().toUpperCase(),
        class_id: classId,
        status: 'Available',
    };

    const { data, error } = await supabase
        .from('trucks')
        .insert(newRow)
        .select()
        .single();

    if (error) throw new Error(error.message);
    return mapTruck(data);
}

export async function updateTruckStatusInDb(truckId, status) {
    const { error } = await supabase
        .from('trucks')
        .update({ status })
        .eq('id', truckId);

    if (error) throw new Error(error.message);
}

export async function addDriverToDb({ name, phone }) {
    const newRow = {
        id: `DRV-${Date.now()}`,
        name: name.trim(),
        phone: phone.trim() || 'N/A',
        status: 'Available',
    };

    const { data, error } = await supabase
        .from('drivers')
        .insert(newRow)
        .select()
        .single();

    if (error) throw new Error(error.message);
    return mapDriver(data);
}

export async function updateDriverStatusInDb(driverId, status) {
    const { error } = await supabase
        .from('drivers')
        .update({ status })
        .eq('id', driverId);

    if (error) throw new Error(error.message);
}