import { pageInterface } from '../pageInterface';

let titleName = '';
let titleId = '';
let episode = 0;
let season = 0;
let isMovie = false;

export const Max: pageInterface = {
  name: 'Max',
  domain: 'https://play.max.com',
  languages: ['English', 'Spanish', 'Portuguese'],
  type: 'tv',
  isSyncPage(url) {
    return /\/video\/watch\/|\/player\//.test(url);
  },
  isOverviewPage(url) {
    return /\/show\/|\/movie\/|\/series\//.test(url) && !/\/video\/watch\/|\/player\//.test(url);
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
      return `${Max.domain}/show/${titleId}`;
    },
    getEpisode(url) {
      if (isMovie) return 1;
      return episode;
    },
  },
  overview: {
    getTitle(url) {
      return j.$('[class*="StyledTitle"]').first().text().trim() || j.$('h1, h2').first().text().trim() || titleName;
    },
    getIdentifier(url) {
      const match = url.match(/\/(?:show|movie|series)\/([^/?#]+)/);
      return match ? match[1] : titleId;
    },
    uiSelector(selector) {
      j.$('[class*="StyledTitle"]').first().after(j.html(selector));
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
      if (Max.isSyncPage(window.location.href)) {
        utils.waitUntilTrue(
          () => {
            return Boolean(
              j.$('[class*="PlayerMetadata"]').length || j.$('h1, h2').length,
            );
          },
          () => {
            extractInfo();
            page.handlePage();
          },
        );
      } else if (Max.isOverviewPage!(window.location.href)) {
        utils.waitUntilTrue(
          () => Boolean(j.$('[class*="StyledTitle"]').length || j.$('h1, h2').length),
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
        j.$('[class*="PlayerMetadata"] [class*="title"]').first().text().trim() ||
        j.$('[class*="StyledTitle"]').first().text().trim() ||
        j.$('h1, h2').first().text().trim() ||
        '';

      const idMatch = url.match(
        /\/(?:show|movie|series|video\/watch|player)\/([^/?#]+)/,
      );
      titleId = idMatch ? idMatch[1] : '';

      const metaText =
        j.$('[class*="PlayerMetadata"] [class*="subtitle"]').first().text().trim() ||
        j.$('[class*="EpisodeInfo"]').first().text().trim();
      const epMatch = metaText.match(/S(\d+)\s*E(\d+)/i);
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
