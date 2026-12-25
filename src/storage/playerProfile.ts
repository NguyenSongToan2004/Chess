import { HeadToHeadStats, MatchRecord, PlayerProfile } from '../types/chess';

const STORAGE_KEY = 'co_vua_up_profile_v1';

export const AVATAR_OPTIONS = ['👑', '🐉', '⚡', '🦊', '🐯', '🦅', '🔥', '⚔️'] as const;

export const DEFAULT_PROFILE: PlayerProfile = {
  name: 'Kỳ thủ',
  avatar: '👑',
  vfxEnabled: false,
  soundOn: true,
  pieceSet: 'classic',
  aiDifficulty: 'medium',
  wins: 0,
  losses: 0,
  draws: 0,
  streak: 0,
  bestStreak: 0,
  recentMatches: [],
  headToHead: {},
  solvedPuzzles: [],
};

export function normalizeOpponentKey(name: string): string {
  return name.trim().toLowerCase() || 'đối thủ online';
}

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROFILE, headToHead: {} };
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const headToHead: Record<string, HeadToHeadStats> =
      parsed.headToHead && typeof parsed.headToHead === 'object' ? parsed.headToHead : {};
    return {
      name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim().slice(0, 20) : DEFAULT_PROFILE.name,
      avatar: typeof parsed.avatar === 'string' && parsed.avatar ? parsed.avatar : DEFAULT_PROFILE.avatar,
      vfxEnabled: typeof parsed.vfxEnabled === 'boolean' ? parsed.vfxEnabled : DEFAULT_PROFILE.vfxEnabled,
      soundOn: typeof parsed.soundOn === 'boolean' ? parsed.soundOn : DEFAULT_PROFILE.soundOn,
      pieceSet: parsed.pieceSet === 'classic' || parsed.pieceSet === 'custom' ? parsed.pieceSet : DEFAULT_PROFILE.pieceSet,
      aiDifficulty:
        parsed.aiDifficulty === 'easy' ||
        parsed.aiDifficulty === 'medium' ||
        parsed.aiDifficulty === 'hard' ||
        parsed.aiDifficulty === 'master'
          ? parsed.aiDifficulty
          : DEFAULT_PROFILE.aiDifficulty,
      wins: Number.isFinite(parsed.wins) ? Number(parsed.wins) : 0,
      losses: Number.isFinite(parsed.losses) ? Number(parsed.losses) : 0,
      draws: Number.isFinite(parsed.draws) ? Number(parsed.draws) : 0,
      streak: Number.isFinite(parsed.streak) ? Number(parsed.streak) : 0,
      bestStreak: Number.isFinite(parsed.bestStreak) ? Number(parsed.bestStreak) : 0,
      recentMatches: Array.isArray(parsed.recentMatches) ? parsed.recentMatches.slice(0, 20) : [],
      headToHead,
      solvedPuzzles: Array.isArray(parsed.solvedPuzzles)
        ? parsed.solvedPuzzles.filter((id): id is string => typeof id === 'string')
        : [],
    };
  } catch {
    return { ...DEFAULT_PROFILE, headToHead: {}, solvedPuzzles: [] };
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordMatch(
  profile: PlayerProfile,
  match: Omit<MatchRecord, 'id' | 'date'>
): PlayerProfile {
  const nextStreak = match.result === 'win' ? profile.streak + 1 : 0;
  const record: MatchRecord = {
    ...match,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    date: Date.now(),
  };

  const oppKey = normalizeOpponentKey(match.opponent);
  const prevH2H = profile.headToHead[oppKey] ?? { wins: 0, losses: 0, draws: 0 };
  const nextH2H: HeadToHeadStats = {
    wins: prevH2H.wins + (match.result === 'win' ? 1 : 0),
    losses: prevH2H.losses + (match.result === 'loss' ? 1 : 0),
    draws: prevH2H.draws + (match.result === 'draw' ? 1 : 0),
  };

  const updated: PlayerProfile = {
    ...profile,
    wins: profile.wins + (match.result === 'win' ? 1 : 0),
    losses: profile.losses + (match.result === 'loss' ? 1 : 0),
    draws: profile.draws + (match.result === 'draw' ? 1 : 0),
    streak: nextStreak,
    bestStreak: Math.max(profile.bestStreak, nextStreak),
    recentMatches: [record, ...profile.recentMatches].slice(0, 20),
    headToHead: {
      ...profile.headToHead,
      [oppKey]: nextH2H,
    },
  };
  saveProfile(updated);
  return updated;
}

export function markPuzzleSolved(profile: PlayerProfile, puzzleId: string): PlayerProfile {
  if (profile.solvedPuzzles.includes(puzzleId)) return profile;
  const updated: PlayerProfile = {
    ...profile,
    solvedPuzzles: [...profile.solvedPuzzles, puzzleId],
  };
  saveProfile(updated);
  return updated;
}

export function resetProfileStats(profile: PlayerProfile): PlayerProfile {
  const updated: PlayerProfile = {
    ...profile,
    wins: 0,
    losses: 0,
    draws: 0,
    streak: 0,
    bestStreak: 0,
    recentMatches: [],
    headToHead: {},
  };
  saveProfile(updated);
  return updated;
}
