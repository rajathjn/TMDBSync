# TMDBSync

**TMDBSync** is a browser extension that automatically tracks movies and TV shows you watch on streaming sites and syncs your progress with [TMDB](https://www.themoviedb.org/) (The Movie Database).

## Features

- **Automatic Tracking** - Detects what you are watching and syncs episode/movie progress to your TMDB account
- **Streaming Site Support** - Works across major streaming platforms
- **Watchlist Management** - Manage your TMDB watchlist directly from the extension popup
- **Rating Prompts** - Get prompted to rate content after watching

## Supported Streaming Sites

| Platform | Status |
|----------|--------|
| Netflix | Supported |
| Amazon Prime Video | Supported |
| Disney+ | Supported |
| Hulu | Supported |
| HBO Max | Supported |
| Apple TV+ | Supported |
| JioHotstar | Supported |
| YouTube | Supported |
| Plex | Supported |
| Emby | Supported |
| Jellyfin | Supported |

## Installation

### Chrome Web Store
Coming soon.

### Manual Installation
1. Clone the repository
2. Run `npm install`
3. Run `npm run build`
4. Go to `chrome://extensions/`
5. Enable Developer mode
6. Click Load unpacked and select the `dist/webextension` directory

## Development

```bash
npm install
npm run build
```

## License

This project is licensed under the GPL-3.0 License.
