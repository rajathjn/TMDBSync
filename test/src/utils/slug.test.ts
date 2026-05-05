import { expect } from "chai";
import { Path, pathToUrl, urlToSlug } from "../../../src/utils/slugs";

const testCases = [
  {
    input: 'https://www.themoviedb.org/movie/19815-no-game-no-life',
    expect: {
      path: {
        type: 'movie',
        slug: '19815',
      },
      url: 'https://www.themoviedb.org/movie/19815-no-game-no-life',
    },
    expectedUrl: 'https://www.themoviedb.org/movie/19815',
  },
  {
    input: 'https://www.themoviedb.org/tv/46260-naruto',
    expect: {
      path: {
        type: 'tv',
        slug: '46260',
      },
      url: 'https://www.themoviedb.org/tv/46260-naruto',
    },
    expectedUrl: 'https://www.themoviedb.org/tv/46260',
  },
  {
    input: 'https://www.themoviedb.org/movie/19815',
    expect: {
      path: {
        type: 'movie',
        slug: '19815',
      },
      url: 'https://www.themoviedb.org/movie/19815',
    },
    expectedUrl: 'https://www.themoviedb.org/movie/19815',
  },
  {
    input: 'https://www.themoviedb.org/tv/46260',
    expect: {
      path: {
        type: 'tv',
        slug: '46260',
      },
      url: 'https://www.themoviedb.org/tv/46260',
    },
    expectedUrl: 'https://www.themoviedb.org/tv/46260',
  },
  {
    input: 'https://www.themoviedb.org/settings/api',
    expect: {
      url: 'https://www.themoviedb.org/settings/api',
    },
  },
  {
    input: 'https://themoviedb.org/movie/550/fight-club',
    expect: {
      path: {
        type: 'movie',
        slug: '550',
      },
      url: 'https://themoviedb.org/movie/550/fight-club',
    },
    expectedUrl: 'https://www.themoviedb.org/movie/550',
  },
  {
    input: 'tmdb:movie/19815',
    expect: {
      path: {
        type: 'movie',
        slug: '19815',
      },
      url: 'tmdb:movie/19815',
    },
    expectedUrl: 'https://www.themoviedb.org/movie/19815',
  },
  {
    input: 'tmdb:tv/46260',
    expect: {
      path: {
        type: 'tv',
        slug: '46260',
      },
      url: 'tmdb:tv/46260',
    },
    expectedUrl: 'https://www.themoviedb.org/tv/46260',
  },
  {
    input: 'https://www.google.com/search?q=movies',
    expect: {
      url: 'https://www.google.com/search?q=movies',
    },
  },
];

describe('Slugs', function() {
  describe('Create', function() {
    testCases.forEach(el => {
      it(el.input, function() {
        expect(urlToSlug(el.input)).to.deep.equal(el.expect);
      })
    })
  });
  describe('Resolve', function() {
    testCases.forEach(el => {
      if (el.expectedUrl) {
        it(el.input, function () {
          expect(pathToUrl(el.expect.path as Path)).to.equal(el.expectedUrl);
        });
      }
    })
  });
});
