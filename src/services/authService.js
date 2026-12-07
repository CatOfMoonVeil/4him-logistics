import { hashPassword, verifyPassword } from './crypto';

const USERS_KEY = '4him_users_v1';
const CLIENT_SESSION_KEY = '4him_client_session_v1';
const ADMIN_SESSION_KEY = '4him_admin_session_v1';

let seedPromise = null;

function loadUsers() {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return safe;
}

export async function ensureDefaultAccounts() {
  const existing = loadUsers();
  if (existing.length > 0) return existing;

  if (!seedPromise) {
    seedPromise = (async () => {
      const current = loadUsers();
      if (current.length > 0) return current;

      const [adminHash, clientHash] = await Promise.all([
        hashPassword('Admin1234'),
        hashPassword('Client1234'),
      ]);

      const seededUsers = [
        {
          id: 'ADM-DEFAULT-01',
          role: 'admin',
          fullName: '4HIM Operations Admin',
          email: 'admin@4him.com',
          passwordHash: adminHash,
          createdAt: new Date().toISOString(),
        },
        {
          id: 'CLI-DEFAULT-01',
          role: 'client',
          email: 'client@4him.com',
          passwordHash: clientHash,
          companyName: 'Cebu Apex Construction',
          contactPerson: 'Demo Contractor',
          contactPhone: '0917-555-0199',
          createdAt: new Date().toISOString(),
        },
      ];

      saveUsers(seededUsers);
      return seededUsers;
    })().finally(() => {
      seedPromise = null;
    });
  }

  return seedPromise;
}

export function hasAnyAdminAccount() {
  return loadUsers().some((u) => u.role === 'admin');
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

  const users = loadUsers();
  if (users.some((u) => u.email === normalizedEmail)) {
    throw new Error('An account with this email is already registered.');
  }

  const passwordHash = await hashPassword(password);
  const newUser = {
    id: `CLI-${Date.now()}`,
    role: 'client',
    email: normalizedEmail,
    passwordHash,
    companyName: companyName.trim(),
    contactPerson: contactPerson.trim(),
    contactPhone: contactPhone.trim(),
    createdAt: new Date().toISOString(),
  };

  users.push(newUser);
  saveUsers(users);

  const safeUser = sanitizeUser(newUser);
  localStorage.setItem(CLIENT_SESSION_KEY, JSON.stringify(safeUser));
  return safeUser;
}

export async function loginClient({ email, password }) {
  await ensureDefaultAccounts();
  const normalizedEmail = email.trim().toLowerCase();
  const users = loadUsers();
  const user = users.find((u) => u.email === normalizedEmail && u.role === 'client');

  if (!user) {
    throw new Error('Invalid client email or password.');
  }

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

  const users = loadUsers();
  if (users.some((u) => u.email === normalizedEmail)) {
    throw new Error('An account with this email already exists.');
  }

  const adminExists = users.some((u) => u.role === 'admin');
  const currentAdmin = getAdminSession();
  if (adminExists && !currentAdmin) {
    throw new Error('Unauthorized: Admin registration is locked. Sign in as an existing admin.');
  }

  const passwordHash = await hashPassword(password);
  const newAdmin = {
    id: `ADM-${Date.now()}`,
    role: 'admin',
    fullName: fullName.trim(),
    email: normalizedEmail,
    passwordHash,
    createdAt: new Date().toISOString(),
  };

  users.push(newAdmin);
  saveUsers(users);

  const safeAdmin = sanitizeUser(newAdmin);
  if (!currentAdmin) {
    localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(safeAdmin));
  }
  return safeAdmin;
}

export async function loginAdmin({ email, password }) {
  await ensureDefaultAccounts();
  const normalizedEmail = email.trim().toLowerCase();
  const users = loadUsers();
  const account = users.find((u) => u.email === normalizedEmail);

  if (!account) {
    throw new Error('Invalid administrator credentials.');
  }
  if (account.role !== 'admin') {
    throw new Error('Access denied: Customer accounts cannot access the Admin Console.');
  }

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