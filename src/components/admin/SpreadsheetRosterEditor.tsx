import React, { useEffect, useRef, useState } from 'react';
import { ClipboardPaste, Download, Plus, Save, Trash2, Upload } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { TEAM_ORDER } from '../../data/initialData';
import {
  buildRosterCsvTemplate,
  normalizeTeamMembers,
  parseRosterBulkText,
} from '../../logic/rosterLogic';
import { DEPARTMENTS, getNicknameProblem, MEMBER_YEARS, NICKNAME_MAX } from '../../logic/memberRules';
import { Team, TeamId, TeamMember } from '../../types/game';

/** The listed choices, plus whatever an older list already holds, so nothing is lost on save. */
const withCurrent = (list: readonly string[], value: string) =>
  !value || list.includes(value) ? list : [value, ...list];

interface SheetRow {
  rowId: string;
  teamId: TeamId;
  name: string;
  dept: string;
  year: string;
}

export const SpreadsheetRosterEditor: React.FC = () => {
  const { state, updateAllTeamProfiles, forceSyncAllScreens } = useGame();
  const [rows, setRows] = useState<SheetRow[]>([]);
  const [dirty, setDirty] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [replaceOnImport, setReplaceOnImport] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const tableRef = useRef<HTMLTableElement | null>(null);

  const loadFromState = () => {
    const initial: SheetRow[] = [];
    for (const tid of TEAM_ORDER) {
      const t = state.teams[tid];
      const members = normalizeTeamMembers(t, state.defaultRosters?.[tid]);
      members.forEach((m, idx) => {
        initial.push({
          rowId: m.id || `${tid}-r-${idx}-${Date.now()}`,
          teamId: tid,
          name: m.name,
          dept: m.dept,
          year: m.year,
        });
      });
    }
    setRows(initial);
    setDirty(false);
  };

  useEffect(() => {
    if (!dirty) {
      loadFromState();
    }
  }, [state.teams]);

  const flashStatus = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3500);
  };

  const handleAddRow = (teamId: TeamId = 'team1') => {
    setRows((prev) => [
      ...prev,
      {
        rowId: `row-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        teamId,
        name: '',
        dept: '',
        year: '',
      },
    ]);
    setDirty(true);
  };

  const handleUpdateRow = (rowId: string, patch: Partial<SheetRow>) => {
    setRows((prev) => prev.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r)));
    setDirty(true);
  };

  const handleDeleteRow = (rowId: string) => {
    setRows((prev) => prev.filter((r) => r.rowId !== rowId));
    setDirty(true);
  };

  const handleCellKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    rowIndex: number,
    colIndex: number
  ) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const nextRowIdx = rowIndex + 1;
    if (nextRowIdx >= rows.length) {
      const currentTeam = rows[rowIndex]?.teamId || 'team1';
      handleAddRow(currentTeam);
      setTimeout(() => {
        const nextInput = tableRef.current?.querySelector<HTMLInputElement>(
          `input[data-row="${nextRowIdx}"][data-col="${colIndex}"]`
        );
        nextInput?.focus();
      }, 20);
    } else {
      const nextInput = tableRef.current?.querySelector<HTMLInputElement>(
        `input[data-row="${nextRowIdx}"][data-col="${colIndex}"]`
      );
      nextInput?.focus();
    }
  };

  const applyImportedRows = (parsed: ReturnType<typeof parseRosterBulkText>) => {
    if (parsed.length === 0) {
      flashStatus('ไม่พบข้อมูลรายชื่อที่นำเข้าได้');
      return;
    }
    const newRows: SheetRow[] = parsed.map((p, idx) => ({
      rowId: `imp-${Date.now().toString(36)}-${idx}`,
      teamId: p.teamId,
      name: p.name,
      dept: p.dept,
      year: p.year,
    }));
    setRows((prev) => (replaceOnImport ? newRows : [...prev, ...newRows]));
    setDirty(true);
    setPasteOpen(false);
    setPasteText('');
    flashStatus(`นำเข้า ${newRows.length} รายชื่อลงในตารางแล้ว (กด "บันทึก & ซิงก์ทุกจอ" เพื่อยืนยัน)`);
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseRosterBulkText(text, 'team1');
      applyImportedRows(parsed);
    } catch {
      flashStatus('ไม่สามารถอ่านไฟล์ .csv ได้');
    }
  };

  const handleDownloadTemplate = () => {
    const csv = buildRosterCsvTemplate();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'krampus-roster-template.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSaveAndSync = () => {
    const grouped: Record<TeamId, TeamMember[]> = {
      team1: [],
      team2: [],
      team3: [],
      team4: [],
    };
    rows.forEach((r) => {
      const name = r.name.trim();
      if (!name) return;
      grouped[r.teamId].push({
        id: `${r.teamId}-m-${grouped[r.teamId].length + 1}`,
        name,
        dept: r.dept.trim(),
        year: r.year.trim(),
      });
    });

    const updates: Partial<Record<TeamId, Partial<Team>>> = {};
    for (const tid of TEAM_ORDER) {
      updates[tid] = {
        members: grouped[tid],
        roster: grouped[tid].map((m) => m.name),
      };
    }
    updateAllTeamProfiles(updates);
    forceSyncAllScreens();
    setDirty(false);
    flashStatus('บันทึกและซิงก์รายชื่อทั้ง 4 กลุ่มไปยัง /display และ /play แล้ว ✓');
  };

  const countByTeam = TEAM_ORDER.reduce((acc, tid) => {
    acc[tid] = rows.filter((r) => r.teamId === tid && r.name.trim()).length;
    return acc;
  }, {} as Record<TeamId, number>);

  return (
    <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-black text-white">
            📊 Spreadsheet Roster Manager (แก้ไขรายชื่อแบบตาราง)
          </h3>
          <p className="text-xs text-slate-400">
            แก้ไขในตารางได้ทันที • กด Tab / Enter เลื่อนช่อง • รองรับวางจาก Google Sheets / Excel และอัปโหลด .csv
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleAddRow('team1')}
            className="min-h-[48px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 font-black text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-emerald-400" />
            <span>+ เพิ่มแถว</span>
          </button>

          <button
            type="button"
            onClick={() => setPasteOpen((v) => !v)}
            className="min-h-[48px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/40 font-black text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <ClipboardPaste className="w-4 h-4" />
            <span>วางจาก Sheets/Excel</span>
          </button>

          <label className="min-h-[48px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-300 border border-sky-500/40 font-black text-xs flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>อัปโหลด .csv</span>
            <input type="file" accept=".csv,.tsv,.txt" className="hidden" onChange={handleCsvUpload} />
          </label>

          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="min-h-[48px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>ดาวน์โหลดไฟล์ตัวอย่าง (.csv)</span>
          </button>

          <button
            type="button"
            onClick={handleSaveAndSync}
            className={`min-h-[48px] px-4 rounded-xl font-black text-xs flex items-center gap-1.5 cursor-pointer transition ${
              dirty
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-[0_0_18px_rgba(16,185,129,0.5)] animate-pulse'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
            }`}
          >
            <Save className="w-4 h-4" />
            <span>{dirty ? 'บันทึก & ซิงก์ทุกจอ*' : 'บันทึก & ซิงก์ทุกจอ'}</span>
          </button>
        </div>
      </div>

      {/* Team Count Summary Pills */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {TEAM_ORDER.map((tid) => (
          <span
            key={tid}
            className="px-3 py-1 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 font-bold"
          >
            {state.teams[tid].icon} แก๊ง {state.teams[tid].number}:{' '}
            <span className="text-amber-300 font-mono">{countByTeam[tid]} คน</span>
          </span>
        ))}
        {statusMsg && (
          <span className="px-3 py-1 rounded-lg bg-emerald-950 border border-emerald-400 text-emerald-200 font-bold">
            {statusMsg}
          </span>
        )}
      </div>

      {/* Bulk Paste Drawer */}
      {pasteOpen && (
        <div className="rounded-xl bg-slate-950 border border-amber-500/50 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-black text-amber-300">
              📋 วางข้อมูลจาก Google Sheets / Excel (คอลัมน์: กลุ่ม, ชื่อ, ภาควิชา, ปี หรือ ชื่อ, ภาควิชา, ปี, กลุ่ม)
            </span>
            <label className="flex items-center gap-1.5 text-xs text-slate-300 font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={replaceOnImport}
                onChange={(e) => setReplaceOnImport(e.target.checked)}
              />
              <span>เขียนทับตารางเดิมทั้งหมด</span>
            </label>
          </div>
          <textarea
            rows={5}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={'Team 1\tสมชาย\tChem\t2\nTeam 2\tสมหญิง\tBiozoo\t1'}
            className="w-full rounded-xl bg-slate-900 border border-slate-700 p-3 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setPasteOpen(false)}
              className="min-h-[48px] px-4 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              onClick={() => applyImportedRows(parseRosterBulkText(pasteText, 'team1'))}
              className="min-h-[48px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
            >
              นำเข้าลงตาราง ➔
            </button>
          </div>
        </div>
      )}

      {/* Editable Spreadsheet Grid */}
      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950">
        <table ref={tableRef} className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-900 border-b border-slate-800 text-slate-300 font-black">
              <th className="p-2.5 w-10 text-center">#</th>
              <th className="p-2.5 w-36">กลุ่ม (Team)</th>
              <th className="p-2.5 min-w-[180px]">ชื่อ (Name)</th>
              <th className="p-2.5 min-w-[140px]">ภาควิชา (Dept)</th>
              <th className="p-2.5 w-28">ปี (Year)</th>
              <th className="p-2.5 w-16 text-center">ลบ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {rows.map((row, rowIdx) => (
              <tr key={row.rowId} className="hover:bg-slate-900/50">
                <td className="p-1.5 text-center font-mono text-slate-500">{rowIdx + 1}</td>
                <td className="p-1.5">
                  <select
                    value={row.teamId}
                    onChange={(e) =>
                      handleUpdateRow(row.rowId, { teamId: e.target.value as TeamId })
                    }
                    className="w-full min-h-[40px] px-2 rounded-lg bg-slate-900 border border-slate-700 text-amber-300 font-bold cursor-pointer"
                  >
                    {TEAM_ORDER.map((tid) => (
                      <option key={tid} value={tid}>
                        แก๊ง {state.teams[tid].number}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="p-1.5">
                  <input
                    type="text"
                    data-row={rowIdx}
                    data-col={0}
                    value={row.name}
                    onChange={(e) => handleUpdateRow(row.rowId, { name: e.target.value })}
                    onKeyDown={(e) => handleCellKeyDown(e, rowIdx, 0)}
                    placeholder="ชื่อเล่น"
                    className="w-full min-h-[40px] px-2.5 rounded-lg bg-slate-900 border border-slate-800 focus:border-amber-400 text-white font-bold focus:outline-none"
                  />
                  {row.name.trim() && getNicknameProblem(row.name) && (
                    <p className="mt-1 text-[11px] text-amber-300">
                      ชื่อเล่นควรเป็นไทยหรืออังกฤษ ไม่เกิน {NICKNAME_MAX} ตัวอักษร
                    </p>
                  )}
                </td>
                <td className="p-1.5">
                  <select
                    value={row.dept}
                    onChange={(e) => handleUpdateRow(row.rowId, { dept: e.target.value })}
                    aria-label="ภาควิชา"
                    className="w-full min-h-[40px] px-2 rounded-lg bg-slate-900 border border-slate-800 focus:border-amber-400 text-slate-200 cursor-pointer"
                  >
                    <option value="">ภาควิชา</option>
                    {withCurrent(DEPARTMENTS, row.dept).map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="p-1.5">
                  <select
                    value={row.year}
                    onChange={(e) => handleUpdateRow(row.rowId, { year: e.target.value })}
                    aria-label="ปี"
                    className="w-full min-h-[40px] px-2 rounded-lg bg-slate-900 border border-slate-800 focus:border-amber-400 text-slate-200 cursor-pointer"
                  >
                    <option value="">ปี</option>
                    {withCurrent(MEMBER_YEARS, row.year).map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="p-1.5 text-center">
                  <button
                    type="button"
                    onClick={() => handleDeleteRow(row.rowId)}
                    className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg bg-red-950/60 hover:bg-red-900 text-red-300 cursor-pointer"
                    title="ลบแถว"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
