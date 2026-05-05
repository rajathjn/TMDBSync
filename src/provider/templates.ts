import { getSyncMode } from '../_provider/helper';

export function providerTemplates(type: 'movie' | 'tv', syncUrl?: string) {
  if (syncUrl && /^local:\/\//i.test(syncUrl)) {
    return {
      shortName: 'local storage',
    };
  }
  const syncMode = getSyncMode(type);
  if (syncMode === 'TMDB') {
    return {
      shortName: 'TMDB',
    };
  }
  return {
    shortName: 'Page',
  };
}
