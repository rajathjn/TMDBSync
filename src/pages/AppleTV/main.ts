import { pageInterface } from '../pageInterface';

let titleName = '';
let titleId = '';
let episode = 0;
let season = 0;
let isMovie = false;

export const AppleTV: pageInterface = {
  name: 'AppleTV',
  domain: 'https://tv.apple.com',
  languages: ['Many'],
  type: 'tv',
  isSyncPage(url) {
    return /\/episode\/|\/movie\//.test(url) && j.$('video').length > 0;
  },
  isOverviewPage(url) {
    return /\/show\/|\/movie\//.test(url);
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
      return `${AppleTV.domain}/show/${titleId}`;
    },
    getEpisode(url) {
      if (isMovie) return 1;
      return episode;
    },
  },
  overview: {
    getTitle(url) {
      return (
        j.$('[data-testid="show-title"]').first().text().trim() ||
        j.$('h1').first().text().trim() ||
        titleName
      );
    },
    getIdentifier(url) {
      const match = url.match(/\/(?:show|movie)\/([^/?#]+)/);
      return match ? match[1] : titleId;
    },
    uiSelector(selector) {
      j.$('h1').first().after(j.html(selector));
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
      if (/\/episode\/|\/movie\//.test(window.location.href)) {
        utils.waitUntilTrue(
          () => Boolean(j.$('h1').length || j.$('[data-testid="show-title"]').length),
          () => {
            extractInfo();
            page.handlePage();
          },
        );
      } else if (AppleTV.isOverviewPage!(window.location.href)) {
        utils.waitUntilTrue(
          () => Boolean(j.$('h1').length),
          () => {
            extractInfo();
            page.handlePage();
          },
        );
      }
    }

    function extractInfo() {
      const url = window.location.href;
      isMovie = /\/movie\//.test(url);

      titleName =
        j.$('[data-testid="show-title"]').first().text().trim() ||
        j.$('h1').first().text().trim() ||
        '';

      const idMatch = url.match(/\/(?:show|movie|episode)\/([^/?#]+)/);
      titleId = idMatch ? idMatch[1] : '';

      const epMeta = j.$('[class*="episode-number"]').first().text().trim();
      const epMatch = epMeta.match(/S(\d+)\s*E(\d+)/i);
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
