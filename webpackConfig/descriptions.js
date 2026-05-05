const path = require('path');
const extra = require('fs-extra');
const fs = require('fs');
const pagesMain = require('./utils/pagesMain');

const allPages = {
  ...pagesMain.pages(),
}

const pages = Object.values(allPages);

pages.sort(function(a, b) {
  const textA = a.name.toUpperCase();
  const textB = b.name.toUpperCase();
  return textA < textB ? -1 : textA > textB ? 1 : 0;
});

createTable();
function createTable() {
  let movieHtml = '';
  let tvHtml = '';

  for (let page in pages) {
    page = pages[page];

    if (typeof page.domain === 'object') page.domain = page.domain[0];

    const htmlContent = `<tr>
    <td><a href="${page.domain}">${
      page.name
    }</a></td>
    <td>${page.languages.join(', ')}</td>
    ${rowCondition(typeof page.overview !== 'undefined')}
    ${rowCondition(typeof page.sync.nextEpUrl !== 'undefined')}
    ${rowCondition(typeof page.database !== 'undefined')}
    ${rowCondition(typeof page.overview !== 'undefined' && typeof page.overview.list !== 'undefined')}
  </tr>`;

    if (page.type === 'movie') movieHtml += htmlContent;
    else tvHtml += htmlContent;
  }

  const html = `
  <h1>Movies</h1>
  <table>
    <thead>
      <tr>
        <th>Page</th>
        <th>Languages</th>
        <th>Overview Page</th>
        <th>Next Episode</th>
        <th>Database Support</th>
        <th>Episode Highlight</th>
      </tr>
    </thead>
    <tbody>
      ${movieHtml}
    </tbody>
  </table>
  <h1>TV Shows</h1>
  <table>
    <thead>
      <tr>
        <th>Page</th>
        <th>Languages</th>
        <th>Overview Page</th>
        <th>Next Episode</th>
        <th>Database Support</th>
        <th>Episode Highlight</th>
      </tr>
    </thead>
    <tbody>
      ${tvHtml}
    </tbody>
  </table>
  `;

  fs.writeFile(path.join(__dirname, '../pages.md'), html, err => {
    if (err) {
      console.error(err);
      process.exit(1);
    }
  });

  function rowCondition(con) {
    if (con) return '<td>:heavy_check_mark:</td>';
    return '<td>:x:</td>';
  }
}

readMe();
function readMe() {
  const pageList = Object.values(pages);

  const movies = [];
  const tvShows = [];
  const medias = [
    '<a href="http://app.emby.media">Emby</a>',
    '<a href="http://app.plex.tv">Plex</a>',
    '<a href="https://jellyfin.org/">Jellyfin</a>',
  ];

  for (var page in pageList) {
    page = pageList[page];

    if (typeof page.domain === 'object') page.domain = page.domain[0];

    const str = `<a href="${page.domain}">${page.name}</a>`;

    if (page.name === 'Emby' || page.name === 'Plex' || page.name === 'Jellyfin') {
      continue;
    }

    if (page.type === 'movie') {
      movies.push(str);
    } else {
      tvShows.push(str);
    }
  }

  let html = `
  <table>
    <thead>
      <tr>
        <th>Movies</th>
        <th>TV Shows</th>
        <th>Media Server</th>
      </tr>
    </thead>
    <tbody>
      `;
  const maxLen = Math.max(movies.length, tvShows.length, medias.length);
  for (let i = 0; i < maxLen; i++) {
    const movie = movies[i] || '';
    const tv = tvShows[i] || '';
    const media = medias[i] || '';

    html += `<tr>
                <td>${movie}</td>
                <td>${tv}</td>
                <td>${media}</td>
              </tr>`;
  }
  html += `
    </tbody>
  </table>
  `;

  const descFile = path.join(__dirname, '../README.md');
  fs.readFile(descFile, 'utf8', function(err, data) {
    if (err) {
      return console.log(err);
    }
    const result = data.replace(/<!--pages-->((.|\n|\r)*)<!--\/pages-->/g, `<!--pages-->${html}<!--/pages-->`);

    fs.writeFile(descFile, result, 'utf8', function(err) {
      if (err) return console.log(err);
    });
  });
}

createJson();
function createJson() {
  const pageList = Object.values(allPages);
  const res = [];
  for (var page in pageList) {
    page = pageList[page];

    if (typeof page.domain === 'object') page.domain = page.domain[0];
    res.push({
      domain: page.domain,
      type: page.type,
      name: page.name,
    });
  }

  const descFile = path.join(__dirname, '../src/pages/list.json');
  fs.writeFile(descFile, JSON.stringify(res, null, 2), 'utf8', function(err) {
    if (err) return console.log(err);
  });
}
