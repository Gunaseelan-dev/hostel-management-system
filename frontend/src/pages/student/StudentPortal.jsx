import { useEffect, useState } from 'react';
import { BedDouble, CalendarCheck, User, Wallet, Upload, FileText } from 'lucide-react';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatCard from '../../components/StatCard';

export default function StudentPortal() {
  const toast = useToast();
  const [profile, setProfile] = useState(null);
  const [attendance, setAttendance] = useState({ summary: { total: 0, present: 0, absent: 0, leave: 0, attendancePercentage: 0 }, records: [] });
  const [fees, setFees] = useState({ summary: { totalBilled: 0, totalPaid: 0, totalPending: 0 }, fees: [] });
  const [loading, setLoading] = useState(true);
  const [missingProfile, setMissingProfile] = useState(false);
  const [uploading, setUploading] = useState(false);

  const loadPortal = async () => {
    setLoading(true);
    setMissingProfile(false);
    try {
      const [meRes, attRes, feeRes] = await Promise.all([
        api.get('/portal/me'),
        api.get('/portal/attendance'),
        api.get('/portal/fees'),
      ]);
      setProfile(meRes.data.student);
      setAttendance(attRes.data);
      setFees(feeRes.data);
    } catch (err) {
      if (err.response?.status === 404) {
        setMissingProfile(true);
      } else {
        toast.error(err.response?.data?.message || 'Failed to load student portal');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPortal();
  }, []);

  const handleDocumentUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { data } = await api.post('/portal/document-upload-url', {
        fileName: file.name,
        contentType: file.type || 'application/octet-stream',
      });
      await fetch(data.url, {
        method: 'PUT',
        headers: { 'Content-Type': file.type || 'application/octet-stream' },
        body: file,
      });
      toast.success('Document uploaded securely to AWS S3');
      loadPortal();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Document upload failed (check S3 config)');
    } finally {
      setUploading(false);
    }
  };

  const handleViewDocument = async () => {
    try {
      const { data } = await api.get('/portal/document-download-url');
      window.open(data.url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to generate download link');
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading your hostel portal..." />;
  }

  if (missingProfile) {
    return (
      <div className="rounded-2xl bg-white p-8 shadow-sm border border-slate-200 text-center max-w-lg mx-auto my-8">
        <User className="h-10 w-10 text-slate-400 mx-auto mb-3" />
        <h1 className="text-xl font-bold text-slate-900">Student Profile Not Linked Yet</h1>
        <p className="mt-2 text-sm text-slate-600">
          Your login account is active, but an administrator has not added your hostel student record with your email yet.
          Please contact the Hostel Admin to register your roll number and allocate a room.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Welcome, {profile?.name}</h1>
        <p className="text-sm text-slate-500">
          Roll No: <span className="font-semibold text-slate-700">{profile?.rollNumber}</span> &bull; {profile?.department} (Year {profile?.year})
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Allocated Room"
          value={profile?.room ? profile.room.roomNumber : 'Unassigned'}
          subtitle={
            profile?.room
              ? `${profile.room.block} • Floor ${profile.room.floor} (${profile.room.type})`
              : 'Pending room allocation'
          }
          icon={BedDouble}
          accent="indigo"
        />
        <StatCard
          title="Attendance Rate"
          value={`${attendance.summary.attendancePercentage}%`}
          subtitle={`${attendance.summary.present} present of ${attendance.summary.total} days`}
          icon={CalendarCheck}
          accent="emerald"
        />
        <StatCard
          title="Pending Fee Dues"
          value={`₹${fees.summary.totalPending}`}
          subtitle={`Paid: ₹${fees.summary.totalPaid} / ₹${fees.summary.totalBilled}`}
          icon={Wallet}
          accent={fees.summary.totalPending > 0 ? 'rose' : 'sky'}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Personal &amp; Room Details</h2>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div><dt className="text-slate-500">Email</dt><dd className="font-medium">{profile?.email}</dd></div>
            <div><dt className="text-slate-500">Phone</dt><dd className="font-medium">{profile?.phone}</dd></div>
            <div><dt className="text-slate-500">Guardian</dt><dd className="font-medium">{profile?.guardianName || '-'}</dd></div>
            <div><dt className="text-slate-500">Guardian Phone</dt><dd className="font-medium">{profile?.guardianPhone || '-'}</dd></div>
            <div className="col-span-2"><dt className="text-slate-500">Address</dt><dd className="font-medium">{profile?.address || '-'}</dd></div>
            {profile?.room && (
              <div className="col-span-2 rounded-xl bg-slate-50 p-3.5 border border-slate-200">
                <p className="text-xs font-semibold uppercase text-slate-500 mb-1">Room Amenities &amp; Rent</p>
                <p className="text-sm font-medium text-slate-800">
                  &#8377;{profile.room.monthlyFee}/month &bull; {(profile.room.amenities || []).join(', ') || 'Standard furnishings'}
                </p>
              </div>
            )}
          </dl>

          <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
              <Upload className="h-4 w-4" />
              {uploading ? 'Uploading...' : 'Upload ID Proof (S3)'}
              <input type="file" className="hidden" onChange={handleDocumentUpload} disabled={uploading} />
            </label>
            {profile?.documentKey && (
              <button
                type="button"
                onClick={handleViewDocument}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:text-brand-700"
              >
                <FileText className="h-4 w-4" />
                View {profile.documentName || 'Uploaded Document'}
              </button>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Fee Payment History</h2>
          {fees.fees.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No fee records billed yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2">Period</th>
                    <th className="py-2">Amount</th>
                    <th className="py-2">Paid</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {fees.fees.map((fee) => (
                    <tr key={fee._id}>
                      <td className="py-2.5">{String(fee.month).padStart(2, '0')}/{fee.year}</td>
                      <td className="py-2.5">&#8377;{fee.amount}</td>
                      <td className="py-2.5">&#8377;{fee.paidAmount}</td>
                      <td className="py-2.5 capitalize font-semibold">{fee.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Recent Attendance</h2>
        {attendance.records.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">No attendance records marked yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2">Date</th>
                  <th className="py-2">Status</th>
                  <th className="py-2">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attendance.records.slice(0, 15).map((rec) => (
                  <tr key={rec._id}>
                    <td className="py-2.5 font-medium">{rec.date}</td>
                    <td className="py-2.5 capitalize font-semibold">{rec.status}</td>
                    <td className="py-2.5 text-slate-500">{rec.remarks || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
