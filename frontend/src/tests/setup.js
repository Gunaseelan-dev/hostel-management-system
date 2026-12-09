import '@testing-library/jest-dom';

// ResizeObserver mock for Recharts responsive containers in JSDOM
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

global.ResizeObserver = ResizeObserverMock;
