import { NavLink } from 'react-router-dom';
import {
  getOrganisationDetailsRoute,
  getOrganisationIncidentsRoute,
  getOrganisationReportRoute,
  getOrganisationThreatsRoute,
} from '../../../config/routes';

export function OrganisationNavTabs({
  organisationId,
  threatCount = 0,
  incidentCount = 0,
  reportLabel = 'Intelligence Report',
  compact = false,
}) {
  const tabs = [
    { to: getOrganisationDetailsRoute(organisationId), label: 'Overview', end: true },
    { to: getOrganisationThreatsRoute(organisationId), label: `Threats (${threatCount})`, end: false },
    {
      to: getOrganisationIncidentsRoute(organisationId),
      label: `Incidents (${incidentCount})`,
      end: false,
    },
    { to: getOrganisationReportRoute(organisationId), label: reportLabel, end: false },
  ];

  return (
    <nav aria-label="Organisation sections" className="flex flex-wrap items-center gap-gutter-xs">
      {tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.end}
          className={({ isActive }) =>
            `px-gutter-md ${
              compact ? 'py-1.5' : 'py-1.5'
            } rounded-sm font-label text-label-md transition-colors duration-state-change whitespace-nowrap ${
              isActive
                ? 'bg-primary/15 text-primary border border-primary/35'
                : 'bg-surface-container-low text-on-surface-variant border border-outline-variant hover:text-on-surface hover:bg-surface-container-high'
            }`
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}
