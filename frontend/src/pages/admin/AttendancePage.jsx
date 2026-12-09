import { useEffect, useState } from 'react';
import { CalendarCheck, FileBarChart2, Save } from 'lucide-react';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import LoadingSpinner from '../../components/LoadingSpinner';

const getToday = () => new Date().toISOString().slice(0, 10);

export default function AttendancePage() {
  const toast = useToast();
  const [tab, setTab] = useState('mark');
  const [date, setDate] = useState(getToday);
  const [students, setStudents] = useState([]);
  const [statusMap, setStatusMap] = useState({});
  const [remarksMap, setRemarksMap] = useState({});
  const [report, setReport] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadDailyData = async () => {
    setLoading(true);
    try {
      const [studentsRes, attendanceRes] = await Promise.all([
        api.get('/students', { params: { status: 'active' } }),
        api.get('/attendance', { params: { date } }),
      ]);

      const activeStudents = studentsRes.data.students;
      setStudents(activeStudents);

      const nextStatus = {};
      const nextRemarks = {};
      activeStudents.forEach((s) => {
        nextStatus[s._id] = 'present';
        nextRemarks[s._id] = '';
      });

      attendanceRes.data.records.forEach((rec) => {
        if (rec.student?._id) {
          nextStatus[rec.student._id] = rec.status;
          nextRemarks[rec.student._id] = rec.remarks || '';
        }
      });

      setStatusMap(nextStatus);
      setRemarksMap(nextRemarks);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load attendance');
    } finally {
      setLoading(false);
    }
  };

  const loadReport = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/attendance/report');
      setReport(data.report);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load attendance report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'mark') {
      loadDailyData();
    } else {
      loadReport();
    }
  }, [tab, date]);

  const handleSaveAttendance = async () => {
    if (students.length === 0) return;
    setSaving(true);
    try {
      const records = students.map((s) => ({
        studentId: s._id,
        status: statusMap[s._id] || 'present',
        remarks: remarksMap[s._id] || '',
      }));
      const { data } = await api.post('/attendance/mark', { date, records });
      toast.success(data.message);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save attendance');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Attendance Management</h1>
          <p className="text-sm text-slate-500">Mark daily roll call and review student attendance percentages</p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-200/70 p-1">
          <button
            type="button"
            onClick={() => setTab('mark')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium ${
              tab === 'mark' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <CalendarCheck className="h-4 w-4" />
            Daily Roll Call
          </button>
          <button
            type="button"
            onClick={() => setTab('report')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium ${
              tab === 'report' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <FileBarChart2 className="h-4 w-4" />
            Reports
          </button>
        </div>
      </div>

      {tab === 'mark' ? (
        <>
          <div className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3">
              <label htmlFor="att-date" className="text-sm font-medium text-slate-700">
                Date:
              </label>
              <input
                id="att-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
            <button
              type="button"
              disabled={saving || students.length === 0}
              onClick={handleSaveAttendance}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Attendance'}
            </button>
          </div>

          <div className="rounded-2xl bg-white shadow-sm border border-slate-200 overflow-hidden">
            {loading ? (
              <LoadingSpinner label="Loading attendance sheet..." />
            ) : students.length === 0 ? (
              <div className="p-12 text-center text-sm text-slate-500">No active students found.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                      <th scope="col" className="px-5 py-3.5">Roll No</th>
                      <th scope="col" className="px-5 py-3.5">Student</th>
                      <th scope="col" className="px-5 py-3.5">Room</th>
                      <th scope="col" className="px-5 py-3.5">Status</th>
                      <th scope="col" className="px-5 py-3.5">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {students.map((student) => (
                      <tr key={student._id}>
                        <td className="px-5 py-3.5 font-semibold">{student.rollNumber}</td>
                        <td className="px-5 py-3.5">{student.name}</td>
                        <td className="px-5 py-3.5 text-slate-500">
                          {student.room ? student.room.roomNumber : 'Unassigned'}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="inline-flex rounded-lg border border-slate-200 overflow-hidden">
                            {['present', 'absent', 'leave'].map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => setStatusMap((prev) => ({ ...prev, [student._id]: st }))}
                                className={`px-3 py-1 text-xs font-semibold capitalize transition ${
                                  statusMap[student._id] === st
                                    ? st === 'present'
                                      ? 'bg-emerald-600 text-white'
                                      : st === 'absent'
                                      ? 'bg-rose-600 text-white'
                                      : 'bg-amber-500 text-white'
                                    : 'bg-white text-slate-600 hover:bg-slate-50'
                                }`}
                              >
                                {st}
                              </button>
                            ))}
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <input
                            type="text"
                            value={remarksMap[student._id] || ''}
                            onChange={(e) =>
                              setRemarksMap((prev) => ({ ...prev, [student._id]: e.target.value }))
                            }
                            placeholder="Optional note"
                            className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="rounded-2xl bg-white shadow-sm border border-slate-200 overflow-hidden">
          {loading ? (
            <LoadingSpinner label="Generating attendance report..." />
          ) : report.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">No attendance history available yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                    <th scope="col" className="px-5 py-3.5">Roll No</th>
                    <th scope="col" className="px-5 py-3.5">Student</th>
                    <th scope="col" className="px-5 py-3.5">Total Days</th>
                    <th scope="col" className="px-5 py-3.5">Present</th>
                    <th scope="col" className="px-5 py-3.5">Absent</th>
                    <th scope="col" className="px-5 py-3.5">Leave</th>
                    <th scope="col" className="px-5 py-3.5">Attendance %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {report.map((row) => (
                    <tr key={row.studentId}>
                      <td className="px-5 py-3.5 font-semibold">{row.rollNumber}</td>
                      <td className="px-5 py-3.5">{row.name}</td>
                      <td className="px-5 py-3.5">{row.totalDays}</td>
                      <td className="px-5 py-3.5 text-emerald-700 font-medium">{row.presentCount}</td>
                      <td className="px-5 py-3.5 text-rose-600 font-medium">{row.absentCount}</td>
                      <td className="px-5 py-3.5 text-amber-600 font-medium">{row.leaveCount}</td>
                      <td className="px-5 py-3.5 font-bold">{row.attendancePercentage}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
