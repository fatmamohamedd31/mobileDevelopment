// Central configuration. The key is read from an Expo public env var (.env file). 
export const ENV = { 
  GOOGLE_MAPS_API_KEY: process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? '', 
  REQUEST_TIMEOUT_MS: 8000, 
  MAX_RETRIES: 2, 
  CACHE_TTL_MS: 5 * 60 * 1000, 
  // Fallback when GPS is unavailable: Zamalek, Cairo 
  DEFAULT_LOCATION: { latitude: 30.0626, longitude: 31.2197 }, 
}; 