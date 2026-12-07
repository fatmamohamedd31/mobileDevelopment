import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_VIDEOS, buildSearchUrl, decodeEntities, parseSearchResults, watchUrl } from '../src/utils/youtube';

const item = (id: string, title = 'A title', channel = 'A channel') => ({
  id: { videoId: id },
  snippet: { title, channelTitle: channel, thumbnails: { medium: { url: `https://img/${id}.jpg` } } },
});

test('E2 – YouTube search results are parsed, cleaned and capped', () => {
  const videos = parseSearchResults({ items: [item('a', 'Tom &amp; Jerry &#39;s'), { id: {}, snippet: {} }, item('b'), item('c'), item('d')] });
  assert.equal(videos.length, MAX_VIDEOS); // malformed item skipped, list capped at 3
  assert.equal(videos[0].title, "Tom & Jerry 's");
  assert.equal(videos[0].thumbnail, 'https://img/a.jpg');
  assert.deepEqual(parseSearchResults(null), []);
  assert.deepEqual(parseSearchResults({ items: 'nope' }), []);
});

test('E2 – YouTube request URL is safe-search, short, embeddable and encoded', () => {
  const url = buildSearchUrl('breathing & calm', 'KEY 1');
  assert.match(url, /safeSearch=strict/);
  assert.match(url, /videoDuration=short/);
  assert.match(url, /q=breathing%20%26%20calm/);
  assert.match(url, /key=KEY%201/);
  assert.equal(watchUrl('abc'), 'https://www.youtube.com/watch?v=abc');
  assert.equal(decodeEntities('&lt;b&gt; &quot;x&quot;'), '<b> "x"');
});
