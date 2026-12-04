import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES, getOrganisationDetailsRoute } from '../../config/routes';
import { MaterialIcon } from './MaterialIcon';
import { StatusBadge } from './StatusBadge';

export function AssociatedOrganisationsCard({
  organisations = [],
  allOrganisations = [],
  canManageLinks = false,
  onLinkOrganisation,
  onUnlinkOrganisation,
}) {
  const [selectedOrgId, setSelectedOrgId] = useState('');

  const availableOrganisations = allOrganisations.filter(
    (candidate) => !organisations.some((linked) => linked.id === candidate.id)
  );

  const handleLink = (event) => {
    event.preventDefault();
    if (!selectedOrgId) return;
    onLinkOrganisation?.(selectedOrgId);
    setSelectedOrgId('');
  };

  return (
    <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
      <header className="flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <MaterialIcon name="corporate_fare" className="text-primary text-[20px]" />
          <h2 className="font-title text-title-lg text-on-surface">Associated Organisations</h2>
        </div>
        <Link
          to={ROUTES.ORGANISATIONS}
          className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
        >
          Open Organisations
        </Link>
      </header>

      {organisations.length === 0 ? (
        <div className="bg-surface-container-low border border-outline-variant rounded-sm p-gutter-md font-body text-body-md text-on-surface-variant">
          No monitored organisations are currently linked to this record.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          {organisations.map((org) => (
            <div
              key={org.id}
              className="bg-surface-container-low border border-outline-variant rounded-sm p-gutter-md hover:bg-surface-container-high transition-colors duration-state-change flex items-start justify-between gap-gutter-sm"
            >
              <Link to={getOrganisationDetailsRoute(org.id)} className="flex flex-col gap-gutter-xs min-w-0 flex-1">
                <div className="flex items-center gap-gutter-sm">
                  <span className="font-mono text-mono-sm text-primary tabular-nums">
                    {org.id}
                  </span>
                  <StatusBadge
                    kind="severity"
                    value={org.riskLevel}
                    label={`${org.riskLevel} Risk`}
                  />
                </div>
                <span className="font-title text-title-md text-on-surface truncate">
                  {org.name}
                </span>
                <span className="font-mono text-mono-sm text-outline truncate">
                  {org.type} · {org.location}
                </span>
              </Link>

              {canManageLinks && onUnlinkOrganisation && (
                <button
                  type="button"
                  onClick={() => onUnlinkOrganisation(org.id)}
                  aria-label={`Unlink ${org.name}`}
                  title={`Unlink ${org.name}`}
                  className="inline-flex items-center justify-center w-7 h-7 rounded-sm text-on-surface-variant hover:bg-error-container/40 hover:text-error transition-colors duration-state-change shrink-0"
                >
                  <MaterialIcon name="link_off" className="text-[16px]" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {canManageLinks && onLinkOrganisation && availableOrganisations.length > 0 && (
        <form
          onSubmit={handleLink}
          className="pt-gutter-md border-t border-outline-variant flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm"
        >
          <select
            aria-label="Select organisation to associate"
            value={selectedOrgId}
            onChange={(e) => setSelectedOrgId(e.target.value)}
            className="appearance-none flex-1 rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
          >
            <option value="">Associate an organisation...</option>
            {availableOrganisations.map((org) => (
              <option key={org.id} value={org.id}>
                {org.id} — {org.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={!selectedOrgId}
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-sm bg-surface-container-high border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-state-change"
          >
            <MaterialIcon name="add_link" className="text-[17px]" />
            <span>Link Organisation</span>
          </button>
        </form>
      )}
    </article>
  );
}
