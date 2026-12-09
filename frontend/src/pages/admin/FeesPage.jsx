import { useEffect, useState } from 'react';
import { Plus, Search, Pencil, Trash2 } from 'lucide-react';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import Modal from '../../components/Modal';
import LoadingSpinner from '../../components/LoadingSpinner';

const now = new Date();
const defaultDue = new Date(now.getFullYear(), now.getMonth(), 10).toISOString().slice(0, 10);

const emptyFeeForm = {
  studentId: '',
  month: now.getMonth() + 1,
  year: now.getFullYear(),
  amount: 4500,
  paidAmount: 0,
  dueDate: defaultDue,
  paymentMethod: 'upi',
  transactionId: '',
  remarks: '',
};

export default function FeesPage() {
  const toast = useToast();
  const [fees, setFees] = useState([]);
  const [students, setStudents] = useState([]);
  const [summary, setSummary] = useState({ totalBilled: 0, totalCollected: 0, totalPending: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingFee, setEditingFee] = useState(null);
  const [form, setForm] = useState(emptyFeeForm);
  const [saving, setSaving] = useState(false);

  const loadFees = async () => {
    setLoading(true);
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (statusFilter) params.status = statusFilter;

      const [feesRes, reportRes, studentsRes] = await Promise.all([
        api.get('/fees', { params }),
        api.get('/fees/report'),
        api.get('/students'),
      ]);
      setFees(feesRes.data.fees);
      setSummary(reportRes.data.summary);
      setStudents(studentsRes.data.students);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load fee records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(loadFees, 250);
    return () => clearTimeout(timer);
  }, [search, statusFilter]);

  const openCreateModal = () => {
    setEditingFee(null);
    setForm(emptyFeeForm);
    setModalOpen(true);
  };

  const openEditModal = (fee) => {
    setEditingFee(fee);
    setForm({
      studentId: fee.student?._id || '',
      month: fee.month,
      year: fee.year,
      amount: fee.amount,
      paidAmount: fee.paidAmount,
      dueDate: fee.dueDate ? fee.dueDate.slice(0, 10) : defaultDue,
      paymentMethod: fee.paymentMethod || 'upi',
      transactionId: fee.transactionId || '',
      remarks: fee.remarks || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        month: Number(form.month),
        year: Number(form.year),
        amount: Number(form.amount),
        paidAmount: Number(form.paidAmount),
      };

      if (editingFee) {
        await api.put(`/fees/${editingFee._id}`, payload);
        toast.success('Fee payment updated');
      } else {
        await api.post('/fees', payload);
        toast.success('Fee record created');
      }
      setModalOpen(false);
      loadFees();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save fee record');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this fee record?')) return;
    try {
      await api.delete(`/fees/${id}`);
      toast.success('Fee record deleted');
      loadFees();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete fee record');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Fee Management</h1>
          <p className="text-sm text-slate-500">Record hostel fees, track pending dues, and monitor collections</p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" />
          Record Fee
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
          <p className="text-xs font-medium text-slate-500 uppercase">Total Billed</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">&#8377;{summary.totalBilled}</p>
        </div>
        <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
          <p className="text-xs font-medium text-slate-500 uppercase">Total Collected</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600">&#8377;{summary.totalCollected}</p>
        </div>
        <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
          <p className="text-xs font-medium text-slate-500 uppercase">Pending Dues</p>
          <p className="mt-1 text-2xl font-bold text-rose-600">&#8377;{summary.totalPending}</p>
        </div>
      </div>

      <div className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student name, roll number, or email..."
            className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white"
        >
          <option value="">All Payment Statuses</option>
          <option value="paid">Paid</option>
          <option value="partial">Partial</option>
          <option value="pending">Pending</option>
        </select>
      </div>

      <div className="rounded-2xl bg-white shadow-sm border border-slate-200 overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Loading fee records..." />
        ) : fees.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">No fee records found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                  <th scope="col" className="px-5 py-3.5">Student</th>
                  <th scope="col" className="px-5 py-3.5">Period</th>
                  <th scope="col" className="px-5 py-3.5">Billed</th>
                  <th scope="col" className="px-5 py-3.5">Paid</th>
                  <th scope="col" className="px-5 py-3.5">Status</th>
                  <th scope="col" className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {fees.map((fee) => {
                  const statusStyle =
                    fee.status === 'paid'
                      ? 'bg-emerald-50 text-emerald-700'
                      : fee.status === 'partial'
                      ? 'bg-amber-50 text-amber-700'
                      : 'bg-rose-50 text-rose-700';
                  return (
                    <tr key={fee._id}>
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">{fee.student?.name}</div>
                        <div className="text-xs text-slate-500">{fee.student?.rollNumber}</div>
                      </td>
                      <td className="px-5 py-3.5">
                        {String(fee.month).padStart(2, '0')}/{fee.year}
                      </td>
                      <td className="px-5 py-3.5 font-medium">&#8377;{fee.amount}</td>
                      <td className="px-5 py-3.5 font-medium">&#8377;{fee.paidAmount}</td>
                      <td className="px-5 py-3.5">
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${statusStyle}`}>
                          {fee.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(fee)}
                            aria-label="Update payment"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(fee._id)}
                            aria-label="Delete fee record"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingFee ? 'Update Fee Payment' : 'Create Fee Record'}
      >
        <form onSubmit={handleSave} className="grid grid-cols-2 gap-4">
          {!editingFee && (
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Student *</label>
              <select
                required
                value={form.studentId}
                onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="">-- Choose student --</option>
                {students.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.rollNumber} - {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Month (1-12)</label>
            <input
              type="number"
              min="1"
              max="12"
              disabled={Boolean(editingFee)}
              value={form.month}
              onChange={(e) => setForm({ ...form, month: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Year</label>
            <input
              type="number"
              min="2020"
              max="2100"
              disabled={Boolean(editingFee)}
              value={form.year}
              onChange={(e) => setForm({ ...form, year: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Total Fee Amount</label>
            <input
              type="number"
              min="0"
              required
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Paid Amount</label>
            <input
              type="number"
              min="0"
              required
              value={form.paidAmount}
              onChange={(e) => setForm({ ...form, paidAmount: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Due Date</label>
            <input
              type="date"
              required
              value={form.dueDate}
              onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Method</label>
            <select
              value={form.paymentMethod}
              onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="upi">UPI</option>
              <option value="card">Card</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="cash">Cash</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Transaction Reference</label>
            <input
              type="text"
              value={form.transactionId}
              onChange={(e) => setForm({ ...form, transactionId: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="col-span-2 flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Record'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
