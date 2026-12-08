import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import LandingPage from '../pages/LandingPage';
import AuthPage from '../pages/AuthPage';
import OnboardingPage from '../pages/OnboardingPage';
import { NotFoundPage } from '../pages/StaticPages';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: null,
    assignedShop: null,
    loading: false,
    publicConfig: {
      appName: 'SmartStock',
      supportEmail: 'support@smartstock.app',
      supportPhone: '+919876543210',
    },
    toasts: [],
    notify: vi.fn(),
    dismissToast: vi.fn(),
    login: vi.fn(),
    signup: vi.fn(),
    verifyMfaLogin: vi.fn(),
    logout: vi.fn(),
    refreshMe: vi.fn(),
  }),
}));

describe('SmartStock Frontend UI & Flow Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders starting role selection page with clickable contact links and current copyright year', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <LandingPage />
      </MemoryRouter>
    );

    expect(screen.getByText(/Who is signing in today/i)).toBeInTheDocument();
    expect(screen.getByText(/Admin \(App Owner\)/i)).toBeInTheDocument();
    expect(screen.getByText(/User \(Business \/ Shop Owner\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Manager \(Subshop Handler\)/i)).toBeInTheDocument();

    const phoneLink = screen.getByRole('link', { name: /\+919876543210/i });
    expect(phoneLink).toHaveAttribute('href', 'tel:+919876543210');

    const emailLink = screen.getByRole('link', { name: /support@smartstock\.app/i });
    expect(emailLink).toHaveAttribute('href', 'mailto:support@smartstock.app');

    const year = String(new Date().getFullYear());
    expect(screen.getByText(new RegExp(`© ${year}`))).toBeInTheDocument();
  });

  it('shows only Login for Admin and Manager, and Sign In / Sign Up toggle for User', () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={['/auth/admin']}>
        <Routes>
          <Route path="/auth/:role" element={<AuthPage />} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText('Admin Login')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sign Up' })).not.toBeInTheDocument();
    unmount();

    const { unmount: unmountMgr } = render(
      <MemoryRouter initialEntries={['/auth/manager']}>
        <Routes>
          <Route path="/auth/:role" element={<AuthPage />} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText('Manager / Subshop Login')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sign Up' })).not.toBeInTheDocument();
    unmountMgr();

    render(
      <MemoryRouter initialEntries={['/auth/user']}>
        <Routes>
          <Route path="/auth/:role" element={<AuthPage />} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByRole('button', { name: 'Sign Up' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign In' })).toBeInTheDocument();
  });

  it('supports multi-shop onboarding with 3 different shops, field checkboxes, and manager credentials per shop', () => {
    render(
      <MemoryRouter initialEntries={['/onboarding']}>
        <OnboardingPage />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: '3 Shops' }));
    fireEvent.click(screen.getByRole('button', { name: /Next: Shop Type/i }));

    fireEvent.click(screen.getByText(/2\. Different Types/i));
    fireEvent.click(screen.getByRole('button', { name: /Next: Fields & Managers/i }));

    expect(screen.getByText('Shop #1 Configuration')).toBeInTheDocument();
    expect(screen.getByText('Shop #2 Configuration')).toBeInTheDocument();
    expect(screen.getByText('Shop #3 Configuration')).toBeInTheDocument();
    expect(screen.getAllByText(/Create Manager Login ID & Password/i)).toHaveLength(3);
  });

  it('renders custom 404 page', () => {
    render(
      <MemoryRouter initialEntries={['/does-not-exist']}>
        <NotFoundPage />
      </MemoryRouter>
    );
    expect(screen.getByText(/404 — Page Not Found/i)).toBeInTheDocument();
  });
});
