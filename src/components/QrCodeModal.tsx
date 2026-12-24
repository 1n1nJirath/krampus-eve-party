import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { X, Smartphone, ExternalLink, Copy, Check, Wifi, RefreshCw } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { TEAM_ORDER } from '../data/initialData';

interface QrCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  isAdmin?: boolean;
}

export const QrCodeModal: React.FC<QrCodeModalProps> = ({ isOpen, onClose, isAdmin }) => {
  const { state, lanIp, ensureTeamSessionTokens, rotateTeamSessionToken } = useGame();
  const isAdminHost =
    Boolean(isAdmin) ||
    (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin'));
  const hasAllTokens = TEAM_ORDER.every((tid) => Boolean(state.teamSessionTokens?.[tid]));

  useEffect(() => {
    if (isOpen && isAdminHost && !hasAllTokens) {
      ensureTeamSessionTokens();
    }
  }, [isOpen, isAdminHost, hasAllTokens, ensureTeamSessionTokens]);
  const port = window.location.port ? `:${window.location.port}` : '';
  const defaultOrigin =
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
      ? `${window.location.protocol}//${lanIp}${port}`
      : window.location.origin;

  const [customOrigin, setCustomOrigin] = useState<string>(defaultOrigin);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  if (!isOpen) return null;

  const baseUrl = customOrigin.replace(/\/$/, '');

  const copyLink = (url: string) => {
    navigator.clipboard.writeText(url).catch(() => {});
    setCopiedUrl(url);
    setTimeout(() => setCopiedUrl(null), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 overflow-y-auto">
      <div className="relative w-full max-w-5xl rounded-3xl bg-slate-900 border-2 border-amber-500/50 shadow-[0_0_60px_rgba(220,38,38,0.35)] p-6 md:p-8 text-slate-100">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2.5 rounded-full bg-slate-800 hover:bg-red-900/60 text-slate-300 hover:text-white border border-slate-700 transition"
        >
          <X className="w-6 h-6" />
        </button>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5 mb-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-950/90 border border-red-600/50 text-amber-300 text-xs font-bold uppercase tracking-wider mb-2">
              <Smartphone className="w-4 h-4" /> Team Controller Connection
            </div>
            <h2 className="text-2xl md:text-3xl font-extrabold text-white">
              สแกน QR Code สำหรับ GM ประจำแก๊ง (4 แก๊ง)
            </h2>
            <p className="text-slate-400 text-sm mt-1">
              ใช้สมาร์ตโฟนสแกนเพื่อเข้าสู่หน้าจอกดส่งคำตอบแบบ Realtime (ไม่ต้องสมัครสมาชิก)
            </p>
          </div>

          <div className="flex flex-col gap-1.5 min-w-[280px] pr-12">
            <label className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
              <Wifi className="w-3.5 h-3.5" /> URL หลักสำหรับสแกน (แก้ได้หากใช้ Ngrok / Vercel):
            </label>
            <input
              type="text"
              value={customOrigin}
              onChange={(e) => setCustomOrigin(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm font-mono text-amber-300 focus:outline-none focus:border-amber-400"
              placeholder="http://192.168.1.x:5173"
            />
          </div>
        </div>

        {/* Warning when opened on non-Host tab without teamSessionTokens */}
        {!isAdminHost && !hasAllTokens && (
          <div className="mb-5 rounded-2xl bg-amber-950/60 border border-amber-500/60 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm font-bold text-amber-200">
              ⚠️ หน้านี้ยังไม่มีรหัส Token ของเครื่อง Host — กรุณาเปิด QR Code จากหน้า <code className="px-1.5 py-0.5 rounded bg-black/40 text-amber-300">/admin</code> เพื่อซิงก์ Token ประจำแก๊งให้ตรงกัน
            </div>
            <a
              href="/admin"
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shrink-0"
            >
              ไปที่หน้า /admin →
            </a>
          </div>
        )}

        {/* 4 Direct Team QR Codes (Strictly token-locked per team) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
          {TEAM_ORDER.map((tid) => {
            const team = state.teams[tid];
            const token = state.teamSessionTokens?.[tid];
            const teamUrl = token
              ? `${baseUrl}/play?team=${tid}&token=${encodeURIComponent(token)}`
              : '';
            const relativeTeamUrl = token
              ? `/play?team=${tid}&token=${encodeURIComponent(token)}`
              : '';
            return (
              <div
                key={tid}
                className="flex flex-col items-center justify-between p-4 rounded-2xl bg-slate-950/90 border border-slate-800 hover:border-slate-600 transition"
              >
                <div className="text-center mb-2">
                  <div className="text-2xl mb-0.5">{team.icon}</div>
                  <div className="font-extrabold text-sm text-white line-clamp-1">
                    {team.isRegistered ? team.name : `แก๊ง ${team.number} (รอลงทะเบียน)`}
                  </div>
                  <div className="text-xs font-mono text-amber-400">
                    แก๊ง {team.number} ({tid})
                  </div>
                  {token ? (
                    <div className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-950/90 border border-emerald-500/40 text-[10px] font-mono text-emerald-300">
                      <span>🔑 {token}</span>
                    </div>
                  ) : isAdminHost ? (
                    <div className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-950/90 border border-amber-500/40 text-[10px] font-bold text-amber-300">
                      <span>⏳ กำลังสร้าง Token...</span>
                    </div>
                  ) : (
                    <div className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-950/90 border border-red-500/40 text-[10px] font-bold text-red-300">
                      <span>🔒 ต้องเปิดจาก /admin</span>
                    </div>
                  )}
                </div>

                {teamUrl ? (
                  <div className="p-2.5 bg-white rounded-xl shadow">
                    <QRCodeSVG value={teamUrl} size={135} level="M" />
                  </div>
                ) : (
                  <div className="w-[155px] h-[155px] rounded-xl bg-slate-900 border border-dashed border-slate-700 flex items-center justify-center p-3 text-center text-xs text-slate-400 font-bold">
                    {isAdminHost ? 'กำลังสร้าง QR Code...' : 'เปิด QR จากหน้า /admin เพื่อแสดงรหัส Token'}
                  </div>
                )}

                <div className="w-full mt-3 flex flex-col gap-1.5">
                  <button
                    disabled={!teamUrl}
                    onClick={() => teamUrl && copyLink(teamUrl)}
                    className="w-full py-1.5 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-xs font-mono text-slate-300 flex items-center justify-center gap-1 border border-slate-800"
                  >
                    {copiedUrl === teamUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    คัดลอกลิงก์ + Token
                  </button>
                  <button
                    type="button"
                    disabled={!token}
                    onClick={() => rotateTeamSessionToken(tid)}
                    className="w-full py-1.5 px-2 rounded-lg bg-amber-950/70 hover:bg-amber-900/80 disabled:opacity-40 border border-amber-500/40 text-amber-200 text-xs font-bold flex items-center justify-center gap-1 transition"
                    title="สุ่ม Token ใหม่ทันที (ลิงก์/QR เดิมจะถูกยกเลิก)"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>🔄 Rotate Token</span>
                  </button>
                  {relativeTeamUrl && (
                    <a
                      href={relativeTeamUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full py-1.5 px-2 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/70 border border-emerald-500/30 text-emerald-200 text-xs font-bold flex items-center justify-center gap-1 transition"
                    >
                      เปิดแท็บทดสอบ <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-4 rounded-2xl bg-slate-950/90 border border-slate-800 p-4">
          <div className="p-2 bg-white rounded-xl shadow">
            <QRCodeSVG value={`${baseUrl}/mc`} size={96} level="M" />
          </div>
          <div className="flex-1 min-w-[200px]">
            <div className="font-extrabold text-sm text-white">🎤 มือถือ MC</div>
            <p className="text-xs text-slate-400 mt-1">
              บอกว่าถึงช่วงไหน ต้องพูดอะไร และต่อไปคืออะไร ดูได้อย่างเดียว กดอะไรในเกมไม่ได้
            </p>
          </div>
          <a
            href="/mc"
            target="_blank"
            rel="noreferrer"
            className="py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1"
          >
            เปิดหน้า MC <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </div>
  );
};
