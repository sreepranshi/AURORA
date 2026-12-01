export const ANALYTICS_TIMEFRAMES = [
  { value: '30d', label: 'Last 30 Days', subtitleRange: 'Jun – Nov 2026' },
  { value: '90d', label: 'Last 90 Days', subtitleRange: 'Jun – Nov 2026' },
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

const BASE_MONTHLY_TRENDS = [
  { month: 'Jun', total: 88, resolved: 78 },
  { month: 'Jul', total: 104, resolved: 92 },
  { month: 'Aug', total: 118, resolved: 106 },
  { month: 'Sep', total: 94, resolved: 84 },
  { month: 'Oct', total: 130, resolved: 118 },
  { month: 'Nov', total: 142, resolved: 128 },
];

const VECTOR_PROFILES = {
  'All Threat Vectors': {
    totalProfiles: 248,
    mttc: '1.8h',
    mttcDelta: '-22% vs prior period',
    monthlyVolume: 142,
    monthlyDelta: '+8% seasonal rise',
    criticalRatio: '14.5%',
    criticalDetail: '36 of 248 profiles',
    resolutionRate: '92.4%',
    resolutionDetail: 'Target ≥ 90% met',
    scale: 1,
    severity: [
      { label: 'Critical', count: 36, color: '#FFB3B0', labelClass: 'text-error' },
      { label: 'High', count: 88, color: '#FFB778', labelClass: 'text-warning' },
      { label: 'Medium', count: 70, color: '#98CBFF', labelClass: 'text-info' },
      { label: 'Low', count: 54, color: '#6DDBA4', labelClass: 'text-success' },
    ],
    categories: [
      { label: 'Credential Access', count: 84, barClass: 'bg-primary' },
      { label: 'Ransomware', count: 64, barClass: 'bg-secondary' },
      { label: 'Supply Chain', count: 55, barClass: 'bg-warning' },
      { label: 'Zero-Day', count: 45, barClass: 'bg-error' },
    ],
    statuses: [
      { label: 'Active Monitoring', count: 78, labelClass: 'text-primary' },
      { label: 'Under Investigation', count: 34, labelClass: 'text-warning' },
      { label: 'Mitigated / Resolved', count: 124, labelClass: 'text-success' },
      { label: 'Archived', count: 12, labelClass: 'text-on-surface-variant' },
    ],
  },
  'Credential Access': {
    totalProfiles: 84,
    mttc: '1.4h',
    mttcDelta: '-28% vs prior period',
    monthlyVolume: 52,
    monthlyDelta: '+11% vs prior month',
    criticalRatio: '16.7%',
    criticalDetail: '14 of 84 profiles',
    resolutionRate: '94.1%',
    resolutionDetail: 'Target ≥ 90% met',
    scale: 0.37,
    severity: [
      { label: 'Critical', count: 14, color: '#FFB3B0', labelClass: 'text-error' },
      { label: 'High', count: 31, color: '#FFB778', labelClass: 'text-warning' },
      { label: 'Medium', count: 24, color: '#98CBFF', labelClass: 'text-info' },
      { label: 'Low', count: 15, color: '#6DDBA4', labelClass: 'text-success' },
    ],
    categories: [
      { label: 'Credential Access', count: 84, barClass: 'bg-primary' },
      { label: 'Ransomware', count: 0, barClass: 'bg-secondary' },
      { label: 'Supply Chain', count: 0, barClass: 'bg-warning' },
      { label: 'Zero-Day', count: 0, barClass: 'bg-error' },
    ],
    statuses: [
      { label: 'Active Monitoring', count: 29, labelClass: 'text-primary' },
      { label: 'Under Investigation', count: 12, labelClass: 'text-warning' },
      { label: 'Mitigated / Resolved', count: 39, labelClass: 'text-success' },
      { label: 'Archived', count: 4, labelClass: 'text-on-surface-variant' },
    ],
  },
  Ransomware: {
    totalProfiles: 64,
    mttc: '2.1h',
    mttcDelta: '-15% vs prior period',
    monthlyVolume: 38,
    monthlyDelta: '+5% seasonal rise',
    criticalRatio: '21.9%',
    criticalDetail: '14 of 64 profiles',
    resolutionRate: '90.8%',
    resolutionDetail: 'Target ≥ 90% met',
    scale: 0.27,
    severity: [
      { label: 'Critical', count: 14, color: '#FFB3B0', labelClass: 'text-error' },
      { label: 'High', count: 24, color: '#FFB778', labelClass: 'text-warning' },
      { label: 'Medium', count: 16, color: '#98CBFF', labelClass: 'text-info' },
      { label: 'Low', count: 10, color: '#6DDBA4', labelClass: 'text-success' },
    ],
    categories: [
      { label: 'Credential Access', count: 0, barClass: 'bg-primary' },
      { label: 'Ransomware', count: 64, barClass: 'bg-secondary' },
      { label: 'Supply Chain', count: 0, barClass: 'bg-warning' },
      { label: 'Zero-Day', count: 0, barClass: 'bg-error' },
    ],
    statuses: [
      { label: 'Active Monitoring', count: 19, labelClass: 'text-primary' },
      { label: 'Under Investigation', count: 10, labelClass: 'text-warning' },
      { label: 'Mitigated / Resolved', count: 31, labelClass: 'text-success' },
      { label: 'Archived', count: 4, labelClass: 'text-on-surface-variant' },
    ],
  },
  'Supply Chain': {
    totalProfiles: 55,
    mttc: '1.9h',
    mttcDelta: '-19% vs prior period',
    monthlyVolume: 29,
    monthlyDelta: '+4% vs prior month',
    criticalRatio: '9.1%',
    criticalDetail: '5 of 55 profiles',
    resolutionRate: '93.0%',
    resolutionDetail: 'Target ≥ 90% met',
    scale: 0.2,
    severity: [
      { label: 'Critical', count: 5, color: '#FFB3B0', labelClass: 'text-error' },
      { label: 'High', count: 18, color: '#FFB778', labelClass: 'text-warning' },
      { label: 'Medium', count: 19, color: '#98CBFF', labelClass: 'text-info' },
      { label: 'Low', count: 13, color: '#6DDBA4', labelClass: 'text-success' },
    ],
    categories: [
      { label: 'Credential Access', count: 0, barClass: 'bg-primary' },
      { label: 'Ransomware', count: 0, barClass: 'bg-secondary' },
      { label: 'Supply Chain', count: 55, barClass: 'bg-warning' },
      { label: 'Zero-Day', count: 0, barClass: 'bg-error' },
    ],
    statuses: [
      { label: 'Active Monitoring', count: 17, labelClass: 'text-primary' },
      { label: 'Under Investigation', count: 7, labelClass: 'text-warning' },
      { label: 'Mitigated / Resolved', count: 29, labelClass: 'text-success' },
      { label: 'Archived', count: 2, labelClass: 'text-on-surface-variant' },
    ],
  },
  'Zero-Day': {
    totalProfiles: 45,
    mttc: '1.6h',
    mttcDelta: '-24% vs prior period',
    monthlyVolume: 23,
    monthlyDelta: '+3% vs prior month',
    criticalRatio: '6.7%',
    criticalDetail: '3 of 45 profiles',
    resolutionRate: '91.5%',
    resolutionDetail: 'Target ≥ 90% met',
    scale: 0.16,
    severity: [
      { label: 'Critical', count: 3, color: '#FFB3B0', labelClass: 'text-error' },
      { label: 'High', count: 15, color: '#FFB778', labelClass: 'text-warning' },
      { label: 'Medium', count: 11, color: '#98CBFF', labelClass: 'text-info' },
      { label: 'Low', count: 16, color: '#6DDBA4', labelClass: 'text-success' },
    ],
    categories: [
      { label: 'Credential Access', count: 0, barClass: 'bg-primary' },
      { label: 'Ransomware', count: 0, barClass: 'bg-secondary' },
      { label: 'Supply Chain', count: 0, barClass: 'bg-warning' },
      { label: 'Zero-Day', count: 45, barClass: 'bg-error' },
    ],
    statuses: [
      { label: 'Active Monitoring', count: 13, labelClass: 'text-primary' },
      { label: 'Under Investigation', count: 5, labelClass: 'text-warning' },
      { label: 'Mitigated / Resolved', count: 25, labelClass: 'text-success' },
      { label: 'Archived', count: 2, labelClass: 'text-on-surface-variant' },
    ],
  },
};

const TIMEFRAME_FACTOR = {
  '30d': 1,
  '90d': 0.94,
  '6m': 1,
  ytd: 1.08,
};

export function getAnalyticsSnapshot(timeframe, vector) {
  const base = VECTOR_PROFILES[vector] ?? VECTOR_PROFILES['All Threat Vectors'];
  const factor = TIMEFRAME_FACTOR[timeframe] ?? 1;
  const trends = BASE_MONTHLY_TRENDS.map((point) => ({
    month: point.month,
    total: Math.max(4, Math.round(point.total * base.scale * factor)),
    resolved: Math.max(3, Math.round(point.resolved * base.scale * factor)),
  }));

  return {
    ...base,
    trends,
    kpis: [
      {
        label: 'Mean Time to Contain',
        value: base.mttc,
        valueClass: 'text-primary',
        detail: base.mttcDelta,
        detailClass: 'text-success',
      },
      {
        label: 'Monthly Incident Volume',
        value: String(Math.round(base.monthlyVolume * factor)),
        valueClass: 'text-on-surface',
        detail: base.monthlyDelta,
        detailClass: 'text-warning',
      },
      {
        label: 'Critical Threat Ratio',
        value: base.criticalRatio,
        valueClass: 'text-error',
        detail: base.criticalDetail,
        detailClass: 'text-on-surface-variant',
      },
      {
        label: 'Resolution Rate',
        value: base.resolutionRate,
        valueClass: 'text-success',
        detail: base.resolutionDetail,
        detailClass: 'text-success',
      },
    ],
  };
}
