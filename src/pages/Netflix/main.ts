import { pageInterface } from '../pageInterface';
import { ScriptProxy } from '../../utils/scriptProxy';
import { SafeError } from '../../utils/errors';

let seasonData: any;
let episodeData: any;
let nextEpisodeData: any;
let titleName: any;
let titleId: any;
let isMovie = false;

// Define the variable proxy element:
const proxy = new ScriptProxy('Netflix');

async function extractMetadata() {
  const meta: any = await proxy.getData();

  if (!(meta instanceof Object)) {
    throw new Error('Invalid metadata');
  }

  return meta;
}

async function getSeries(page) {
  const meta = await extractMetadata();
  const videoId = utils.urlPart(window.location.href, 4);
  api.request
    .xhr(
      'GET',
      `https://${meta.models.services.data.memberapi.hostname}${meta.models.services.data.memberapi.path[0]}/metadata?movieid=${videoId}`,
    )
    .then(response => {
      const data = JSON.parse(response.responseText);

      if (!data || !data.video) {
        throw new SafeError('no data found');
      }

      titleId = data.video.id;
      titleName = data.video.title;

      isMovie = data.video.type === 'movie' || !data.video.seasons;

      if (!isMovie && data.video.seasons) {
        seasonData = data.video.seasons.find(season => {
          episodeData = season.episodes.find(episode => {
            return episode.id === data.video.currentEpisode;
          });
          return episodeData;
        });
        try {
            nextEpisodeData =
              seasonData.episodes[
                seasonData.episodes.findIndex(episode => {
                  return episode.id === episodeData.id;
                }) + 1
              ];
          } catch (e) {
            nextEpisodeData = undefined;
          }
        } else {
          seasonData = {
            seq: 1,
          };
          episodeData = {
            seq: 1,
          };
          nextEpisodeData = undefined;
        }
      page.handlePage();
      $('html').removeClass('tmdbsync-hide');
    });
}

export const Netflix: pageInterface = {
  name: 'Netflix',
  domain: 'https://www.netflix.com',
  languages: ['Many'],
  type: 'tv',
  isSyncPage(url) {
    return true;
  },
  sync: {
    getTitle(url) {
      if (isMovie) return titleName;
      if (seasonData.seq > 1) {
        return `${titleName} season ${seasonData.seq}`;
      }
      return titleName;
    },
    getIdentifier(url) {
      if (isMovie) return String(titleId);
      return `${titleId}?s=${seasonData.seq}`;
    },
    getOverviewUrl(url) {
      return `${Netflix.domain}/title/${titleId}`;
    },
    getEpisode(url) {
      if (isMovie) return 1;
      return episodeData.seq;
    },
    nextEpUrl(url) {
      if (nextEpisodeData) {
        return `${Netflix.domain}/watch/${nextEpisodeData.id}`;
      }
      return '';
    },
  },
  async init(page) {
    api.storage.addStyle(
      require('!to-string-loader!css-loader!less-loader!./style.less').toString(),
    );

    await proxy.injectScript();

    j.$(document).ready(function () {
      ready();
    });
    utils.urlChangeDetect(function () {
      ready();
    });

    function ready() {
      page.reset();
      $('html').addClass('tmdbsync-hide');
      if (utils.urlPart(window.location.href, 3) === 'watch') {
        utils.waitUntilTrue(
          function () {
            return j.$('[data-videoid]').length;
          },
          function () {
            getSeries(page);
          },
        );
      }
    }
  },
};
