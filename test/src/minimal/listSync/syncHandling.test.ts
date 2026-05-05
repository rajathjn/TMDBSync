setGlobals();
import { expect } from 'chai';
import * as sync from '../../../../src/utils/syncHandler';
import * as Api from '../../utils/apiStub';

function setGlobals() {
  global.con = require('../../../../src/utils/console');
  global.utils = require('../../../../src/utils/general');
  global.con.log = function() {};
  global.con.error = function() {};
  global.con.info = function() {};
}

const helper = {
  getItem() {
    return {
      title: 'test',
      type: 'movie',
      uid: 22,
      apiCacheKey: 19815,
      score: 6,
      watchedEp: 15,
      totalEp: 24,
      status: 6,
      startDate: null,
      finishDate: null,
      rewatchCount: 0,
      diff: {},
      url: 'https://www.themoviedb.org/movie/19815',
    };
  },
  getMasterSlave() {
    const el = {
      diff: false,
      master: helper.getItem(),
      slaves: [helper.getItem(), helper.getItem()],
    };

    el.slaves[0].url = 'https://www.themoviedb.org/movie/19815';
    el.slaves[1].url = 'https://www.themoviedb.org/tv/19815';
    return el;
  },
};

describe('Sync Handling', function() {
  before(function() {
    setGlobals();
  });
  describe('getType', function() {
    it('TMDB movie', function() {
      expect(sync.getType('https://www.themoviedb.org/movie/19815')).to.equal('TMDB');
    });
    it('TMDB tv', function() {
      expect(sync.getType('https://www.themoviedb.org/tv/19815')).to.equal('TMDB');
    });
    it('Random', function() {
      expect(() => sync.getType('Random')).to.throw();
    });
  });

  describe('changeCheck', function() {
    const mode = 'mirror';
    it('No Change', function() {
      const item = helper.getMasterSlave();
      sync.changeCheck(item, mode);
      expect(item.diff).to.equal(false);
    });

    it('No Master', function() {
      const item = helper.getMasterSlave();
      item.slaves[0].watchedEp = 22;
      delete item.master;
      sync.changeCheck(item, mode);
      expect(item.diff).to.equal(false);
    });

    it('Slave Change', function() {
      const item = helper.getMasterSlave();
      item.slaves[0].watchedEp = 22;
      const diff = { watchedEp: 15 };
      sync.changeCheck(item, mode);
      expect(item.diff).to.equal(true);
      expect(item.slaves[0].diff).to.deep.equal(diff);
      expect(item.slaves[1].diff).to.deep.equal({});
    });

    it('Master Change', function() {
      const item = helper.getMasterSlave();
      item.master.watchedEp = 22;
      const diff = { watchedEp: 22 };
      sync.changeCheck(item, mode);
      expect(item.diff).to.equal(true);
      expect(item.slaves[0].diff).to.deep.equal(diff);
      expect(item.slaves[1].diff).to.deep.equal(diff);
    });

    it('Score Change', function() {
      const item = helper.getMasterSlave();
      item.master.score = 2;
      const diff = { score: 2 };
      sync.changeCheck(item, mode);
      expect(item.diff).to.equal(true);
      expect(item.slaves[0].diff).to.deep.equal(diff);
      expect(item.slaves[1].diff).to.deep.equal(diff);
    });

    it('Episode Change', function() {
      const item = helper.getMasterSlave();
      item.master.watchedEp = 22;
      const diff = { watchedEp: 22 };
      sync.changeCheck(item, mode);
      expect(item.diff).to.equal(true);
      expect(item.slaves[0].diff).to.deep.equal(diff);
      expect(item.slaves[1].diff).to.deep.equal(diff);
    });

    it('Status Change', function() {
      const item = helper.getMasterSlave();
      item.master.status = 2;
      const diff = { status: 2 };
      sync.changeCheck(item, mode);
      expect(item.diff).to.equal(true);
      expect(item.slaves[0].diff).to.deep.equal(diff);
      expect(item.slaves[1].diff).to.deep.equal(diff);
    });

    it('Start Date Change', function() {
      const item = helper.getMasterSlave();
      // @ts-ignore
      item.master.startDate = '1970-01-01';
      const diff = { startDate: '1970-01-01' };
      sync.changeCheck(item, mode);
      expect(item.diff).to.equal(true);
      expect(item.slaves[0].diff).to.deep.equal(diff);
      expect(item.slaves[1].diff).to.deep.equal(diff);
    });

    it('Finish Date Change', function() {
      const item = helper.getMasterSlave();
      // @ts-ignore
      item.master.finishDate = '1970-01-01';
      const diff = { finishDate: '1970-01-01' };
      sync.changeCheck(item, mode);
      expect(item.diff).to.equal(true);
      expect(item.slaves[0].diff).to.deep.equal(diff);
      expect(item.slaves[1].diff).to.deep.equal(diff);
    });

    it('Rewatch Count Change', function() {
      const item = helper.getMasterSlave();
      item.master.rewatchCount = 2;
      const diff = { rewatchCount: 2 };
      sync.changeCheck(item, mode);
      expect(item.diff).to.equal(true);
      expect(item.slaves[0].diff).to.deep.equal(diff);
      expect(item.slaves[1].diff).to.deep.equal(diff);
    });

    it('Master Complete', function() {
      const item = helper.getMasterSlave();
      item.master.status = 2;
      item.master.watchedEp = 2;
      item.slaves[1].totalEp = 22;
      const diff1 = {
        status: 2,
        watchedEp: 24,
      };
      const diff2 = {
        status: 2,
        watchedEp: 22,
      };
      sync.changeCheck(item, mode);
      expect(item.diff).to.equal(true);
      expect(item.slaves[0].diff).to.deep.equal(diff1);
      expect(item.slaves[1].diff).to.deep.equal(diff2);
    });
  });

  describe('missingCheck', function() {
    const typeArray = ['MAL', 'KITSU', 'ANILIST'];
    const mode = 'mirror';

    it('No missing', function() {
      const item = helper.getMasterSlave();
      const miss = [];
      sync.missingCheck(item, miss, typeArray, mode);
      expect(miss).to.deep.equal([]);
    });

    it('missing', function() {
      const item = helper.getMasterSlave();
      const res: any = helper.getItem();
      const miss = [];
      item.slaves.pop();
      res.syncType = 'ANILIST';
      res.error = null;
      delete res.diff;
      delete res.totalEp;
      delete res.uid;

      sync.missingCheck(item, miss, typeArray, mode);
      expect(miss).to.deep.equal([res]);
    });

    it('No Master', function() {
      const item = helper.getMasterSlave();
      const res: any = helper.getItem();
      const miss = [];
      item.slaves.pop();
      res.syncType = 'ANILIST';
      res.error = null;
      delete res.diff;
      delete res.totalEp;
      delete res.uid;

      delete item.master;

      sync.missingCheck(item, miss, typeArray, mode);
      expect(miss).to.deep.equal([]);
    });
  });

  describe('mapToArray', function() {
    it('Master', function() {
      const list = {};
      const item = helper.getItem();
      const item2 = helper.getItem();
      item2.apiCacheKey = 3123;
      sync.mapToArray([item, item2], list, true);
      expect(list[item.apiCacheKey].master).to.deep.equal(item);
      expect(list[item.apiCacheKey].slaves).to.deep.equal([]);
      expect(list[3123].master).to.deep.equal(item2);
      expect(list[3123].slaves).to.deep.equal([]);
    });

    it('Slaves', function() {
      const list = {};
      const item = helper.getItem();
      const item2 = helper.getItem();
      item2.apiCacheKey = 3123;
      sync.mapToArray([item], list, true);
      sync.mapToArray([item, item2], list, false);
      sync.mapToArray([item, item2], list, false);
      expect(list[item.apiCacheKey].master).to.deep.equal(item);
      expect(list[item.apiCacheKey].slaves).to.deep.equal([item, item]);
      expect(list[3123].master).to.deep.equal({});
      expect(list[3123].slaves).to.deep.equal([item2, item2]);
    });

    it('No apiCacheKey', function() {
      const list = {};
      const item = helper.getItem();
      const item2 = helper.getItem();
      item2.apiCacheKey = NaN;
      sync.mapToArray([item], list, true);
      sync.mapToArray([item], list, false);
      sync.mapToArray([item2], list, false);
      expect(list[item.apiCacheKey].master).to.deep.equal(item);
      expect(list[item.apiCacheKey].slaves).to.deep.equal([item]);
    });
  });

  describe('getListProvider', function() {
    const providerList = sync.getListProvider({
      tmdb: 'tmdb',
    });
    it('providerType', function() {
      for (const i in providerList) {
        expect(providerList[i].providerType).to.be.oneOf(['TMDB']);
      }
    });
    it('providerSettings', function() {
      for (const i in providerList) {
        expect(providerList[i].providerSettings).to.be.oneOf(['tmdb']);
      }
    });
  });

  describe('retriveLists', function() {
    function getProviderListList() {
      const providerList = sync.getListProvider({
        tmdb: {
          text: 'Init',
          list: null,
          master: false,
        },
      });

      for (const i in providerList) {
        providerList[i].listProvider = providerList[i].providerType;
      }

      return providerList;
    }

    let getListStub = (prov, type) => {
      return new Promise((resolve, reject) => {
        resolve(prov);
      });
    };

    it('TMDB Master', async function() {
      const stub = Api.getStub({
        settings: {
          syncMode: 'TMDB',
          splitTracking: false,
        },
      });
      Api.setStub(stub);

      const providerList = getProviderListList();
      const res = await sync.retriveLists(providerList, 'movie', getListStub);

      expect(res.master).equal('TMDB');
      expect(res.typeArray).to.deep.equal(['TMDB']);
    });
  });
});
