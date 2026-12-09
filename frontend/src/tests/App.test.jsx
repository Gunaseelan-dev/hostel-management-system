import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider } from '../context/AuthContext';
import { AppRoutes } from '../App';
import api from '../api/client';

vi.mock('../api/client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
  },
}));

const renderAtRoute = (route = '/login') =>
  render(
    <MemoryRouter initialEntries={[route]}>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );

describe('HostelHub Frontend Components', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  test('LoginPage validates empty form submission', async () => {
    const user = userEvent.setup();
    renderAtRoute('/login');

    expect(screen.getByRole('heading', { name: /HostelHub Sign In/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Sign In/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Please enter both email and password/i);
  });

  test('RegisterPage validates mismatched passwords', async () => {
    const user = userEvent.setup();
    renderAtRoute('/register');

    await user.type(screen.getByLabelText(/Full Name/i), 'Test User');
    await user.type(screen.getByLabelText(/Email Address/i), 'test@hostel.local');
    await user.type(screen.getByLabelText(/^Password$/i), 'password123');
    await user.type(screen.getByLabelText(/Confirm Password/i), 'different123');
    await user.click(screen.getByRole('button', { name: /Create Account/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/Passwords do not match/i);
  });

  test('AdminDashboard renders live API stats when authenticated as admin', async () => {
    localStorage.setItem('hostel_token', 'fake-jwt');
    localStorage.setItem(
      'hostel_user',
      JSON.stringify({ id: '1', name: 'Admin', email: 'admin@hostel.local', role: 'admin' })
    );

    api.get.mockImplementation((url) => {
      if (url === '/auth/me') {
        return Promise.resolve({
          data: { user: { id: '1', name: 'Admin', email: 'admin@hostel.local', role: 'admin' } },
        });
      }
      if (url === '/dashboard/stats') {
        return Promise.resolve({
          data: {
            students: { total: 42, active: 40, allocated: 38, unallocated: 4 },
            rooms: { total: 20, available: 5, full: 15, occupiedRooms: 18, totalCapacity: 50, totalOccupied: 38, occupancyRate: 76 },
            fees: { totalBilled: 100000, totalCollected: 85000, totalPending: 15000, monthlyTrend: [] },
            attendance: { todayPresent: 36, todayTotal: 40, overallRate: 90, recentTrend: [] },
          },
        });
      }
      return Promise.resolve({ data: {} });
    });

    renderAtRoute('/admin');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Admin Dashboard/i })).toBeInTheDocument();
    });
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('36/40')).toBeInTheDocument();
  });

  test('StudentPortal renders student profile, room, attendance, and fees', async () => {
    localStorage.setItem('hostel_token', 'student-jwt');
    localStorage.setItem(
      'hostel_user',
      JSON.stringify({ id: '2', name: 'Aarav Patel', email: 'aarav@hostel.local', role: 'student' })
    );

    api.get.mockImplementation((url) => {
      if (url === '/auth/me') {
        return Promise.resolve({
          data: { user: { id: '2', name: 'Aarav Patel', email: 'aarav@hostel.local', role: 'student' } },
        });
      }
      if (url === '/portal/me') {
        return Promise.resolve({
          data: {
            student: {
              rollNumber: 'HMS01',
              name: 'Aarav Patel',
              email: 'aarav@hostel.local',
              phone: '9999999999',
              department: 'CSE',
              year: 2,
              room: { roomNumber: 'A-101', block: 'Block A', floor: 1, type: 'double', monthlyFee: 4500, amenities: ['Wi-Fi'] },
            },
          },
        });
      }
      if (url === '/portal/attendance') {
        return Promise.resolve({
          data: {
            summary: { total: 10, present: 9, absent: 1, leave: 0, attendancePercentage: 90 },
            records: [],
          },
        });
      }
      if (url === '/portal/fees') {
        return Promise.resolve({
          data: {
            summary: { totalBilled: 4500, totalPaid: 4500, totalPending: 0 },
            fees: [],
          },
        });
      }
      return Promise.resolve({ data: {} });
    });

    renderAtRoute('/portal');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Welcome, Aarav Patel/i })).toBeInTheDocument();
    });
    expect(screen.getByText('A-101')).toBeInTheDocument();
    expect(screen.getByText('90%')).toBeInTheDocument();
  });
});
