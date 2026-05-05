import { pageInterface } from '../pageInterface';

let titleName = '';
let titleId = '';
let episode = 0;
let season = 0;
let isMovie = false;

export const JioHotstar: pageInterface = {
  name: 'JioHotstar',
  domain: ['https://www.hotstar.com', 'https://www.jiohotstar.com'],
  languages: ['English', 'Hindi', 'Tamil', 'Telugu', 'Malayalam', 'Kannada', 'Bengali', 'Marathi'],
  type: 'tv',
  isSyncPage(url) {
    return /\/watch\//.test(url);
  },
  isOverviewPage(url) {
    return (/\/tv\/|\/movies\//.test(url)) && !/\/watch\//.test(url);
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
      return window.location.href.replace(/\/watch\/.*/, '');
    },
    getEpisode(url) {
      if (isMovie) return 1;
      return episode;
    },
  },
  overview: {
    getTitle(url) {
      return j.$('h1[class*="title"]').first().text().trim() || titleName;
    },
    getIdentifier(url) {
      const match = url.match(/\/(\d+)(?:\?|$|\/)/);
      return match ? match[1] : titleId;
    },
    uiSelector(selector) {
      j.$('h1[class*="title"]').first().after(j.html(selector));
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
      if (JioHotstar.isSyncPage(window.location.href)) {
        utils.waitUntilTrue(
          () => Boolean(j.$('h1, [class*="title"]').length),
          () => {
            extractInfo();
            page.handlePage();
          },
        );
      } else if (JioHotstar.isOverviewPage!(window.location.href)) {
        utils.waitUntilTrue(
          () => Boolean(j.$('h1[class*="title"]').length),
          () => {
            extractInfo();
            page.handlePage();
          },
        );
      }
    }

    function extractInfo() {
      const url = window.location.href;
      isMovie = /\/movies\//.test(url);

      titleName =
        j.$('h1[class*="title"]').first().text().trim() ||
        j.$('[class*="player-title"]').first().text().trim() ||
        '';

      const idMatch = url.match(/\/(\d+)(?:\?|$|\/)/);
      titleId = idMatch ? idMatch[1] : '';

      const metaText = j.$('[class*="meta-info"], [class*="episode-info"]').first().text().trim();
      const epMatch = metaText.match(/(?:S|Season\s*)(\d+)\s*(?:E|Ep\.?\s*)(\d+)/i);
      if (epMatch && !isMovie) {
        season = parseInt(epMatch[1]);
        episode = parseInt(epMatch[2]);
      } else {
        season = 1;
        episode = isMovie ? 1 : 0;
      }
    }
  },
};
