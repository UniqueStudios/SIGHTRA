import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";

// ---------------------------------------------------------------------------
// Tipler
// ---------------------------------------------------------------------------

export type Account = {
  /** Küçük harfe çevrilmiş benzersiz anahtar */
  username: string;
  /** Kullanıcının yazdığı haliyle görünen ad */
  displayName: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
};

export type TrainingType = "indoor" | "outdoor" | "technical";

export type TrainingRecord = {
  id: string;
  type: TrainingType;
  createdAt: string;
  distance: number | null;
  target: string;
  arrowsPerEnd: number;
  /** Her okun puanı (M = 0). Teknik antrenmanda boş. */
  scores: number[];
  arrowCount: number;
  total: number;
};

export type NewTraining = Omit<TrainingRecord, "id" | "createdAt">;

export type AuthResult =
  | { ok: true; account: Account }
  | { ok: false; error: string };

// ---------------------------------------------------------------------------
// Anahtarlar ve yardımcılar
// ---------------------------------------------------------------------------

const ACCOUNTS_KEY = "sightra:accounts";
const SESSION_KEY = "sightra:session";
const trainingsKey = (username: string) => `sightra:trainings:${username}`;

type AccountMap = Record<string, Account>;

const hasOwn = (object: object, key: string) =>
  Object.prototype.hasOwnProperty.call(object, key);

/** Depolama hataları dışarı fırlatılır; bozuk JSON ise varsayılan döner. */
async function readJson<T>(key: string, fallback: T): Promise<T> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return fallback;

  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJson(key: string, value: unknown): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

const hashPassword = (salt: string, password: string) =>
  Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${salt}:${password}`,
  );

export const normalizeUsername = (username: string) =>
  username.trim().toLowerCase();

// ---------------------------------------------------------------------------
// Hesap işlemleri
// ---------------------------------------------------------------------------

export async function registerAccount(
  username: string,
  password: string,
): Promise<AuthResult> {
  const key = normalizeUsername(username);
  const accounts = await readJson<AccountMap>(ACCOUNTS_KEY, {});

  if (hasOwn(accounts, key)) {
    return { ok: false, error: "Bu kullanıcı adı zaten kayıtlı." };
  }

  const salt = Crypto.randomUUID();

  const account: Account = {
    username: key,
    displayName: username.trim(),
    salt,
    passwordHash: await hashPassword(salt, password),
    createdAt: new Date().toISOString(),
  };

  accounts[key] = account;
  await writeJson(ACCOUNTS_KEY, accounts);
  await AsyncStorage.setItem(SESSION_KEY, key);

  return { ok: true, account };
}

export async function loginAccount(
  username: string,
  password: string,
): Promise<AuthResult> {
  const key = normalizeUsername(username);
  const accounts = await readJson<AccountMap>(ACCOUNTS_KEY, {});

  if (!hasOwn(accounts, key)) {
    return { ok: false, error: "Kullanıcı adı veya şifre hatalı." };
  }

  const account = accounts[key];
  const hash = await hashPassword(account.salt, password);

  if (hash !== account.passwordHash) {
    return { ok: false, error: "Kullanıcı adı veya şifre hatalı." };
  }

  await AsyncStorage.setItem(SESSION_KEY, key);
  return { ok: true, account };
}

export async function getAccount(username: string): Promise<Account | null> {
  const key = normalizeUsername(username);
  const accounts = await readJson<AccountMap>(ACCOUNTS_KEY, {});
  return hasOwn(accounts, key) ? accounts[key] : null;
}

export async function getSession(): Promise<string | null> {
  return AsyncStorage.getItem(SESSION_KEY);
}

export async function clearSession(): Promise<void> {
  await AsyncStorage.removeItem(SESSION_KEY);
}

// ---------------------------------------------------------------------------
// Antrenman kayıtları
// ---------------------------------------------------------------------------

export async function getTrainings(
  username: string,
): Promise<TrainingRecord[]> {
  return readJson<TrainingRecord[]>(trainingsKey(username), []);
}

export async function saveTraining(
  username: string,
  training: NewTraining,
): Promise<TrainingRecord> {
  const list = await getTrainings(username);

  const record: TrainingRecord = {
    ...training,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
  };

  // En yeni kayıt en başta durur.
  await writeJson(trainingsKey(username), [record, ...list]);
  return record;
}

export async function deleteTraining(
  username: string,
  id: string,
): Promise<TrainingRecord[]> {
  const list = await getTrainings(username);
  const next = list.filter((record) => record.id !== id);
  await writeJson(trainingsKey(username), next);
  return next;
}
