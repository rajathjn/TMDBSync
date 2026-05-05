import { Single as LocalSingle } from '../../../src/_provider/Local/single';

export const classConfigs: {
  name: string;
  url: string;
  class;
  internalStates: number;
  setup: (single) => void;
}[] = [
  {
    name: 'Local',
    url: 'local://crunchyroll/anime/nogamenolife',
    class: LocalSingle,
    internalStates: 10,
    setup: single => {
      single.mediaInfo = {
        name: 'this.title',
        tags: '',
        sUrl: '',
        image: '',
        progress: 0,
        volumeprogress: 0,
        score: 0,
        status: 6,
      };
    },
  },
];

export function getSingle(pageName) {
  const singelConfig = classConfigs.find((c) => c.name === pageName);
  if (!singelConfig) {
    throw new Error(`Provider ${pageName} not found.`);
  }
  const single = new singelConfig.class(singelConfig.url);
  singelConfig.setup(single);
  return single;
}
