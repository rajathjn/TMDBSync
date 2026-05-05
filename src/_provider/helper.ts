export type SyncTypes = 'TMDB';

export function getSyncMode(type = '' as 'movie' | 'tv' | '') {
  return 'TMDB' as SyncTypes;
}

type ProviderOption = {
  title: string;
  value: SyncTypes;
  movie: boolean;
  tv: boolean;
  short: boolean;
};

const providers: { [key in SyncTypes]: ProviderOption } = {
  TMDB: { title: 'TMDB', value: 'TMDB', movie: true, tv: true, short: true },
};

export function getProviderOption(value: SyncTypes) {
  return providers[value];
}

export function allProviders() {
  return {
    primary: Object.values(providers),
  };
}

export function providerOptions(mode: 'primary' = 'primary', short = false) {
  const allProvs = allProviders();
  return allProvs.primary.map(o => ({
    title: o.title,
    value: o.value,
  }));
}

export function providerTitle(mode: 'primary' | 'secondary' = 'primary') {
  return api.storage.lang('settings_Mode');
}
