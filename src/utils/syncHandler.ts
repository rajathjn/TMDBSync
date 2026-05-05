import { Single as TmdbSingle } from '../_provider/TMDB/single';
import { UserList as TmdbList } from '../_provider/TMDB/list';
import { getSyncMode } from '../_provider/helper';
import { listElement } from '../_provider/listAbstract';
import { status } from '../_provider/definitions';

export function generateSync(
  masterList: object,
  slaveLists: object[],
  mode,
  typeArray,
  list,
  missing,
) {
  mapToArray(masterList, list, true);

  for (const i in slaveLists) {
    mapToArray(slaveLists[i], list, false);
  }

  for (const i in list) {
    changeCheck(list[i], mode);
    missingCheck(list[i], missing, typeArray, mode);
  }
}

export function getType(url) {
  if (utils.isDomainMatching(url, 'themoviedb.org')) return 'TMDB';
  throw 'Type not found';
}

export function mapToArray(provierList, resultList, masterM = false) {
  for (let i = 0; i < provierList.length; i++) {
    const el = provierList[i];
    let temp = resultList[el.apiCacheKey];
    if (typeof temp === 'undefined') {
      temp = {
        diff: false,
        master: {},
        slaves: [],
      };
    }

    if (masterM) {
      temp.master = el;
    } else {
      el.diff = {};
      temp.slaves.push(el);
    }
    if (!Number.isNaN(el.apiCacheKey) && el.apiCacheKey) {
      resultList[el.apiCacheKey] = temp;
    } else {
      // TODO: List them
    }
  }
}

export function shouldCheckDates(item) {
  return ['TMDB'].includes(getType(item.url));
}

export function shouldCheckRewatchCount(item) {
  return ['TMDB'].includes(getType(item.url));
}

export function changeCheck(item, mode) {
  if (item.master && item.master.uid) {
    const checkDates = shouldCheckDates(item.master);
    const checkRewatchCount = shouldCheckRewatchCount(item.master);
    for (let i = 0; i < item.slaves.length; i++) {
      const slave = item.slaves[i];
      if (slave.score !== item.master.score) {
        item.diff = true;
        slave.diff.score = item.master.score;
      }
      if (slave.watchedEp !== item.master.watchedEp) {
        if (item.master.status === status.Completed) {
          if (slave.watchedEp !== slave.totalEp) {
            item.diff = true;
            slave.diff.watchedEp = slave.totalEp;
          }
        } else {
          item.diff = true;
          slave.diff.watchedEp = item.master.watchedEp;
        }
      }
      if (normalizeStatus(slave.status) !== normalizeStatus(item.master.status)) {
        item.diff = true;
        slave.diff.status = normalizeStatus(item.master.status);
      }
      if (checkDates && shouldCheckDates(slave)) {
        if (slave.startDate !== item.master.startDate) {
          item.diff = true;
          slave.diff.startDate = item.master.startDate;
        }
        if (slave.finishDate !== item.master.finishDate) {
          item.diff = true;
          slave.diff.finishDate = item.master.finishDate;
        }
      }
      if (checkRewatchCount && shouldCheckRewatchCount(slave)) {
        if ((slave.rewatchCount ?? 0) !== (item.master.rewatchCount ?? 0)) {
          item.diff = true;
          slave.diff.rewatchCount = item.master.rewatchCount ?? 0;
        }
      }
    }
  }
}

export function missingCheck(item, missing, types, mode) {
  if (item.master && item.master.uid) {
    const tempTypes: any[] = [];
    tempTypes.push(getType(item.master.url));
    for (let i = 0; i < item.slaves.length; i++) {
      const slave = item.slaves[i];
      tempTypes.push(getType(slave.url));
    }
    for (const t in types) {
      const type = types[t];
      if (!tempTypes.includes(type)) {
        const entry = {
          title: item.master.title,
          type: item.master.type,
          syncType: type,
          apiCacheKey: item.master.apiCacheKey,
          score: item.master.score,
          watchedEp: item.master.watchedEp,
          status: item.master.status,
          startDate: item.master.startDate,
          finishDate: item.master.finishDate,
          rewatchCount: item.master.rewatchCount,
          url: `https://www.themoviedb.org/${item.master.type}/${item.master.apiCacheKey}`,
          error: null,
        } as Partial<listElement>;
        missing.push(entry);
      }
    }
  }
}

// Sync

export async function syncList(list, thisMissing) {
  for (const i in list) {
    const el = list[i];
    if (el.diff) {
      try {
        await syncListItem(el);
        el.diff = false;
      } catch (e) {
        con.error(e);
      }
    }
  }

  const missing = thisMissing.slice();
  for (const i in missing) {
    const miss = missing[i];
    con.log('Sync missing', miss);
    await syncMissing(miss)
      .then(() => {
        thisMissing.splice(thisMissing.indexOf(miss), 1);
      })
      .catch(e => {
        con.error('Error', e);
        miss.error = e;
      });
  }
}

export async function syncListItem(item) {
  for (let i = 0; i < item.slaves.length; i++) {
    const slave = item.slaves[i];
    con.log('sync list item', slave);
    await syncItem(slave, getType(slave.url));
  }
}

export async function syncMissing(item) {
  item.diff = {
    score: item.score,
    watchedEp: item.watchedEp,
    status: normalizeStatus(item.status),
    startDate: item.startDate,
    finishDate: item.finishDate,
    rewatchCount: item.rewatchCount,
  };
  return syncItem(item, item.syncType);
}

// eslint-disable-next-line consistent-return
export function syncItem(slave, pageType) {
  if (Object.keys(slave.diff).length !== 0) {
    let singleClass: any;
    if (pageType === 'TMDB') {
      singleClass = new TmdbSingle(slave.url);
    } else {
      throw 'No sync type';
    }
    singleClass.setSyncMethod('listSync');

    return singleClass
      .update()
      .then(() => {
        if (typeof slave.diff.score !== 'undefined') singleClass.setScore(slave.diff.score);
        if (typeof slave.diff.watchedEp !== 'undefined')
          singleClass.setEpisode(slave.diff.watchedEp);
        if (typeof slave.diff.status !== 'undefined')
          singleClass.setStatus(normalizeStatus(slave.diff.status));
        // 'null' is valid for start/finish date
        if (slave.diff.startDate !== undefined) singleClass.setStartDate(slave.diff.startDate);
        if (slave.diff.finishDate !== undefined) singleClass.setFinishDate(slave.diff.finishDate);
        if (typeof slave.diff.rewatchCount !== 'undefined')
          singleClass.setRewatchCount(slave.diff.rewatchCount);
        return singleClass.sync();
      })
      .then(() => {
        return utils.wait(3000);
      })
      .catch(async e => {
        await utils.wait(3000);
        throw e;
      });
  }
}

// retrive lists
export async function retriveLists(
  providerList: {
    providerType: string;
    providerSettings: any;
    listProvider: any;
  }[],
  type,
  getListF,
) {
  const typeArray: any = [];

  const tempMode = getSyncMode(type);
  const masterMode = tempMode;

  const listP: any = [];

  providerList.forEach(pi => {
    pi.providerSettings.text = api.storage.lang('Loading');
    // @ts-ignore
    listP.push(
      getListF(pi.listProvider, type)
        .then((list: any) => {
          pi.providerSettings.list = list;
          pi.providerSettings.text = api.storage.lang('settings_listsync_provider_done');
          if (masterMode === pi.providerType) pi.providerSettings.master = true;
          typeArray.push(pi.providerType);
        })
        .catch(e => {
          pi.providerSettings.text = e;
        }),
    );
  });

  await Promise.all(listP);

  let master = false;
  const slaves: any = [];

  providerList.forEach(function (pi) {
    if (pi.providerSettings.master) {
      master = pi.providerSettings.list;
    } else if (pi.providerSettings.list !== null) slaves.push(pi.providerSettings.list);
  });

  return {
    master,
    slaves,
    typeArray,
  };
}

export function getListProvider(providerSettingList) {
  return [
    {
      providerType: 'TMDB',
      providerSettings: providerSettingList.tmdb,
      listProvider: TmdbList,
    },
  ];
}

export function getList(Prov, type) {
  const listProvider = new Prov(7, type);

  return listProvider
    .getCompleteList()
    .then(list => {
      return list;
    })
    .catch(e => {
      con.m(listProvider.name).error(e);
      throw listProvider.errorMessage(e);
    });
}

export const background = {
  async isEnabled() {
    return api.storage.get('backgroundListSync').then(async function (state) {
      con.info('background list sync state', state);
      if (
        state &&
        state.mode === (await api.settings.getAsync('syncMode')) &&
        state.splitTracking === (await api.settings.getAsync('splitTracking'))
      ) {
        return true;
      }
      background.disable();
      return false;
    });
  },
  async enable() {
    return api.storage.set('backgroundListSync', {
      mode: await api.settings.getAsync('syncMode'),
      splitTracking: await api.settings.getAsync('splitTracking'),
    });
  },
  disable() {
    return api.storage.remove('backgroundListSync');
  },
  async sync() {
    if (await background.isEnabled()) {
      con.log('Start Background list Sync');
      setBadgeText('♻');

      return syncLists('movie')
        .then(() => {
          return syncLists('tv');
        })
        .then(() => {
          setBadgeText('');
        })
        .catch(e => {
          con.error(e);
          setBadgeText('');
        });
    }
    con.error('Background list Sync not allowed');
    return [];

    async function syncLists(type) {
      const mode = 'mirror';
      const list = {};
      const missing = [];

      const providerList = getListProvider({
        tmdb: {
          text: 'Init',
          list: null,
          master: false,
        },
      });

      const listOptions: any = await retriveLists(providerList, type, getList);

      generateSync(
        listOptions.master,
        listOptions.slaves,
        mode,
        listOptions.typeArray,
        list,
        missing,
      );
      con.log('Start syncing', list, missing);
      await syncList(list, missing);
    }
  },
};

function normalizeStatus(st: status): status {
  if (st === status.Considering) return status.PlanToWatch;
  return st;
}

function setBadgeText(text: string) {
  // @ts-ignore
  if (api.type === 'userscript') return;
  try {
    chrome.action.setBadgeText({ text });
  } catch (e) {
    con.error(e);
  }
}
