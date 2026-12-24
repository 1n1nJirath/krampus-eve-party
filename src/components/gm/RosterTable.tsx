import React, { useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { TEAM_ORDER } from '../../data/initialData';
import {
  buildRosterCsvTemplate,
  normalizeTeamMembers,
  parseRosterBulkText,
} from '../../logic/rosterLogic';
import { DEPARTMENTS, getNicknameProblem, MEMBER_YEARS, NICKNAME_MAX } from '../../logic/memberRules';
import { Team, TeamId, TeamMember } from '../../types/game';
import { Btn } from './kit';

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

export const RosterTable: React.FC = () => {
  const { state, updateAllTeamProfiles, forceSyncAllScreens, resetTeamRostersToDefault } = useGame();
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
      flashStatus('ไม่เจอรายชื่อในข้อมูลนี้');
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
    flashStatus(`ใส่ ${newRows.length} คนลงตารางแล้ว กดบันทึกเพื่อใช้จริง`);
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
      flashStatus('อ่านไฟล์นี้ไม่ได้');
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
    flashStatus('บันทึกแล้ว ขึ้นทุกจอแล้ว');
  };

  return (
    <section>
      <div className="gm-between">
        <h2 className="gm-eyebrow">
          รายชื่อสมาชิก{' '}
          {TEAM_ORDER.map((tid) => {
            const n = rows.filter((r) => r.teamId === tid && r.name.trim()).length;
            return `แก๊ง ${state.teams[tid].number} มี ${n} คน`;
          }).join(', ')}
        </h2>
        <div className="gm-row">
          <Btn onClick={() => handleAddRow('team1')}>เพิ่มคน</Btn>
          <Btn on={pasteOpen} onClick={() => setPasteOpen((v) => !v)}>
            วางจาก Sheets
          </Btn>
          <label className="gm-btn">
            นำเข้าไฟล์ CSV
            <input type="file" accept=".csv,.tsv,.txt" className="sr-only" onChange={handleCsvUpload} />
          </label>
          <Btn kind="plain" onClick={handleDownloadTemplate}>
            ไฟล์ตัวอย่าง
          </Btn>
          <Btn
            kind="plain"
            confirm="รายชื่อที่แก้ไว้จะหาย กดอีกครั้ง"
            onClick={() => {
              resetTeamRostersToDefault();
              setDirty(false);
            }}
          >
            กลับเป็นรายชื่อแรก
          </Btn>
          <Btn kind={dirty ? 'primary' : undefined} disabled={!dirty} onClick={handleSaveAndSync}>
            {dirty ? 'บันทึกรายชื่อ' : 'บันทึกแล้ว'}
          </Btn>
        </div>
      </div>
      {statusMsg && (
        <p className="gm-good" role="status">
          {statusMsg}
        </p>
      )}
      {pasteOpen && (
        <div className="gm-editor gm-stack">
          <p className="gm-muted">วางตามคอลัมน์ แก๊ง ชื่อ ภาควิชา ปี</p>
          <textarea
            className="gm-input"
            rows={5}
            aria-label="รายชื่อที่จะวาง"
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={'1\tสมชาย\tChem\t2\n2\tสมหญิง\tBiozoo\t1'}
          />
          <label className="gm-check">
            <input
              type="checkbox"
              checked={replaceOnImport}
              onChange={(e) => setReplaceOnImport(e.target.checked)}
            />
            <span>แทนรายชื่อเดิมทั้งหมด</span>
          </label>
          <div className="gm-row">
            <Btn
              disabled={!pasteText.trim()}
              onClick={() => applyImportedRows(parseRosterBulkText(pasteText, 'team1'))}
            >
              ใส่ลงตาราง
            </Btn>
          </div>
        </div>
      )}
      <table ref={tableRef} className="gm-table">
        <thead>
          <tr>
            <th>แก๊ง</th>
            <th>ชื่อเล่น</th>
            <th>ภาควิชา</th>
            <th>ปี</th>
            <th>
              <span className="sr-only">ลบ</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIdx) => (
            <tr key={row.rowId}>
              <td>
                <select
                  className="gm-input"
                  aria-label="แก๊ง"
                  value={row.teamId}
                  onChange={(e) => handleUpdateRow(row.rowId, { teamId: e.target.value as TeamId })}
                >
                  {TEAM_ORDER.map((tid) => (
                    <option key={tid} value={tid}>
                      แก๊ง {state.teams[tid].number}
                    </option>
                  ))}
                </select>
              </td>
              <td>
                <input
                  className="gm-input"
                  data-row={rowIdx}
                  data-col={0}
                  aria-label="ชื่อเล่น"
                  value={row.name}
                  onChange={(e) => handleUpdateRow(row.rowId, { name: e.target.value })}
                  onKeyDown={(e) => handleCellKeyDown(e, rowIdx, 0)}
                />
                {row.name.trim() && getNicknameProblem(row.name) && (
                  <p className="gm-warn gm-small">ไทยหรืออังกฤษ ไม่เกิน {NICKNAME_MAX} ตัวอักษร</p>
                )}
              </td>
              <td>
                <select
                  className="gm-input"
                  aria-label="ภาควิชา"
                  value={row.dept}
                  onChange={(e) => handleUpdateRow(row.rowId, { dept: e.target.value })}
                >
                  <option value="">เลือก</option>
                  {withCurrent(DEPARTMENTS, row.dept).map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </td>
              <td>
                <select
                  className="gm-input"
                  aria-label="ปี"
                  value={row.year}
                  onChange={(e) => handleUpdateRow(row.rowId, { year: e.target.value })}
                >
                  <option value="">เลือก</option>
                  {withCurrent(MEMBER_YEARS, row.year).map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </td>
              <td>
                <Btn
                  icon
                  kind="plain"
                  aria-label={`ลบ ${row.name || 'แถวนี้'}`}
                  onClick={() => handleDeleteRow(row.rowId)}
                >
                  <Trash2 size={17} />
                </Btn>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
};
