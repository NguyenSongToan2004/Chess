import React, { useEffect, useState } from 'react';
import { GameVariant, PieceSet, PlayerProfile } from '../types/chess';
import { AVATAR_OPTIONS } from '../storage/playerProfile';

interface ProfileModalProps {
  open: boolean;
  profile: PlayerProfile;
  onSaveIdentity: (name: string, avatar: string, vfxEnabled: boolean, soundOn: boolean, pieceSet: PieceSet) => void;
  onResetStats: () => void;
  onClose: () => void;
}

const VARIANT_LABEL: Record<GameVariant, string> = {
  mystery: 'Cờ Úp',
  blind_mystery: 'Mù Màu',
  classic: 'Thường',
};

function formatShortDate(ts: number): string {
  const d = new Date(ts);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm} ${hh}:${min}`;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  open,
  profile,
  onSaveIdentity,
  onResetStats,
  onClose,
}) => {
  const [nameIn, setNameIn] = useState(profile.name);
  const [avatarIn, setAvatarIn] = useState(profile.avatar);
  const [vfxIn, setVfxIn] = useState(profile.vfxEnabled);
  const [soundIn, setSoundIn] = useState(profile.soundOn);
  const [pieceSetIn, setPieceSetIn] = useState<PieceSet>(profile.pieceSet);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (open) {
      setNameIn(profile.name);
      setAvatarIn(profile.avatar);
      setVfxIn(profile.vfxEnabled);
      setSoundIn(profile.soundOn);
      setPieceSetIn(profile.pieceSet);
      setConfirmReset(false);
    }
  }, [open, profile.name, profile.avatar, profile.vfxEnabled, profile.soundOn, profile.pieceSet]);

  if (!open) return null;

  const totalGames = profile.wins + profile.losses + profile.draws;
  const winRate = totalGames > 0 ? Math.round((profile.wins / totalGames) * 100) : 0;

  const handleSave = () => {
    const clean = nameIn.trim().slice(0, 20) || 'Kỳ thủ';
    onSaveIdentity(clean, avatarIn, vfxIn, soundIn, pieceSetIn);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 bg-stone-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleSave();
      }}
    >
      <div className="glass-panel rounded-2xl max-w-md w-full p-5 shadow-2xl max-h-[88vh] overflow-y-auto custom-scroll space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-amber-300 flex items-center gap-2">
            <span>{avatarIn}</span>
            <span>Hồ sơ người chơi</span>
          </h2>
          <button
            type="button"
            onClick={handleSave}
            className="w-8 h-8 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 flex items-center justify-center"
          >
            ✕
          </button>
        </div>

        {/* Tên & Avatar */}
        <div className="space-y-2.5">
          <div>
            <label htmlFor="playerNameInput" className="block text-xs text-stone-400 mb-1">
              Tên hiển thị (hiện cả khi đấu Online)
            </label>
            <input
              id="playerNameInput"
              type="text"
              maxLength={20}
              value={nameIn}
              onChange={(e) => setNameIn(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSave();
              }}
              placeholder="Nhập tên của bạn..."
              className="w-full rounded-xl bg-stone-900 border border-stone-700 px-3 py-2 text-sm text-stone-100 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <span className="block text-xs text-stone-400 mb-1.5">Chọn biểu tượng</span>
            <div className="grid grid-cols-8 gap-1.5">
              {AVATAR_OPTIONS.map((av) => (
                <button
                  key={av}
                  type="button"
                  onClick={() => setAvatarIn(av)}
                  className={`h-9 rounded-lg text-lg flex items-center justify-center border transition ${
                    avatarIn === av
                      ? 'bg-amber-500/25 border-amber-400 scale-105'
                      : 'bg-stone-900/80 border-stone-800 hover:border-stone-600'
                  }`}
                >
                  {av}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-stone-900/80 border border-stone-800 text-xs text-stone-200 cursor-pointer select-none">
              <span>Hiệu ứng</span>
              <input
                type="checkbox"
                checked={vfxIn}
                onChange={(e) => setVfxIn(e.target.checked)}
                className="w-4 h-4 rounded accent-amber-500"
              />
            </label>
            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-stone-900/80 border border-stone-800 text-xs text-stone-200 cursor-pointer select-none">
              <span>Âm thanh</span>
              <input
                type="checkbox"
                checked={soundIn}
                onChange={(e) => setSoundIn(e.target.checked)}
                className="w-4 h-4 rounded accent-amber-500"
              />
            </label>
          </div>

          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-stone-900/80 border border-stone-800 text-xs text-stone-200">
            <span>Bộ quân cờ</span>
            <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-stone-950 border border-stone-800">
              <button
                type="button"
                onClick={() => setPieceSetIn('classic')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition ${
                  pieceSetIn === 'classic' ? 'bg-amber-500 text-stone-950' : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                Cổ điển
              </button>
              <button
                type="button"
                onClick={() => setPieceSetIn('custom')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition ${
                  pieceSetIn === 'custom' ? 'bg-stone-700 text-white' : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                Tượng 3D
              </button>
            </div>
          </div>
        </div>

        {/* Thống kê */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-stone-900/80 border border-stone-800 p-2.5">
            <div className="text-[11px] text-stone-400">Tổng ván</div>
            <div className="text-lg font-extrabold text-stone-100 mt-0.5">{totalGames}</div>
          </div>
          <div className="rounded-xl bg-stone-900/80 border border-stone-800 p-2.5">
            <div className="text-[11px] text-stone-400">Tỉ lệ thắng</div>
            <div className="text-lg font-extrabold text-emerald-400 mt-0.5">{winRate}%</div>
          </div>
          <div className="rounded-xl bg-stone-900/80 border border-stone-800 p-2.5">
            <div className="text-[11px] text-stone-400">Chuỗi thắng</div>
            <div className="text-lg font-extrabold text-amber-300 mt-0.5">
              {profile.streak}
              <span className="text-[11px] font-medium text-stone-500 ml-1">/ {profile.bestStreak}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-center gap-4 text-xs text-stone-300 bg-stone-900/60 rounded-xl py-2 border border-stone-800/80">
          <span>
            Thắng: <strong className="text-emerald-400">{profile.wins}</strong>
          </span>
          <span className="text-stone-700">•</span>
          <span>
            Thua: <strong className="text-rose-400">{profile.losses}</strong>
          </span>
          <span className="text-stone-700">•</span>
          <span>
            Hòa: <strong className="text-stone-200">{profile.draws}</strong>
          </span>
        </div>

        {/* Lịch sử gần đây */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Ván gần đây ({profile.recentMatches.length})
            </span>
            {totalGames > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (!confirmReset) {
                    setConfirmReset(true);
                    return;
                  }
                  onResetStats();
                  setConfirmReset(false);
                }}
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-md transition ${
                  confirmReset
                    ? 'bg-rose-500 text-white'
                    : 'text-stone-500 hover:text-rose-400'
                }`}
              >
                {confirmReset ? 'Bấm lần nữa để xóa' : 'Xóa thống kê'}
              </button>
            )}
          </div>
          <div className="custom-scroll max-h-40 overflow-y-auto space-y-1.5 pr-1">
            {profile.recentMatches.length === 0 ? (
              <div className="text-xs text-stone-500 italic text-center py-3 bg-stone-900/40 rounded-xl border border-stone-800/60">
                Chưa có lịch sử ván đấu nào (AI / Online).
              </div>
            ) : (
              profile.recentMatches.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-stone-900/75 border border-stone-800/90 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                        m.result === 'win'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : m.result === 'loss'
                            ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                            : 'bg-stone-700 text-stone-200'
                      }`}
                    >
                      {m.result === 'win' ? 'THẮNG' : m.result === 'loss' ? 'THUA' : 'HÒA'}
                    </span>
                    <div className="truncate">
                      <span className="text-stone-200 font-medium">vs {m.opponent}</span>
                      <span className="text-stone-500 ml-1.5 text-[11px]">
                        • {VARIANT_LABEL[m.variant]} ({m.moves} nước)
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] text-stone-500 shrink-0 font-mono">
                    {formatShortDate(m.date)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={handleSave}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-stone-950 transition"
          >
            Lưu hồ sơ
          </button>
        </div>
      </div>
    </div>
  );
};
