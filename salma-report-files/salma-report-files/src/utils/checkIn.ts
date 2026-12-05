import { haversineKm } from './geo';
import type { Category, Coordinates, Visit } from '../models/types';

/** FR6: a user may check in only when physically near the branch. */
export const MAX_CHECKIN_DISTANCE_M = 200;
export const WAIT_OPTIONS = [5, 10, 15, 20, 30, 45, 60] as const;
const MAX_QUEUE = 200;

export const distanceMeters = (a: Coordinates, b: Coordinates) => Math.round(haversineKm(a, b) * 1000);
export const isInRange = (meters: number) => meters <= MAX_CHECKIN_DISTANCE_M;

export type QueueReportInput = { queue: number; waitEst: number };
export type ReportValidation = { valid: boolean; errors: { queue?: string; waitEst?: string } };

/** Validates the "Report the queue" form before it is stored or shared. */
export function validateQueueReport(input: QueueReportInput): ReportValidation {
  const errors: ReportValidation['errors'] = {};
  if (!Number.isInteger(input.queue) || input.queue < 0 || input.queue > MAX_QUEUE) {
    errors.queue = `People ahead must be a whole number from 0 to ${MAX_QUEUE}.`;
  }
  if (!(WAIT_OPTIONS as readonly number[]).includes(input.waitEst)) {
    errors.waitEst = 'Please choose one of the estimated wait options.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export const elapsedSeconds = (startedAt: number, now: number) => Math.max(0, Math.floor((now - startedAt) / 1000));
/** Minutes shown in "You waited N min": rounded, never less than 1. */
export const waitMinutes = (seconds: number) => Math.max(1, Math.round(seconds / 60));

/** Local calendar date as YYYY-MM-DD (toISOString would use UTC and can show the wrong day in Cairo). */
export function toISODateLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 24-hour clock -> '10:15 AM'. */
export function formatClock(d: Date): string {
  const h = d.getHours();
  return `${h % 12 === 0 ? 12 : h % 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

/** The screens have no service picker, so a sensible default service is stored per category. */
export const defaultServiceFor = (c: Category) =>
  c === 'Bank' ? 'Counter service' : c === 'Clinic' ? 'General consultation' : 'Citizen services';

export type VisitDraft = {
   branchId: string; branch: string; category: Category; address: string;
   startedAt: number; servedAt: number; predictedWait: number; typicalWait: number;
};

/** Turns a finished check-in into a Visit for the history (actual wait = served - arrived). */
export function buildVisit(d: VisitDraft): Visit {
  const arrived = new Date(d.startedAt);
  return {
    id: `v${d.servedAt}`, branchId: d.branchId, branch: d.branch, category: d.category,
    service: defaultServiceFor(d.category), address: d.address,



         date: toISODateLocal(arrived), arrivedAt: formatClock(arrived), servedAt: formatClock(new Date(d.servedAt)),
         actualWait: waitMinutes(elapsedSeconds(d.startedAt, d.servedAt)),
         predictedWait: d.predictedWait, typicalWait: d.typicalWait,
    };
}
