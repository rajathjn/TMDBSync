import { pageInterface } from '../pageInterface';

let titleName = '';
let titleId = '';
let episode = 0;
let season = 0;
let isMovie = false;

export const AmazonPrime: pageInterface = {
  name: 'AmazonPrime',
  domain: ['https://www.primevideo.com', 'https://www.amazon.com'],
  languages: ['Many'],
  type: 'tv',
  isSyncPage(url) {
    return /\/watch\/|\/video\/detail\/|\/gp\/video\/detail\//.test(url);
  },
  isOverviewPage(url) {
    return /\/detail\//.test(url) && !/\/watch\//.test(url);
  },
  sync: {
    getTitle(url) {
      if (isMovie) return titleName;
      if (season > 1) return `${titleName} Season ${season}`;
      return titleName;
    },
    getIdentifier(url) {
      if (isMovie) return titleId;
      return `${titleId}?s=${season}`;
    },
    getOverviewUrl(url) {
      return `${window.location.origin}/detail/${titleId}`;
    },
    getEpisode(url) {
      if (isMovie) return 1;
      return episode;
    },
  },
  overview: {
    getTitle(url) {
      return j.$('[data-automation-id="title"]').first().text().trim() || titleName;
    },
    getIdentifier(url) {
      const asin = utils.urlPart(url, 4) || utils.urlPart(url, 5);
      return asin || titleId;
    },
    uiSelector(selector) {
      j.$('[data-automation-id="title"]').first().after(j.html(selector));
    },
  },
  init(page) {
    api.storage.addStyle(
      require('!to-string-loader!css-loader!less-loader!./style.less').toString(),
    );

    let lastUrl = '';
    utils.urlChangeDetect(function () {
      if (window.location.href !== lastUrl) {
        lastUrl = window.location.href;
        page.reset();
        check();
      }
    });

    j.$(document).ready(function () {
      check();
    });

    function check() {
      if (AmazonPrime.isSyncPage(window.location.href)) {
        utils.waitUntilTrue(
          () => {
            return Boolean(
              j.$('[data-automation-id="title"]').length ||
                j.$('.atvwebplayersdk-title-text').length,
            );
          },
          () => {
            extractInfo();
            page.handlePage();
          },
        );
      } else if (AmazonPrime.isOverviewPage!(window.location.href)) {
        utils.waitUntilTrue(
          () => Boolean(j.$('[data-automation-id="title"]').length),
          () => {
            extractInfo();
            page.handlePage();
          },
        );
      }
    }

    function extractInfo() {
      const playerTitle = j.$('.atvwebplayersdk-title-text').text().trim();
      const pageTitle = j.$('[data-automation-id="title"]').first().text().trim();
      titleName = playerTitle || pageTitle || '';

      const subtitleText = j.$('.atvwebplayersdk-subtitle-text').text().trim();
      const epMatch = subtitleText.match(/S(\d+)\s*E(\d+)/i);
      if (epMatch) {
        season = parseInt(epMatch[1]);
        episode = parseInt(epMatch[2]);
        isMovie = false;
      } else {
        season = 1;
        episode = 1;
        isMovie = true;
      }

      const urlMatch = window.location.href.match(
        /\/(?:watch|detail|dp)\/([A-Z0-9]+)/i,
      );
      titleId = urlMatch ? urlMatch[1] : '';
    }
  },
};
