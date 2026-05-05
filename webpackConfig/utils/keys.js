const mode = process.env.CI_MODE || 'default';

module.exports = {
  getKeys() {
    let tmdbKey = '';

    if (mode === 'travis') {
      if (!process.env.TMDB_API_KEY) {
        throw new Error('TMDB_API_KEY is not set');
      }

      tmdbKey = process.env.TMDB_API_KEY;
    }

    return {
      tmdb: {
        key: tmdbKey,
      },
    }
  }
};
