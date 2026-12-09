import { hashPassword, verifyPassword } from './crypto';
import { supabase } from './supabaseClient';

const CLIENT_SESSION_KEY = '4him_client_session_v1';
const ADMIN_SESSION_KEY = '4him_admin_session_v1';

let seedPromise = null;
let cachedHasAdmin = true;

function mapRowToUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    role: row.role,
    email: row.email,
    passwordHash: row.password_hash,
    fullName: row.full_name,
    companyName: row.company_name,
    contactPerson: row.contact_person,
    contactPhone: row.contact_phone,
    passwordResetRequested: Boolean(row.password_reset_requested),
    passwordResetRequestedAt: row.password_reset_requested_at || null,
    passwordResetNote: row.password_reset_note || '',
    createdAt: row.created_at,
  };
}

function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return safe;
}

export async function ensureDefaultAccounts() {
  if (!seedPromise) {
    seedPromise = (async () => {
      const { data: existing, error } = await supabase
          .from('app_users')
          .select('id, role');

      if (error) throw new Error(`Supabase auth error: ${error.message}`);

      if (existing && existing.length > 0) {
        cachedHasAdmin = existing.some((u) => u.role === 'admin');
        return existing;
      }

      const [adminHash, clientHash] = await Promise.all([
        hashPassword('Admin1234'),
        hashPassword('Client1234'),
      ]);

      const seededRows = [
        {
          id: 'ADM-DEFAULT-01',
          role: 'admin',
          full_name: '4HIM Operations Admin',
          email: 'admin@4him.com',
          password_hash: adminHash,
        },
        {
          id: 'CLI-DEFAULT-01',
          role: 'client',
          email: 'client@4him.com',
          password_hash: clientHash,
          company_name: 'Cebu Apex Construction',
          contact_person: 'Demo Contractor',
          contact_phone: '0917-555-0199',
        },
      ];

      const { error: insertError } = await supabase
          .from('app_users')
          .upsert(seededRows, { onConflict: 'email' });

      if (insertError) throw new Error(insertError.message);
      cachedHasAdmin = true;
      return seededRows;
    })().finally(() => {
      seedPromise = null;
    });
  }

  return seedPromise;
}

export function hasAnyAdminAccount() {
  return cachedHasAdmin;
}

export async function registerClient({
                                       companyName,
                                       contactPerson,
                                       contactPhone,
                                       email,
                                       password,
                                     }) {
  await ensureDefaultAccounts();
  const normalizedEmail = email.trim().toLowerCase();
  if (!companyName.trim() || !contactPerson.trim() || !contactPhone.trim()) {
    throw new Error('All company and contact fields are required.');
  }
  if (!normalizedEmail.includes('@')) {
    throw new Error('Please enter a valid email address.');
  }
  if (password.length < 8) {
    throw new Error('Password must be at least 8 characters long.');
  }

  const { data: existing } = await supabase
      .from('app_users')
      .select('id')
      .eq('email', normalizedEmail)
      .maybeSingle();

  if (existing) {
    throw new Error('An account with this email is already registered.');
  }

  const passwordHash = await hashPassword(password);
  const newRow = {
    id: `CLI-${Date.now()}`,
    role: 'client',
    email: normalizedEmail,
    password_hash: passwordHash,
    company_name: companyName.trim(),
    contact_person: contactPerson.trim(),
    contact_phone: contactPhone.trim(),
  };

  const { data: inserted, error } = await supabase
      .from('app_users')
      .insert(newRow)
      .select()
      .single();

  if (error) throw new Error(error.message);

  const safeUser = sanitizeUser(mapRowToUser(inserted));
  localStorage.setItem(CLIENT_SESSION_KEY, JSON.stringify(safeUser));
  return safeUser;
}

export async function loginClient({ email, password }) {
  await ensureDefaultAccounts();
  const normalizedEmail = email.trim().toLowerCase();

  const { data: row, error } = await supabase
      .from('app_users')
      .select('*')
      .eq('email', normalizedEmail)
      .eq('role', 'client')
      .maybeSingle();

  if (error || !row) {
    throw new Error('Invalid client email or password.');
  }

  const user = mapRowToUser(row);
  const isValid = await verifyPassword(password, user.passwordHash);
  if (!isValid) {
    throw new Error('Invalid client email or password.');
  }

  const safeUser = sanitizeUser(user);
  localStorage.setItem(CLIENT_SESSION_KEY, JSON.stringify(safeUser));
  return safeUser;
}

export function getClientSession() {
  try {
    const raw = localStorage.getItem(CLIENT_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.role === 'client' ? parsed : null;
  } catch {
    return null;
  }
}

export function logoutClient() {
  localStorage.removeItem(CLIENT_SESSION_KEY);
}

/**
 * Client Profile (Read + Write) & Password Reset Request
 */
export async function getClientProfile(clientId) {
  const { data: row, error } = await supabase
      .from('app_users')
      .select('*')
      .eq('id', clientId)
      .eq('role', 'client')
      .single();

  if (error) throw new Error(error.message);

  const safeUser = sanitizeUser(mapRowToUser(row));
  localStorage.setItem(CLIENT_SESSION_KEY, JSON.stringify(safeUser));
  return safeUser;
}

export async function updateClientProfile(
    clientId,
    { companyName, contactPerson, contactPhone }
) {
  if (!companyName?.trim() || !contactPerson?.trim() || !contactPhone?.trim()) {
    throw new Error('Company name, contact person, and phone number are required.');
  }

  const { data: updated, error } = await supabase
      .from('app_users')
      .update({
        company_name: companyName.trim(),
        contact_person: contactPerson.trim(),
        contact_phone: contactPhone.trim(),
      })
      .eq('id', clientId)
      .eq('role', 'client')
      .select()
      .single();

  if (error) throw new Error(error.message);

  const safeUser = sanitizeUser(mapRowToUser(updated));
  localStorage.setItem(CLIENT_SESSION_KEY, JSON.stringify(safeUser));
  return safeUser;
}

export async function requestClientPasswordReset(clientId, note = '') {
  const { data: updated, error } = await supabase
      .from('app_users')
      .update({
        password_reset_requested: true,
        password_reset_requested_at: new Date().toISOString(),
        password_reset_note: note.trim(),
      })
      .eq('id', clientId)
      .eq('role', 'client')
      .select()
      .single();

  if (error) throw new Error(error.message);

  const safeUser = sanitizeUser(mapRowToUser(updated));
  localStorage.setItem(CLIENT_SESSION_KEY, JSON.stringify(safeUser));
  return safeUser;
}

/**
 * Admin Authentication (strictly isolated from client accounts)
 */
export async function registerAdmin({ fullName, email, password }) {
  await ensureDefaultAccounts();
  const normalizedEmail = email.trim().toLowerCase();
  if (!fullName.trim()) {
    throw new Error('Administrator full name is required.');
  }
  if (!normalizedEmail.includes('@')) {
    throw new Error('Please enter a valid email address.');
  }
  if (password.length < 8) {
    throw new Error('Admin password must be at least 8 characters long.');
  }

  const { data: existing } = await supabase
      .from('app_users')
      .select('id')
      .eq('email', normalizedEmail)
      .maybeSingle();

  if (existing) {
    throw new Error('An account with this email already exists.');
  }

  const { count } = await supabase
      .from('app_users')
      .select('*', { count: 'exact', head: true })
      .eq('role', 'admin');

  const currentAdmin = getAdminSession();
  if ((count ?? 0) > 0 && !currentAdmin) {
    throw new Error('Unauthorized: Admin registration is locked. Sign in as an existing admin.');
  }

  const passwordHash = await hashPassword(password);
  const newRow = {
    id: `ADM-${Date.now()}`,
    role: 'admin',
    full_name: fullName.trim(),
    email: normalizedEmail,
    password_hash: passwordHash,
  };

  const { data: inserted, error } = await supabase
      .from('app_users')
      .insert(newRow)
      .select()
      .single();

  if (error) throw new Error(error.message);
  cachedHasAdmin = true;

  const safeAdmin = sanitizeUser(mapRowToUser(inserted));
  if (!currentAdmin) {
    localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(safeAdmin));
  }
  return safeAdmin;
}

export async function loginAdmin({ email, password }) {
  await ensureDefaultAccounts();
  const normalizedEmail = email.trim().toLowerCase();

  const { data: row, error } = await supabase
      .from('app_users')
      .select('*')
      .eq('email', normalizedEmail)
      .maybeSingle();

  if (error || !row) {
    throw new Error('Invalid administrator credentials.');
  }
  if (row.role !== 'admin') {
    throw new Error('Access denied: Customer accounts cannot access the Admin Console.');
  }

  const account = mapRowToUser(row);
  const isValid = await verifyPassword(password, account.passwordHash);
  if (!isValid) {
    throw new Error('Invalid administrator credentials.');
  }

  const safeAdmin = sanitizeUser(account);
  localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(safeAdmin));
  return safeAdmin;
}

export function getAdminSession() {
  try {
    const raw = localStorage.getItem(ADMIN_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.role === 'admin' ? parsed : null;
  } catch {
    return null;
  }
}

export function logoutAdmin() {
  localStorage.removeItem(ADMIN_SESSION_KEY);
}

/**
 * Admin Client Directory (Read + Reset Password)
 */
export async function getAllClientProfiles() {
  const { data: rows, error } = await supabase
      .from('app_users')
      .select('*')
      .eq('role', 'client')
      .order('password_reset_requested', { ascending: false })
      .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (rows || []).map((row) => sanitizeUser(mapRowToUser(row)));
}

export async function adminResetClientPassword(clientId, newPassword) {
  if (!newPassword || newPassword.length < 8) {
    throw new Error('New password must be at least 8 characters long.');
  }

  const passwordHash = await hashPassword(newPassword);
  const { data: updated, error } = await supabase
      .from('app_users')
      .update({
        password_hash: passwordHash,
        password_reset_requested: false,
        password_reset_requested_at: null,
        password_reset_note: '',
      })
      .eq('id', clientId)
      .eq('role', 'client')
      .select()
      .single();

  if (error) throw new Error(error.message);
  return sanitizeUser(mapRowToUser(updated));
}

/**
 * Client Sign-In: Forgot Password (no login required)
 */
export async function requestClientPasswordResetByEmail(email, note = '') {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail.includes('@')) {
    throw new Error('Please enter a valid registered email address.');
  }

  const { data: row, error: findError } = await supabase
      .from('app_users')
      .select('id')
      .eq('email', normalizedEmail)
      .eq('role', 'client')
      .maybeSingle();

  if (findError || !row) {
    throw new Error('No client account found with that email address.');
  }

  const { error: updateError } = await supabase
      .from('app_users')
      .update({
        password_reset_requested: true,
        password_reset_requested_at: new Date().toISOString(),
        password_reset_note: note.trim() || 'Requested from Sign-In page',
      })
      .eq('id', row.id);

  if (updateError) throw new Error(updateError.message);
  return true;
}

/**
 * Admin Sign-In: Forgot Password via Recovery Key (no login required)
 */
export async function resetAdminPasswordWithRecoveryKey({
                                                          email,
                                                          recoveryKey,
                                                          newPassword,
                                                        }) {
  const expectedKey = import.meta.env.VITE_ADMIN_RECOVERY_KEY;
  if (!expectedKey) {
    throw new Error('Admin recovery key is not configured on this deployment.');
  }
  if (recoveryKey.trim() !== expectedKey) {
    throw new Error('Invalid admin recovery key.');
  }
  if (!newPassword || newPassword.length < 8) {
    throw new Error('New password must be at least 8 characters long.');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const { data: row, error: findError } = await supabase
      .from('app_users')
      .select('id')
      .eq('email', normalizedEmail)
      .eq('role', 'admin')
      .maybeSingle();

  if (findError || !row) {
    throw new Error('No administrator account found with that email.');
  }

  const passwordHash = await hashPassword(newPassword);
  const { error: updateError } = await supabase
      .from('app_users')
      .update({ password_hash: passwordHash })
      .eq('id', row.id);

  if (updateError) throw new Error(updateError.message);
  return true;
}