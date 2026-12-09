import { useEffect, useState } from 'react';
import {
  Users,
  BedDouble,
  DoorOpen,
  Wallet,
  CalendarCheck,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import StatCard from '../../components/StatCard';
import LoadingSpinner from '../../components/LoadingSpinner';

const formatCurrency = (val) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(
    Number(val || 0)
  );

export default function AdminDashboard() {
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchStats = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/dashboard/stats');
      setStats(data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load dashboard statistics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  if (loading) {
    return <LoadingSpinner label="Loading hostel metrics..." />;
  }

  if (!stats) {
    return (
      <div className="rounded-2xl bg-white p-8 text-center border border-slate-200">
        <p className="text-slate-600 mb-4">Unable to load dashboard data.</p>
        <button
          type="button"
          onClick={fetchStats}
          className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin Dashboard</h1>
          <p className="text-sm text-slate-500">
            Live overview of students, room occupancy, attendance, and hostel fee collections
          </p>
        </div>
        <button
          type="button"
          onClick={fetchStats}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <StatCard
          title="Total Students"
          value={stats.students.total}
          subtitle={`${stats.students.allocated} allocated • ${stats.students.unallocated} unassigned`}
          icon={Users}
          accent="indigo"
        />
        <StatCard
          title="Available Rooms"
          value={stats.rooms.available}
          subtitle={`Out of ${stats.rooms.total} total rooms`}
          icon={DoorOpen}
          accent="emerald"
        />
        <StatCard
          title="Occupied Rooms"
          value={stats.rooms.occupiedRooms}
          subtitle={`${stats.rooms.totalOccupied}/${stats.rooms.totalCapacity} beds (${stats.rooms.occupancyRate}%)`}
          icon={BedDouble}
          accent="sky"
        />
        <StatCard
          title="Fee Collected"
          value={formatCurrency(stats.fees.totalCollected)}
          subtitle={`Pending: ${formatCurrency(stats.fees.totalPending)}`}
          icon={Wallet}
          accent="amber"
        />
        <StatCard
          title="Today's Attendance"
          value={`${stats.attendance.todayPresent}/${stats.attendance.todayTotal}`}
          subtitle={`Overall rate: ${stats.attendance.overallRate}%`}
          icon={CalendarCheck}
          accent="rose"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
          <h2 className="text-base font-semibold text-slate-900 mb-1">Fee Collection Trend</h2>
          <p className="text-xs text-slate-500 mb-4">Monthly billed vs collected amounts</p>
          {stats.fees.monthlyTrend.length === 0 ? (
            <p className="text-sm text-slate-400 py-16 text-center">No fee records recorded yet.</p>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.fees.monthlyTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(val) => formatCurrency(val)} />
                  <Legend />
                  <Bar dataKey="billed" name="Billed" fill="#94a3b8" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="collected" name="Collected" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
          <h2 className="text-base font-semibold text-slate-900 mb-1">Recent Attendance Trend</h2>
          <p className="text-xs text-slate-500 mb-4">Daily present, absent, and leave breakdown</p>
          {stats.attendance.recentTrend.length === 0 ? (
            <p className="text-sm text-slate-400 py-16 text-center">No attendance records marked yet.</p>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.attendance.recentTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="present" name="Present" fill="#10b981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="absent" name="Absent" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="leave" name="Leave" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
