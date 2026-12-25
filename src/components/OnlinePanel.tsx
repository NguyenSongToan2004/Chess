import React, { useEffect, useState } from 'react';
import { Color, HeadToHeadStats, MatchRecord, OnlineRole } from '../types/chess';

export type RematchState = 'idle' | 'sent' | 'received';
export type DrawOfferState = 'idle' | 'sent' | 'received';

interface OnlinePanelProps {
  connected: boolean;
  role: OnlineRole;
  myOnlineColor: Color;
  isMyTurn: boolean;
  roomCode: string;
  hintMsg: string;
  initialRoomCode?: string;
  gameOver: boolean;
  canOfferDraw: boolean;
  drawState: DrawOfferState;
  myName: string;
  opponentName: string;
  headToHead: HeadToHeadStats;
  vsMatches: MatchRecord[];
  rematchState: RematchState;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onOfferDraw: () => void;
  onAcceptDraw: () => void;
  onDeclineDraw: () => void;
  onOfferRematch: () => void;
  onAcceptRematch: () => void;
  onDisconnect: () => void;
}

function copyText(text: string, onDone: () => void) {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(onDone).catch(() => onDone());
  } else {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch { /* noop */ }
    ta.remove();
    onDone();
  }
}

export const OnlinePanel: React.FC<OnlinePanelProps> = ({
  connected,
  role,
  myOnlineColor,
  isMyTurn,
  roomCode,
  hintMsg,
  initialRoomCode = '',
  gameOver,
  canOfferDraw,
  drawState,
  myName,
  opponentName,
  headToHead,
  vsMatches,
  rematchState,
  onCreateRoom,
  onJoinRoom,
  onOfferDraw,
  onAcceptDraw,
  onDeclineDraw,
  onOfferRematch,
  onAcceptRematch,
  onDisconnect,
}) => {
  const [tab, setTab] = useState<'host' | 'join'>(initialRoomCode ? 'join' : 'host');
  const [joinCodeIn, setJoinCodeIn] = useState(initialRoomCode);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showVsLog, setShowVsLog] = useState(false);

  useEffect(() => {
    if (initialRoomCode) {
      setTab('join');
      setJoinCodeIn(initialRoomCode);
    }
  }, [initialRoomCode]);

  const handleCopy = (val: string, key: string) => {
    if (!val) return;
    copyText(val, () => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1400);
    });
  };

  const inviteUrl = roomCode
    ? `${window.location.origin}${window.location.pathname}?room=${roomCode}`
    : '';

  const totalVs = headToHead.wins + headToHead.losses + headToHead.draws;

  return (
    <div className="rounded-xl bg-stone-950/80 border border-sky-500/35 p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-sky-300">Phòng Online</span>
        <span
          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border flex items-center gap-1.5 ${
            connected
              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
              : 'bg-stone-800 text-stone-300 border-stone-700'
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${connected ? 'bg-emerald-400' : 'bg-stone-500'}`} />
          {connected ? 'Đã kết nối' : 'Chưa kết nối'}
        </span>
      </div>

      {!connected ? (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setTab('host')}
              className={`py-1.5 rounded-lg text-xs transition ${
                tab === 'host' ? 'font-semibold bg-sky-600 text-white' : 'font-medium bg-stone-800 text-stone-300 hover:bg-stone-700'
              }`}
            >
              Tạo phòng
            </button>
            <button
              type="button"
              onClick={() => setTab('join')}
              className={`py-1.5 rounded-lg text-xs transition ${
                tab === 'join' ? 'font-semibold bg-sky-600 text-white' : 'font-medium bg-stone-800 text-stone-300 hover:bg-stone-700'
              }`}
            >
              Vào phòng
            </button>
          </div>

          {tab === 'host' ? (
            <div className="space-y-2 text-xs">
              <button
                type="button"
                onClick={onCreateRoom}
                className="w-full py-1.5 rounded-lg font-semibold bg-amber-500 hover:bg-amber-400 text-stone-950 transition"
              >
                {roomCode ? 'Tạo phòng khác' : 'Tạo phòng ngay'}
              </button>
              {roomCode && (
                <div className="space-y-1.5 rounded-lg bg-stone-900/90 border border-stone-700/80 p-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-stone-400">Mã phòng:</span>
                    <span className="text-base font-bold font-mono tracking-widest text-amber-300">
                      {roomCode}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(roomCode, 'code')}
                      className="px-2 py-0.5 rounded bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-600 text-[11px]"
                    >
                      {copiedKey === 'code' ? 'Đã copy!' : 'Copy mã'}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(inviteUrl, 'link')}
                    className="w-full py-1 rounded bg-sky-600/20 hover:bg-sky-600/30 text-sky-300 border border-sky-500/40 font-medium text-[11px] transition"
                  >
                    {copiedKey === 'link' ? 'Đã copy link mời' : 'Copy link mời gửi bạn bè'}
                  </button>
                  <div className="flex items-center justify-center gap-1.5 pt-0.5 text-[11px] text-amber-300/90">
                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                    <span>Đang chờ đối thủ vào phòng...</span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2 text-xs">
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={joinCodeIn}
                  onChange={(e) => setJoinCodeIn(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && joinCodeIn.trim()) onJoinRoom(joinCodeIn);
                  }}
                  placeholder="Nhập mã phòng (vd: 4821)"
                  maxLength={8}
                  className="flex-1 rounded-lg bg-stone-900 border border-stone-700 px-2.5 py-1.5 text-xs font-mono text-stone-100"
                />
                <button
                  type="button"
                  onClick={() => onJoinRoom(joinCodeIn)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-semibold shrink-0 transition"
                >
                  Vào
                </button>
              </div>
            </div>
          )}

          <p className="text-[11px] text-stone-400 leading-snug">{hintMsg}</p>
        </div>
      ) : (
        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-emerald-300 font-semibold truncate">
              {myOnlineColor === 'w' ? '♔ Bạn cầm Trắng' : '♚ Bạn cầm Đen'}
              <span className="text-stone-400 font-normal ml-1">
                ({role === 'host' ? 'Chủ phòng' : 'Khách'})
              </span>
            </span>
            <button
              type="button"
              onClick={onDisconnect}
              className="px-2 py-0.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 shrink-0 text-[11px]"
            >
              Thoát
            </button>
          </div>

          {!gameOver && (
            <div className="space-y-1.5">
              <div
                className={`text-center py-1 px-2 rounded-lg text-[11px] font-semibold border ${
                  isMyTurn
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-stone-900/80 border-stone-700/80 text-stone-400'
                }`}
              >
                {isMyTurn ? 'Tới lượt bạn đi' : 'Đang chờ đối thủ đi...'}
              </div>

              {drawState === 'received' ? (
                <div className="rounded-lg bg-amber-500/15 border border-amber-400/40 p-2 space-y-1.5">
                  <div className="text-[11px] text-amber-200 font-semibold text-center">
                    Đối thủ đề nghị hòa cờ
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={onAcceptDraw}
                      className="py-1 rounded-md bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-semibold text-[11px] transition"
                    >
                      Đồng ý hòa
                    </button>
                    <button
                      type="button"
                      onClick={onDeclineDraw}
                      className="py-1 rounded-md bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-600 text-[11px] transition"
                    >
                      Từ chối
                    </button>
                  </div>
                </div>
              ) : drawState === 'sent' ? (
                <div className="text-center py-1 rounded-lg bg-stone-900/90 border border-stone-700 text-stone-400 text-[11px]">
                  Đã gửi lời mời hòa cờ...
                </div>
              ) : (
                canOfferDraw && (
                  <button
                    type="button"
                    onClick={onOfferDraw}
                    className="w-full py-1 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-700 text-[11px] font-medium transition"
                  >
                    Xin hòa (½)
                  </button>
                )
              )}
            </div>
          )}

          {/* Tỉ số đối đầu giữa 2 người */}
          <div className="rounded-lg bg-stone-900/90 border border-stone-800 px-2.5 py-2 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-stone-400 font-medium">Đối đầu ({totalVs} ván)</span>
              {vsMatches.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowVsLog((v) => !v)}
                  className="text-[10px] text-sky-300 hover:text-sky-200 underline"
                >
                  {showVsLog ? 'Ẩn lịch sử' : 'Xem lịch sử'}
                </button>
              )}
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-stone-200 font-semibold truncate max-w-[95px]">{myName}</span>
              <div className="flex items-center gap-1.5 font-mono font-bold text-sm">
                <span className="text-emerald-400">{headToHead.wins}</span>
                <span className="text-stone-600">-</span>
                <span className="text-rose-400">{headToHead.losses}</span>
                {headToHead.draws > 0 && (
                  <span className="text-[10px] text-stone-400 font-normal">({headToHead.draws} hòa)</span>
                )}
              </div>
              <span className="text-stone-200 font-semibold truncate max-w-[95px] text-right">{opponentName}</span>
            </div>

            {showVsLog && vsMatches.length > 0 && (
              <div className="pt-1.5 mt-1 border-t border-stone-800 space-y-1 max-h-28 overflow-y-auto custom-scroll">
                {vsMatches.slice(0, 8).map((m) => (
                  <div key={m.id} className="flex items-center justify-between text-[11px] text-stone-300">
                    <span
                      className={
                        m.result === 'win'
                          ? 'text-emerald-400 font-semibold'
                          : m.result === 'loss'
                            ? 'text-rose-400 font-semibold'
                            : 'text-stone-400 font-semibold'
                      }
                    >
                      {m.result === 'win' ? 'Thắng' : m.result === 'loss' ? 'Thua' : 'Hòa'}
                    </span>
                    <span className="text-stone-400">{m.moves} nước</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Tái đấu sau khi hết trận */}
          {gameOver && (
            <div>
              {rematchState === 'received' ? (
                <button
                  type="button"
                  onClick={onAcceptRematch}
                  className="w-full py-1.5 rounded-lg font-semibold bg-emerald-500 hover:bg-emerald-400 text-stone-950 animate-pulse transition"
                >
                  Chấp nhận tái đấu (Đổi bên)
                </button>
              ) : rematchState === 'sent' ? (
                <div className="text-center py-1.5 rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-200 text-[11px] font-medium">
                  Đang chờ đối thủ đồng ý tái đấu...
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onOfferRematch}
                  className="w-full py-1.5 rounded-lg font-semibold bg-amber-500 hover:bg-amber-400 text-stone-950 transition"
                >
                  Tái đấu (Đổi bên Trắng ↔ Đen)
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
