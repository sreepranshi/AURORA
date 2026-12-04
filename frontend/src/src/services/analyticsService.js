import { requireSupabase } from './supabaseClient';

export const ANALYTICS_TIMEFRAMES = [
  { value: '30d', label: 'Last 30 Days', subtitleRange: 'Nov 2026' },
  { value: '90d', label: 'Last 90 Days', subtitleRange: 'Sep – Nov 2026' },
  { value: '6m', label: 'Last 6 Months', subtitleRange: 'Jun – Nov 2026' },
  { value: 'ytd', label: 'Year to Date', subtitleRange: 'Jan – Nov 2026' },
];

export const ANALYTICS_VECTORS = [
  'All Threat Vectors',
  'Credential Access',
  'Ransomware',
  'Supply Chain',
  'Zero-Day',
];

export async function getAnalyticsSnapshot(timeframe = '30d', vector = 'All Threat Vectors') {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc('get_analytics_snapshot', {
    p_timeframe: timeframe,
    p_vector: vector,
  });

  if (error || !data) {
    throw new Error(error?.message || 'Unable to load intelligence analytics from database.');
  }

  return data;
}
