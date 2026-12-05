export type ErrorCode = 
  | 'VALIDATION' | 'NETWORK' | 'TIMEOUT' | 'API_KEY_MISSING' | 'QUOTA' 
  | 'BAD_RESPONSE' | 'PERMISSION_DENIED' | 'LOCATION_UNAVAILABLE' 
  | 'DATABASE' | 'NOTIFICATION' | 'UNKNOWN'; 
  
const FRIENDLY: Record<ErrorCode, string> = { 
  VALIDATION: 'Please check the highlighted fields.', 
  NETWORK: 'No internet connection. Showing saved data instead.', 
  TIMEOUT: 'The server took too long to respond. Please try again.', 
  API_KEY_MISSING: 'Google services are not configured on this build.', 
  QUOTA: 'Too many requests right now. Please try again shortly.', 
  BAD_RESPONSE: 'We received unexpected data from the server.', 
  PERMISSION_DENIED: 'Permission was denied. You can enable it in Settings.', 
  LOCATION_UNAVAILABLE: 'We could not determine your location.', 
  DATABASE: 'Could not read or save data on this device.', 
  NOTIFICATION: 'Could not schedule the notification.', 
  UNKNOWN: 'Something went wrong. Please try again.', 
}; 
  
export class AppError extends Error { 
  constructor(public code: ErrorCode, public cause?: unknown, message?: string) { 
    super(message ?? FRIENDLY[code]); 
    this.name = 'AppError'; 
  } 
  get userMessage(): string { return FRIENDLY[this.code]; } 
} 
  
/** Normalises anything thrown into an AppError so ViewModels handle one type. */ 
export function toAppError(e: unknown, fallback: ErrorCode = 'UNKNOWN'): AppError { 
  if (e instanceof AppError) return e; 
  if (e instanceof Error && e.name === 'AbortError') return new AppError('TIMEOUT', e); 
  if (e instanceof TypeError && /network|fetch/i.test(e.message)) return new AppError('NETWORK', e); 
  return new AppError(fallback, e); 
} 