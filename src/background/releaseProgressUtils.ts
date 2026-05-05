import { Cache } from '../utils/Cache';
import type { listElement } from '../_provider/listAbstract';
import { xhrResponseI } from '../api/messageInterface';

export type ProgressLanguageType = 'sub' | 'dub';

export type ProgressState = 'complete' | 'ongoing' | 'discontinued' | 'upcoming' | 'dropped';

export interface ProgressItem {
  id: string;
  source: string;
  group?: string;
  /** ISO-639-1 */
  lang: string;
  total?: number;
  state?: ProgressState;
  stateInfo?: string;
  type: ProgressLanguageType;
  lastEp?: {
    total: number;
    timestamp?: number;
  };
  predicition?: {
    timestamp: number;
    probability: 'low' | 'medium' | 'high';
  };
  releaseInterval?: {
    mean: number;
    sd: number;
    n: number;
    pi: number;
  };
  dayOfTheWeek?: {
    mean: number;
    sd: number;
    n: number;
    ci: number;
  };
}

export interface releaseItemInterface {
  timestamp: number;
  value: ProgressItem | null;
  finished: boolean;
  mode: string;
}

export async function predictionXhrGET(
  type: string,
  apiCacheKey: number | string | null,
): Promise<ProgressItem[]> {
  if (!apiCacheKey) return [];
  // TMDBSync: No backend API available for predictions
  return [];
}

export async function predictionXhrPOST(type: string, listData: listElement[] | null) {
  // TMDBSync: No backend API available for predictions
  return [];
}

export async function single(
  el: {
    uid: number;
    apiCacheKey: number | string | null;
    title: string;
    cacheKey: string;
    watchedEp: number;
    single: any;
    xhr?: object;
  },
  type,
  mode = 'default',
  logger = con.m('release'),
) {
  if (!mode) mode = 'default';
  logger = logger.m(el.uid.toString());
  logger.log(el.title, el.cacheKey, el.apiCacheKey, `Mode: ${mode}`);
  if (!el.apiCacheKey) {
    logger.log('No Api Cache Id');
    return;
  }
  if (!api.settings.get('epPredictions')) {
    logger.log('epPredictions disabled');
    return;
  }
  const releaseItem: undefined | releaseItemInterface = await api.storage.get(
    `release/${type}/${el.cacheKey}`,
  );

  logger.m('Load').log(releaseItem);

  let force = false;

  if (releaseItem && releaseItem.mode && releaseItem.mode !== mode) force = true;

  if (
    releaseItem &&
    releaseItem.timestamp &&
    Date.now() - releaseItem.timestamp < 2 * 60 * 1000 &&
    !force
  ) {
    logger.log('Up to date');
    return;
  }

  if (
    releaseItem &&
    releaseItem.finished &&
    releaseItem.timestamp &&
    Date.now() - releaseItem.timestamp < 7 * 24 * 60 * 60 * 1000 &&
    !force
  ) {
    logger.log('Finished');
    return;
  }

  if (
    releaseItem &&
    !releaseItem.value &&
    releaseItem.timestamp &&
    Date.now() - releaseItem.timestamp < 1 * 24 * 60 * 60 * 1000 &&
    !force
  ) {
    logger.log('Nulled');
    return;
  }

  if (force) logger.log('Update forced');

  if (mode === 'off') {
    logger.log('Disabled');
    el.xhr = [];
  }

  let xhr;
  if (typeof el.xhr !== 'undefined') {
    xhr = el.xhr;
  } else {
    xhr = await predictionXhrGET(type, el.apiCacheKey);
    await utils.wait(500);
  }
  logger.log(xhr);

  const progressValue = getProgress(xhr, mode, type);

  if (!progressValue) {
    logger.log('No value for the selected mode');
  }

  let finished = false;

  if (progressValue && progressValue.state && progressValue.state === 'complete') finished = true;

  logger.m('Save').log(progressValue);
  if (releaseItem && releaseItem.value) {
    notificationCheck(el, releaseItem.value, progressValue, type);
  }

  await api.storage.set(`release/${type}/${el.cacheKey}`, {
    timestamp: Date.now(),
    value: progressValue,
    mode,
    finished,
  } as releaseItemInterface);
}

export function progressIsOld(releaseItem: releaseItemInterface) {
  if (releaseItem && releaseItem.timestamp) {
    const diff = new Date().getTime() - releaseItem.timestamp;

    if (releaseItem.finished && diff < 7 * 24 * 60 * 60 * 1000) {
      // logger.log('Finished');
      return false;
    }

    if (!releaseItem.value && diff < 1 * 24 * 60 * 60 * 1000) {
      // logger.log('Nulled');
      return false;
    }

    if (diff < 1 * 24 * 60 * 60 * 1000) {
      // logger.log('not old');
      return false;
    }
  }

  return true;
}

export function getProgress(res, mode, type) {
  const config: {
    mainId?: string;
    fallbackPrediction?: string;
    fallback?: string;
  } = {};

  if (!res.length) return null;

  if (mode === 'default') {
    if (type === 'movie') {
      config.mainId = api.settings.get('progressIntervalDefaultMovie');
    } else {
      config.mainId = api.settings.get('progressIntervalDefaultTv');
    }
    config.fallback = 'en/sub';
  } else {
    config.mainId = mode;
  }

  config.fallbackPrediction = 'jp/dub';

  let top;

  if (config.mainId) {
    const mainTemp = res.find(el => el.id === config.mainId);
    if (mainTemp) top = mainTemp;
  }

  if (config.fallback && !top) {
    const mainTemp = res.find(el => el.id === config.fallback);
    if (mainTemp) top = mainTemp;
  }

  if (config.fallbackPrediction && top && !top.predicition && top.lastEp && top.lastEp.timestamp) {
    const predTemp = res.find(el => el.id === config.fallbackPrediction);
    const predTime = top.lastEp.timestamp + 7 * 24 * 60 * 60 * 1000;
    if (predTime && predTemp && predTemp.predicition) {
      if (top.lastEp.total === predTemp.lastEp.total) {
        if (Math.abs(predTime - predTemp.predicition.timestamp) < 30 * 60 * 60 * 1000) {
          top.predicition = {
            timestamp: predTime,
            probability: 'medium',
          };
        }
      } else if (predTemp.lastEp.total && top.lastEp.total === predTemp.lastEp.total - 1) {
        if (
          Math.abs(predTime - (predTemp.predicition.timestamp - 7 * 24 * 60 * 60 * 1000)) <
          30 * 60 * 60 * 1000
        ) {
          top.predicition = {
            timestamp: predTime,
            probability: 'medium',
          };
        }
      }
    }
  }

  // Fallback to jp if no other language found and episode 0 -> Before release
  if (config.fallbackPrediction && !top) {
    const predSoon = res.find(el => el.id === config.fallbackPrediction);
    if (predSoon && predSoon.lastEp && predSoon.predicition && predSoon.lastEp.total === 0) {
      top = predSoon;
      top.predicition.probability = 'medium';
    }
  }

  if (!top) return null;

  return top;
}

export async function getProgressTypeList(
  type: 'movie' | 'tv',
): Promise<{ key: string; label: string }[]> {
  const cacheObj = new Cache(`ProgressTypeList${type}`, 24 * 60 * 60 * 1000, false);
  if (!(await cacheObj.hasValueAndIsNotEmpty())) {
    con.log('Getting new ProgressTypeList Cache');
    // TMDBSync: No backend API available for progress type list
    const request: { key: string; label: string }[] = [];
    await cacheObj.setValue(request);
    return request;
  }
  con.log('PageSearch Cached');
  return cacheObj.getValue();
}

export async function notificationCheck(el, cProgress, nProgress, type) {
  try {
    if (
      (type === 'movie' && !api.settings.get('progressNotificationsMovie')) ||
      (type === 'tv' && !api.settings.get('progressNotificationsTv'))
    ) {
      return;
    }
    if (el && nProgress && nProgress) {
      if (
        cProgress.lastEp &&
        typeof cProgress.lastEp.total !== 'undefined' &&
        nProgress.lastEp &&
        nProgress.lastEp.total &&
        cProgress.lang === nProgress.lang &&
        cProgress.type === nProgress.type
      ) {
        if (cProgress.lastEp.total < nProgress.lastEp.total) {
          // Check if new ep is one higher than the watched one
          if (el.watchedEp + 1 === nProgress.lastEp.total) {
            let noti;
            if (el.single) {
              noti = {
                title: el.title,
                text: api.storage.lang(`syncPage_malObj_nextEp_${type}`, [nProgress.lastEp.total]),
                sticky: api.settings.get('notificationsSticky'),
                image: await el.single.getImage(),
                url: el.single.getStreamingUrl() ? el.single.getStreamingUrl() : el.single.getUrl(),
              };
            } else {
              noti = {
                title: el.title,
                text: api.storage.lang(`syncPage_malObj_nextEp_${type}`, [nProgress.lastEp.total]),
                sticky: api.settings.get('notificationsSticky'),
                image: el.image,
                url: el.options && el.options.u ? el.options.u : el.url,
              };
            }
            api.request.notification(noti);
          }
        }
      }
    }
  } catch (e) {
    con.error('Could not check notification Progress', e);
  }
}
