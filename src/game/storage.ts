import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  auth,
  db,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
} from '../firebase';
import { createInitialQuests } from './progression';
import {
  createInitialProfile,
  encodeUsernameKey,
  isDevUsername,
  isUsernameTakenByOther,
  normalizeUsername,
} from './rules';
import type {
  GameMode,
  OnlineRoomInfo,
  PlayerProfile,
  RoomPlayerState,
  ShopConfig,
} from './types';

const LS_PROFILES_KEY = 'brawl_arena_profiles_v1';
const LS_LAST_USER_KEY = 'brawl_arena_last_user_v1';
const LS_SESSION_UID_KEY = 'brawl_arena_session_uid_v1';
const LS_SHOP_CONFIG_KEY = 'brawl_arena_shop_config_v1';

const DEFAULT_SHOP_CONFIG: ShopConfig = {
  freeAll: false,
  customOffer: null,
};

function getOrCreateLocalSessionUid(): string {
  try {
    const existing = localStorage.getItem(LS_SESSION_UID_KEY);
    if (existing) return existing;
    const generated = `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(LS_SESSION_UID_KEY, generated);
    return generated;
  } catch {
    return 'local_player';
  }
}

function readLocalProfiles(): Record<string, PlayerProfile> {
  try {
    const raw = localStorage.getItem(LS_PROFILES_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, PlayerProfile>;
  } catch {
    return {};
  }
}

function writeLocalProfiles(map: Record<string, PlayerProfile>) {
  try {
    localStorage.setItem(LS_PROFILES_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function getLastUsername(): string {
  try {
    return localStorage.getItem(LS_LAST_USER_KEY) || '';
  } catch {
    return '';
  }
}

export function setLastUsername(username: string) {
  try {
    localStorage.setItem(LS_LAST_USER_KEY, normalizeUsername(username));
  } catch {
    // ignore
  }
}

export function loadLocalShopConfig(): ShopConfig {
  try {
    const raw = localStorage.getItem(LS_SHOP_CONFIG_KEY);
    if (!raw) return DEFAULT_SHOP_CONFIG;
    return { ...DEFAULT_SHOP_CONFIG, ...(JSON.parse(raw) as Partial<ShopConfig>) };
  } catch {
    return DEFAULT_SHOP_CONFIG;
  }
}

export function saveLocalShopConfig(cfg: ShopConfig) {
  try {
    localStorage.setItem(LS_SHOP_CONFIG_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

export function isCloudAdmin(): boolean {
  const user = auth?.currentUser;
  return Boolean(user && user.email === ADMIN_EMAIL && user.emailVerified);
}

export function canUseCloudSync(): boolean {
  return Boolean(isFirebaseConfigured && db && auth?.currentUser && auth.currentUser.emailVerified);
}

export type UsernameClaimResult =
  | { ok: true; profile: PlayerProfile }
  | { ok: false; error: string };

function mergeWithDefaults(uid: string, cleanName: string, raw: Partial<PlayerProfile>): PlayerProfile {
  const base = createInitialProfile(uid, cleanName);
  const key = cleanName.toLowerCase();
  return {
    ...base,
    ...raw,
    uid,
    username: cleanName,
    usernameLower: key,
    boxes: {
      ...base.boxes,
      ...(raw.boxes || {}),
    },
    brawlerLevels: {
      ...base.brawlerLevels,
      ...(raw.brawlerLevels || {}),
    },
    quests: Array.isArray(raw.quests) && raw.quests.length > 0 ? raw.quests : createInitialQuests(),
    claimedPassFree: Array.isArray(raw.claimedPassFree) ? raw.claimedPassFree : [],
    claimedPassPaid: Array.isArray(raw.claimedPassPaid) ? raw.claimedPassPaid : [],
    claimedPassPlus: Array.isArray(raw.claimedPassPlus) ? raw.claimedPassPlus : [],
    unlockedSkins: Array.isArray(raw.unlockedSkins) ? raw.unlockedSkins : [],
    unlockedPins: Array.isArray(raw.unlockedPins) ? raw.unlockedPins : [],
    unlockedTitles: Array.isArray(raw.unlockedTitles) ? raw.unlockedTitles : [],
    selectedTitle: typeof raw.selectedTitle === 'string' ? raw.selectedTitle : '',
    credits: typeof raw.credits === 'number' ? raw.credits : 0,
    famePoints: typeof raw.famePoints === 'number' ? raw.famePoints : 0,
    passTokens: typeof raw.passTokens === 'number' ? raw.passTokens : 0,
    passTierLevel: raw.passTierLevel === 1 || raw.passTierLevel === 2 ? raw.passTierLevel : 0,
    tutorialCompleted: Boolean(raw.tutorialCompleted),
  };
}

export function loadLocalProfileByUsername(username: string): PlayerProfile {
  const clean = normalizeUsername(username) || 'Боец';
  const key = clean.toLowerCase();
  const map = readLocalProfiles();
  if (map[key]) {
    return mergeWithDefaults(map[key].uid, clean, map[key]);
  }
  const sessionUid = getOrCreateLocalSessionUid();
  const created = createInitialProfile(sessionUid, clean);
  if (isDevUsername(clean)) {
    created.gems = Math.max(created.gems, 500);
    created.coins = Math.max(created.coins, 2500);
  }
  map[key] = created;
  writeLocalProfiles(map);
  return created;
}

export function claimLocalUsername(username: string): UsernameClaimResult {
  const clean = normalizeUsername(username);
  if (!clean) {
    return { ok: false, error: 'Введите ник (от 1 до 24 символов).' };
  }
  const key = clean.toLowerCase();
  const map = readLocalProfiles();
  const sessionUid = getOrCreateLocalSessionUid();
  const existing = map[key];

  // Dev nickname stays usable for the owner or fresh local sessions; reject other players stealing an already-owned local nick
  if (existing && isUsernameTakenByOther(existing.uid, sessionUid) && !isDevUsername(clean)) {
    return { ok: false, error: 'Этот ник уже занят! Выберите другой.' };
  }

  if (existing) {
    // Reclaim cleanly for same session or dev
    const merged = mergeWithDefaults(existing.uid, clean, existing);
    map[key] = merged;
    writeLocalProfiles(map);
    return { ok: true, profile: merged };
  }

  const created = createInitialProfile(sessionUid, clean);
  if (isDevUsername(clean)) {
    created.gems = Math.max(created.gems, 500);
    created.coins = Math.max(created.coins, 2500);
  }
  map[key] = created;
  writeLocalProfiles(map);
  return { ok: true, profile: created };
}

export function saveLocalProfile(profile: PlayerProfile) {
  const map = readLocalProfiles();
  map[profile.usernameLower] = profile;
  writeLocalProfiles(map);
}

export async function claimAndLoadProfile(username: string): Promise<UsernameClaimResult> {
  const clean = normalizeUsername(username);
  if (!clean) {
    return { ok: false, error: 'Введите ник (от 1 до 24 символов).' };
  }
  const user = auth?.currentUser;
  if (!db || !user || !user.emailVerified) {
    return claimLocalUsername(clean);
  }

  const lower = clean.toLowerCase();
  const usernameKey = encodeUsernameKey(clean);
  const claimRef = doc(db, 'usernames', usernameKey);

  try {
    const claimSnap = await getDoc(claimRef);
    if (claimSnap.exists()) {
      const claimData = claimSnap.data() as { uid?: string };
      if (isUsernameTakenByOther(claimData.uid, user.uid)) {
        return { ok: false, error: 'Этот ник уже занят! Выберите другой.' };
      }
    } else {
      await setDoc(claimRef, {
        uid: user.uid,
        username: clean,
        usernameLower: lower,
        updatedAt: serverTimestamp(),
      });
    }

    const snap = await getDoc(doc(db, 'players', user.uid));
    if (snap.exists()) {
      const data = snap.data() as PlayerProfile;
      const oldLower = (data.usernameLower || '').toLowerCase();
      if (oldLower && oldLower !== lower) {
        // Release previous username lock owned by this user
        try {
          const oldRef = doc(db, 'usernames', encodeUsernameKey(oldLower));
          const oldSnap = await getDoc(oldRef);
          if (oldSnap.exists() && (oldSnap.data() as { uid?: string }).uid === user.uid) {
            await deleteDoc(oldRef);
          }
        } catch {
          // Non-fatal cleanup
        }
      }
      const merged = mergeWithDefaults(user.uid, clean, data);
      await updateDoc(doc(db, 'players', user.uid), {
        username: clean,
        usernameLower: lower,
        updatedAt: serverTimestamp(),
      });
      saveLocalProfile(merged);
      return { ok: true, profile: merged };
    }

    const created = createInitialProfile(user.uid, clean);
    await setDoc(doc(db, 'players', user.uid), {
      ...created,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    saveLocalProfile(created);
    return { ok: true, profile: created };
  } catch (error) {
    console.warn('Cloud username claim failed, checking local fallback:', error);
    return claimLocalUsername(clean);
  }
}

export async function loadOrCreateCloudProfile(username: string): Promise<PlayerProfile> {
  const res = await claimAndLoadProfile(username);
  if (res.ok) return res.profile;
  return loadLocalProfileByUsername(username);
}

export async function saveProfile(profile: PlayerProfile): Promise<void> {
  saveLocalProfile(profile);
  if (!canUseCloudSync() || !db || !auth?.currentUser) return;
  const uid = auth.currentUser.uid;
  if (profile.uid !== uid && !isCloudAdmin()) return;
  const targetUid = profile.uid;
  const path = `players/${targetUid}`;
  try {
    await updateDoc(doc(db, 'players', targetUid), {
      username: normalizeUsername(profile.username) || 'Боец',
      usernameLower: (normalizeUsername(profile.username) || 'боец').toLowerCase(),
      trophies: Math.max(0, Math.floor(profile.trophies)),
      coins: Math.max(0, Math.floor(profile.coins)),
      gems: Math.max(0, Math.floor(profile.gems)),
      powerPoints: Math.max(0, Math.floor(profile.powerPoints)),
      credits: Math.max(0, Math.floor(profile.credits || 0)),
      famePoints: Math.max(0, Math.floor(profile.famePoints || 0)),
      unlockedBrawlers: profile.unlockedBrawlers.slice(0, 16),
      selectedBrawler: profile.selectedBrawler,
      brawlerLevels: profile.brawlerLevels,
      boxes: {
        regular: Math.max(0, Math.floor(profile.boxes.regular || 0)),
        big: Math.max(0, Math.floor(profile.boxes.big || 0)),
        mega: Math.max(0, Math.floor(profile.boxes.mega || 0)),
        starrDrop: Math.max(0, Math.floor(profile.boxes.starrDrop || 0)),
      },
      claimedTrophyMilestones: profile.claimedTrophyMilestones.slice(0, 32),
      wins: Math.max(0, Math.floor(profile.wins)),
      passTokens: Math.max(0, Math.floor(profile.passTokens || 0)),
      passTierLevel: profile.passTierLevel === 1 || profile.passTierLevel === 2 ? profile.passTierLevel : 0,
      claimedPassFree: (profile.claimedPassFree || []).slice(0, 40),
      claimedPassPaid: (profile.claimedPassPaid || []).slice(0, 40),
      claimedPassPlus: (profile.claimedPassPlus || []).slice(0, 40),
      quests: (profile.quests || []).slice(0, 16),
      unlockedSkins: (profile.unlockedSkins || []).slice(0, 32),
      unlockedPins: (profile.unlockedPins || []).slice(0, 32),
      unlockedTitles: (profile.unlockedTitles || []).slice(0, 16),
      selectedTitle: (profile.selectedTitle || '').slice(0, 40),
      tutorialCompleted: Boolean(profile.tutorialCompleted),
      ...(isCloudAdmin() ? { infiniteBoxes: Boolean(profile.infiniteBoxes) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function grantByUsername(
  targetUsername: string,
  mutator: (p: PlayerProfile) => PlayerProfile
): Promise<{ ok: boolean; message: string; updatedSelf?: PlayerProfile }> {
  const clean = normalizeUsername(targetUsername);
  if (!clean) return { ok: false, message: 'Укажите ник игрока' };
  const lower = clean.toLowerCase();

  // Always update local cache if present (works in offline/local mode too)
  const localMap = readLocalProfiles();
  let updatedLocal: PlayerProfile | undefined;
  if (localMap[lower]) {
    updatedLocal = mutator({ ...localMap[lower] });
    localMap[lower] = updatedLocal;
    writeLocalProfiles(localMap);
  } else {
    updatedLocal = mutator(createInitialProfile(`local_${lower.replace(/[^a-z0-9_-]/g, '') || 'p'}`, clean));
    localMap[lower] = updatedLocal;
    writeLocalProfiles(localMap);
  }

  // If signed in as verified cloud admin, also sync directly in Firestore
  if (db && isCloudAdmin()) {
    const path = 'players';
    try {
      const q = query(collection(db, path), where('usernameLower', '==', lower), limit(1));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const d = snap.docs[0];
        const next = mutator(d.data() as PlayerProfile);
        await updateDoc(doc(db, 'players', d.id), {
          trophies: Math.max(0, Math.floor(next.trophies)),
          coins: Math.max(0, Math.floor(next.coins)),
          gems: Math.max(0, Math.floor(next.gems)),
          powerPoints: Math.max(0, Math.floor(next.powerPoints)),
          credits: Math.max(0, Math.floor(next.credits || 0)),
          famePoints: Math.max(0, Math.floor(next.famePoints || 0)),
          passTokens: Math.max(0, Math.floor(next.passTokens || 0)),
          unlockedBrawlers: next.unlockedBrawlers.slice(0, 16),
          brawlerLevels: next.brawlerLevels,
          boxes: {
            regular: Math.max(0, Math.floor(next.boxes.regular || 0)),
            big: Math.max(0, Math.floor(next.boxes.big || 0)),
            mega: Math.max(0, Math.floor(next.boxes.mega || 0)),
            starrDrop: Math.max(0, Math.floor(next.boxes.starrDrop || 0)),
          },
          infiniteBoxes: Boolean(next.infiniteBoxes),
          updatedAt: serverTimestamp(),
        });
        return {
          ok: true,
          message: `Выдано игроку «${clean}» (синхронизировано в Firebase)`,
          updatedSelf: next,
        };
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  return {
    ok: true,
    message: `Выдано игроку «${clean}» (локально)`,
    updatedSelf: updatedLocal,
  };
}

export function subscribeShopConfig(onUpdate: (cfg: ShopConfig) => void): Unsubscribe {
  onUpdate(loadLocalShopConfig());
  if (!db || !auth?.currentUser) {
    return () => {};
  }
  const ref = doc(db, 'shopConfig', 'global');
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        const d = snap.data() as Partial<ShopConfig>;
        const cfg: ShopConfig = {
          freeAll: Boolean(d.freeAll),
          customOffer: d.customOffer ?? null,
        };
        saveLocalShopConfig(cfg);
        onUpdate(cfg);
      }
    },
    (error) => {
      console.warn('Shop config listener fallback to local:', error);
    }
  );
}

export async function saveShopConfig(cfg: ShopConfig): Promise<{ syncedCloud: boolean }> {
  saveLocalShopConfig(cfg);
  if (!db || !isCloudAdmin()) {
    return { syncedCloud: false };
  }
  const path = 'shopConfig/global';
  try {
    await setDoc(doc(db, 'shopConfig', 'global'), {
      freeAll: Boolean(cfg.freeAll),
      customOffer: cfg.customOffer ?? null,
      updatedAt: serverTimestamp(),
    });
    return { syncedCloud: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listOnlineRooms(): Promise<OnlineRoomInfo[]> {
  if (!db || !auth?.currentUser) return [];
  const path = 'rooms';
  try {
    const q = query(
      collection(db, path),
      where('status', 'in', ['waiting', 'playing']),
      limit(15)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as OnlineRoomInfo;
      return {
        roomId: d.id,
        hostUid: data.hostUid,
        mode: data.mode,
        status: data.status,
        maxPlayers: data.maxPlayers,
        playerCount: data.playerCount,
        seed: data.seed,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createOnlineRoom(mode: GameMode): Promise<OnlineRoomInfo | null> {
  if (!db || !canUseCloudSync() || !auth?.currentUser) return null;
  const roomId = `room_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const maxPlayers = mode === 'duel' ? 2 : 6;
  const seed = Math.floor(Math.random() * 900000) + 1000;
  const info: OnlineRoomInfo = {
    roomId,
    hostUid: auth.currentUser.uid,
    mode,
    status: 'waiting',
    maxPlayers,
    playerCount: 1,
    seed,
  };
  const path = `rooms/${roomId}`;
  try {
    await setDoc(doc(db, 'rooms', roomId), {
      ...info,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return info;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function setRoomStatus(
  roomId: string,
  status: 'waiting' | 'playing' | 'finished',
  playerCount?: number
): Promise<void> {
  if (!db || !canUseCloudSync()) return;
  const path = `rooms/${roomId}`;
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      status,
      ...(typeof playerCount === 'number' ? { playerCount } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function pushRoomPlayerState(
  roomId: string,
  state: RoomPlayerState
): Promise<void> {
  if (!db || !canUseCloudSync() || !auth?.currentUser) return;
  const uid = auth.currentUser.uid;
  const path = `rooms/${roomId}/players/${uid}`;
  try {
    await setDoc(doc(db, 'rooms', roomId, 'players', uid), {
      ...state,
      uid,
      x: Math.max(-100, Math.min(3000, state.x)),
      y: Math.max(-100, Math.min(3000, state.y)),
      hp: Math.max(0, Math.min(100000, state.hp)),
      maxHp: Math.max(1, Math.min(100000, state.maxHp)),
      superCharge: Math.max(0, Math.min(100, state.superCharge)),
      powerCubes: Math.max(0, Math.min(99, state.powerCubes)),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Skip transient network error during high-frequency sync
  }
}

export function subscribeRoomPlayers(
  roomId: string,
  onPlayers: (players: RoomPlayerState[]) => void
): Unsubscribe {
  if (!db || !auth?.currentUser) return () => {};
  const q = query(collection(db, 'rooms', roomId, 'players'), limit(6));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as RoomPlayerState);
      onPlayers(list);
    },
    (error) => {
      console.warn('Room player subscription error:', error);
    }
  );
}

export async function leaveOnlineRoom(roomId: string): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const uid = auth.currentUser.uid;
  try {
    await deleteDoc(doc(db, 'rooms', roomId, 'players', uid));
  } catch {
    // ignore cleanup failures
  }
}
