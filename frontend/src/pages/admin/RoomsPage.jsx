import { useEffect, useState } from 'react';
import { Plus, UserPlus, UserMinus, Trash2, Pencil } from 'lucide-react';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import Modal from '../../components/Modal';
import LoadingSpinner from '../../components/LoadingSpinner';

const emptyRoomForm = {
  roomNumber: '',
  block: 'Block A',
  floor: 1,
  type: 'double',
  capacity: 2,
  monthlyFee: 4500,
  amenities: 'Wi-Fi, Study Table',
  status: 'available',
};

export default function RoomsPage() {
  const toast = useToast();
  const [rooms, setRooms] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');

  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoomId, setEditingRoomId] = useState(null);
  const [roomForm, setRoomForm] = useState(emptyRoomForm);

  const [allocModalOpen, setAllocModalOpen] = useState(false);
  const [allocForm, setAllocForm] = useState({ studentId: '', roomId: '' });
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const params = statusFilter ? { status: statusFilter } : {};
      const [roomsRes, studentsRes] = await Promise.all([
        api.get('/rooms', { params }),
        api.get('/students', { params: { status: 'active' } }),
      ]);
      setRooms(roomsRes.data.rooms);
      setStudents(studentsRes.data.students);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load rooms');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter]);

  const openCreateRoom = () => {
    setEditingRoomId(null);
    setRoomForm(emptyRoomForm);
    setRoomModalOpen(true);
  };

  const openEditRoom = (room) => {
    setEditingRoomId(room._id);
    setRoomForm({
      roomNumber: room.roomNumber,
      block: room.block,
      floor: room.floor,
      type: room.type,
      capacity: room.capacity,
      monthlyFee: room.monthlyFee,
      amenities: (room.amenities || []).join(', '),
      status: room.status,
    });
    setRoomModalOpen(true);
  };

  const handleSaveRoom = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        ...roomForm,
        floor: Number(roomForm.floor),
        capacity: Number(roomForm.capacity),
        monthlyFee: Number(roomForm.monthlyFee),
        amenities: roomForm.amenities
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
      };

      if (editingRoomId) {
        await api.put(`/rooms/${editingRoomId}`, payload);
        toast.success('Room updated successfully');
      } else {
        await api.post('/rooms', payload);
        toast.success('Room created successfully');
      }
      setRoomModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save room');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRoom = async (room) => {
    if (!window.confirm(`Delete room ${room.roomNumber}?`)) return;
    try {
      await api.delete(`/rooms/${room._id}`);
      toast.success('Room deleted');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to delete room');
    }
  };

  const handleAllocate = async (e) => {
    e.preventDefault();
    if (!allocForm.studentId || !allocForm.roomId) {
      toast.error('Please select both a student and a room.');
      return;
    }
    setSubmitting(true);
    try {
      const { data } = await api.post('/rooms/allocate', allocForm);
      toast.success(data.message);
      setAllocModalOpen(false);
      setAllocForm({ studentId: '', roomId: '' });
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Allocation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeallocate = async (studentId) => {
    try {
      await api.post('/rooms/deallocate', { studentId });
      toast.success('Student removed from room');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to deallocate');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Room Management</h1>
          <p className="text-sm text-slate-500">Manage hostel rooms, capacities, and student allocations</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setAllocModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-brand-600 bg-white px-4 py-2.5 text-sm font-semibold text-brand-600 hover:bg-brand-50"
          >
            <UserPlus className="h-4 w-4" />
            Allocate Room
          </button>
          <button
            type="button"
            onClick={openCreateRoom}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" />
            Add Room
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter rooms by status"
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
        >
          <option value="">All Room Statuses</option>
          <option value="available">Available</option>
          <option value="full">Full</option>
          <option value="maintenance">Maintenance</option>
        </select>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading rooms..." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {rooms.map((room) => {
            const occupants = students.filter((s) => s.room?._id === room._id);
            const badgeStyle =
              room.status === 'available'
                ? 'bg-emerald-50 text-emerald-700'
                : room.status === 'full'
                ? 'bg-amber-50 text-amber-700'
                : 'bg-rose-50 text-rose-700';

            return (
              <div key={room._id} className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">{room.roomNumber}</h2>
                      <p className="text-xs text-slate-500">
                        {room.block} &bull; Floor {room.floor} &bull; <span className="capitalize">{room.type}</span>
                      </p>
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${badgeStyle}`}>
                      {room.status}
                    </span>
                  </div>

                  <div className="mt-4">
                    <div className="flex justify-between text-xs font-medium text-slate-600 mb-1">
                      <span>Occupancy</span>
                      <span>
                        {room.occupiedCount} / {room.capacity} beds
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${room.occupiedCount >= room.capacity ? 'bg-amber-500' : 'bg-brand-600'}`}
                        style={{ width: `${Math.min(100, (room.occupiedCount / room.capacity) * 100)}%` }}
                      />
                    </div>
                  </div>

                  <p className="mt-3 text-sm font-semibold text-slate-800">
                    &#8377;{room.monthlyFee} <span className="text-xs font-normal text-slate-500">/ month</span>
                  </p>

                  {occupants.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-slate-100 space-y-1.5">
                      <p className="text-xs font-semibold text-slate-500 uppercase">Occupants</p>
                      {occupants.map((occ) => (
                        <div key={occ._id} className="flex items-center justify-between text-xs bg-slate-50 rounded-lg px-2.5 py-1.5">
                          <span className="font-medium text-slate-700">
                            {occ.name} ({occ.rollNumber})
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeallocate(occ._id)}
                            title="Remove from room"
                            className="text-rose-600 hover:text-rose-700"
                          >
                            <UserMinus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => openEditRoom(room)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteRoom(room)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={roomModalOpen}
        onClose={() => setRoomModalOpen(false)}
        title={editingRoomId ? 'Edit Room' : 'Add Hostel Room'}
      >
        <form onSubmit={handleSaveRoom} className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Room Number *</label>
            <input
              type="text"
              required
              value={roomForm.roomNumber}
              onChange={(e) => setRoomForm({ ...roomForm, roomNumber: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Block *</label>
            <input
              type="text"
              required
              value={roomForm.block}
              onChange={(e) => setRoomForm({ ...roomForm, block: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Floor *</label>
            <input
              type="number"
              min="0"
              required
              value={roomForm.floor}
              onChange={(e) => setRoomForm({ ...roomForm, floor: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Type</label>
            <select
              value={roomForm.type}
              onChange={(e) => setRoomForm({ ...roomForm, type: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="single">Single</option>
              <option value="double">Double</option>
              <option value="triple">Triple</option>
              <option value="dorm">Dorm</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Capacity *</label>
            <input
              type="number"
              min="1"
              max="20"
              required
              value={roomForm.capacity}
              onChange={(e) => setRoomForm({ ...roomForm, capacity: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Monthly Fee *</label>
            <input
              type="number"
              min="0"
              required
              value={roomForm.monthlyFee}
              onChange={(e) => setRoomForm({ ...roomForm, monthlyFee: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Amenities (comma separated)</label>
            <input
              type="text"
              value={roomForm.amenities}
              onChange={(e) => setRoomForm({ ...roomForm, amenities: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="col-span-2 flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setRoomModalOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Save Room'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={allocModalOpen} onClose={() => setAllocModalOpen(false)} title="Allocate Room to Student">
        <form onSubmit={handleAllocate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Select Student</label>
            <select
              required
              value={allocForm.studentId}
              onChange={(e) => setAllocForm({ ...allocForm, studentId: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white"
            >
              <option value="">-- Choose a student --</option>
              {students.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.rollNumber} - {s.name} {s.room ? `(Current: ${s.room.roomNumber})` : '(Unassigned)'}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Select Available Room</label>
            <select
              required
              value={allocForm.roomId}
              onChange={(e) => setAllocForm({ ...allocForm, roomId: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white"
            >
              <option value="">-- Choose a room --</option>
              {rooms
                .filter((r) => r.status === 'available')
                .map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.roomNumber} ({r.block}) - {r.occupiedCount}/{r.capacity} beds used
                  </option>
                ))}
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setAllocModalOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {submitting ? 'Allocating...' : 'Confirm Allocation'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
