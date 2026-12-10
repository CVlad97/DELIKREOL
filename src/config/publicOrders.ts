const configuredPause = import.meta.env.VITE_PUBLIC_ORDERS_PAUSED;

export const publicOrdersPaused = configuredPause === 'true' ||
  (import.meta.env.MODE === 'production' && configuredPause !== 'false');
