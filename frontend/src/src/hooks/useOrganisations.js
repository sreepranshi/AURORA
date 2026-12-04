import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  computeOrganisationMetrics,
  createOrganisation,
  deleteOrganisation,
  getOrganisations,
  updateOrganisation,
} from '../services/organisationService';

export function useOrganisations() {
  const [organisations, setOrganisations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refreshOrganisations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await getOrganisations();
      setOrganisations(list);
    } catch (err) {
      setError(err?.message || 'Unable to load organisations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshOrganisations();
  }, [refreshOrganisations]);

  const metrics = useMemo(() => computeOrganisationMetrics(organisations), [organisations]);

  const addOrganisation = async (payload) => {
    const { newOrganisation, organisations: updated } = await createOrganisation(payload);
    setOrganisations(updated);
    return newOrganisation;
  };

  const editOrganisation = async (id, updates) => {
    const { updatedOrganisation, organisations: updated } = await updateOrganisation(id, updates);
    setOrganisations(updated);
    return updatedOrganisation;
  };

  const removeOrganisation = async (id) => {
    const updated = await deleteOrganisation(id);
    setOrganisations(updated);
    return updated;
  };

  return {
    organisations,
    loading,
    error,
    metrics,
    refreshOrganisations,
    addOrganisation,
    editOrganisation,
    removeOrganisation,
  };
}
