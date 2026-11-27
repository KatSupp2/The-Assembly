import type { User } from "../../shared/types.js";
import { type FieldErrors, hasErrors, validatePasswordChange, validateSignUp } from "../../shared/validation.js";
import { addAccount, findAccount, getCurrentUser, removeAccount, setCurrentUser, setPasswordHash } from "../state/store.js";
import { adminLogin } from "./api.js";

const RESERVED_USERNAMES = new Set(["admin"]);

export type AuthResult = { ok: true; user: User } | { ok: false; error?: string; fields?: FieldErrors };

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

function sha256Fallback(data: Uint8Array): Uint8Array {
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01,
    0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc,
    0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
    0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08,
    0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const len = data.length;
  const blocks = Math.ceil((len + 9) / 64);
  const buf = new Uint8Array(blocks * 64);
  buf.set(data);
  buf[len] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(buf.length - 8, Math.floor((len * 8) / 2 ** 32));
  view.setUint32(buf.length - 4, (len * 8) >>> 0);
  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let b = 0; b < blocks; b++) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(b * 64 + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, bb, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = bb;
      bb = a;
      a = (t1 + t2) >>> 0;
    }
    H[0] += a;
    H[1] += bb;
    H[2] += c;
    H[3] += d;
    H[4] += e;
    H[5] += f;
    H[6] += g;
    H[7] += h;
  }
  const out = new Uint8Array(32);
  const ov = new DataView(out.buffer);
  H.forEach((v, i) => ov.setUint32(i * 4, v));
  return out;
}

async function sha256(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  if (globalThis.crypto?.subtle) return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", data)));
  return hex(sha256Fallback(data));
}

export async function signUp(v: { username: string; email: string; password: string; confirm: string }): Promise<AuthResult> {
  const username = v.username.trim();
  const email = v.email.trim();
  const fields = validateSignUp({ ...v, username, email });
  if (!fields.username) {
    if (RESERVED_USERNAMES.has(username.toLowerCase())) fields.username = "That username is reserved. Try another.";
    else if (findAccount(username)) fields.username = "That username is already taken. Try another.";
  }
  if (hasErrors(fields)) return { ok: false, fields };

  addAccount(username, email, await sha256(v.password));
  const user: User = { username, role: "user", email };
  return { ok: true, user };
}

export async function signIn(username: string, password: string): Promise<AuthResult> {
  const name = username.trim();
  const fields: FieldErrors = {};
  if (!name) fields.username = "Enter your username.";
  if (!password) fields.password = "Enter your password.";
  if (hasErrors(fields)) return { ok: false, fields };

  if (RESERVED_USERNAMES.has(name.toLowerCase())) {
    const result = await adminLogin(name, password);
    if (!result.ok) return { ok: false, error: "Incorrect username or password." };
    setCurrentUser(result.data);
    return { ok: true, user: result.data };
  }

  const account = findAccount(name);
  if (!account || account.passwordHash !== (await sha256(password))) {
    return { ok: false, error: "Incorrect username or password." };
  }
  const user: User = { username: account.username, role: "user", email: account.email };
  setCurrentUser(user);
  return { ok: true, user };
}

export async function changePassword(v: { current: string; next: string }): Promise<AuthResult> {
  const user = getCurrentUser();
  const account = user && findAccount(user.username);
  if (!user || !account) return { ok: false, error: "This account's password can't be changed here." };

  const fields = validatePasswordChange(v);
  if (!fields.current && account.passwordHash !== (await sha256(v.current))) {
    fields.current = "Current password is incorrect.";
  }
  if (hasErrors(fields)) return { ok: false, fields };

  setPasswordHash(user.username, await sha256(v.next));
  return { ok: true, user };
}

export async function deleteAccount(password: string): Promise<{ ok: true; username: string; cancelled: number } | { ok: false; error: string }> {
  const user = getCurrentUser();
  if (!user) return { ok: false, error: "You're not signed in." };
  if (user.role === "admin") return { ok: false, error: "The administrator account can't be deleted." };
  const account = findAccount(user.username);
  if (!password) return { ok: false, error: "Enter your password to confirm." };
  if (!account || account.passwordHash !== (await sha256(password))) return { ok: false, error: "Password is incorrect." };
  const cancelled = removeAccount(user.username);
  setCurrentUser(null);
  return { ok: true, username: user.username, cancelled };
}

export function signOut(): void {
  setCurrentUser(null);
}
