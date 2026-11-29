/* Grok Games Shorts feed recommendations.
 * All signals stay in localStorage on this device. Nothing is sent off-device.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.FeedRecs = factory();
})(typeof window !== "undefined" ? window : globalThis, function () {
  var STORAGE_KEY = "grokFeedRecs.v1";
  var EXPLORE_RATE = 0.22;
  var SKIP_MS = 2000;

  function emptyBucket() {
    return { watchMs: 0, pctSum: 0, watchN: 0, full: 0, loops: 0, skips: 0 };
  }

  function defaultState() {
    return { cats: {}, channels: {}, updated: 0 };
  }

  function load(storage) {
    storage = storage || (typeof localStorage !== "undefined" ? localStorage : null);
    if (!storage) return defaultState();
    try {
      var raw = storage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      var data = JSON.parse(raw);
      if (!data || typeof data !== "object") return defaultState();
      data.cats = data.cats || {};
      data.channels = data.channels || {};
      return data;
    } catch (e) {
      return defaultState();
    }
  }

  function save(state, storage) {
    storage = storage || (typeof localStorage !== "undefined" ? localStorage : null);
    if (!storage) return;
    state.updated = Date.now();
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  function reset(storage) {
    storage = storage || (typeof localStorage !== "undefined" ? localStorage : null);
    var state = defaultState();
    if (storage) {
      try {
        storage.removeItem(STORAGE_KEY);
      } catch (e) {}
    }
    return state;
  }

  function bucket(map, key) {
    if (!key) return emptyBucket();
    if (!map[key]) map[key] = emptyBucket();
    return map[key];
  }

  function applyEvent(b, ev) {
    var watchMs = ev.watchMs || 0;
    var pct = Math.max(0, Math.min(1, ev.pct || 0));
    b.watchMs += watchMs;
    b.pctSum += pct;
    b.watchN += 1;
    if (ev.full) b.full += 1;
    if (ev.loops) b.loops += ev.loops;
    if (ev.skip) b.skips += 1;
  }

  /**
   * Record a watch signal. ev: {category, channelId, channel, watchMs, pct, full, loops, skip}
   * A quick skip is watchMs < 2000 (and not a full watch).
   */
  function recordEvent(state, ev) {
    ev = ev || {};
    var watchMs = ev.watchMs || 0;
    var pct = ev.pct || 0;
    var skip = ev.skip;
    if (skip == null) skip = watchMs < SKIP_MS && !ev.full && pct < 0.9;
    var payload = {
      watchMs: watchMs,
      pct: pct,
      full: !!ev.full,
      loops: ev.loops || 0,
      skip: !!skip
    };
    if (ev.category) applyEvent(bucket(state.cats, ev.category), payload);
    var chKey = ev.channelId || ev.channel;
    if (chKey) applyEvent(bucket(state.channels, chKey), payload);
    return state;
  }

  function scoreBucket(b) {
    if (!b) return 0;
    var avgPct = b.watchN ? b.pctSum / b.watchN : 0;
    return (
      (b.watchMs / 1000) * 0.05 +
      b.full * 8 +
      b.loops * 10 +
      avgPct * 6 -
      b.skips * 7
    );
  }

  function scoreCategory(state, cat) {
    return scoreBucket(state.cats[cat]);
  }

  function scoreChannel(state, channelId, channel) {
    var b = state.channels[channelId] || state.channels[channel];
    return scoreBucket(b);
  }

  function recencyBonus(published) {
    if (!published) return 0;
    var t = Date.parse(published);
    if (!t) return 0;
    var days = (Date.now() - t) / 86400000;
    if (days < 1) return 1.2;
    if (days < 7) return 0.6;
    if (days < 30) return 0.2;
    return 0;
  }

  function videoScore(state, v) {
    return (
      scoreCategory(state, v.category) +
      scoreChannel(state, v.channelId, v.channel) * 0.45 +
      recencyBonus(v.published)
    );
  }

  function topCategories(state, videos, n) {
    var seen = {};
    videos.forEach(function (v) {
      if (v.category) seen[v.category] = scoreCategory(state, v.category);
    });
    return Object.keys(seen)
      .sort(function (a, b) {
        return seen[b] - seen[a];
      })
      .slice(0, n || 2);
  }

  function weightedPick(items, weightFn, rand) {
    var i, w, total = 0, weights = [];
    for (i = 0; i < items.length; i++) {
      w = Math.max(0.01, weightFn(items[i]));
      weights.push(w);
      total += w;
    }
    var r = (rand || Math.random)() * total;
    var acc = 0;
    for (i = 0; i < items.length; i++) {
      acc += weights[i];
      if (r <= acc) return items[i];
    }
    return items[items.length - 1];
  }

  /**
   * Rank upcoming videos. ~77-80% exploitation by interest score,
   * ~20-25% exploration from other categories so the mix does not get stuck.
   */
  function buildQueue(videos, state, opts) {
    opts = opts || {};
    var rand = opts.rand || Math.random;
    var exploreRate = opts.exploreRate != null ? opts.exploreRate : EXPLORE_RATE;
    var pool = (videos || []).slice();
    var out = [];
    var lastCat = null;
    var lastChannel = null;
    var tops = topCategories(state, pool, 2);
    var hasSignals = false;
    var k;
    for (k in state.cats) {
      if (state.cats[k] && state.cats[k].watchN) hasSignals = true;
    }

    function take(pred) {
      var i, v, fallback = [];
      for (i = 0; i < pool.length; i++) {
        v = pool[i];
        if (pred(v)) return pool.splice(i, 1)[0];
        fallback.push(v);
      }
      return null;
    }

    while (pool.length) {
      var explore = hasSignals && rand() < exploreRate;
      var remaining = pool.slice();
      var candidates;
      if (explore) {
        candidates = remaining.filter(function (v) {
          return tops.indexOf(v.category) === -1;
        });
        if (!candidates.length) candidates = remaining;
      } else {
        candidates = remaining;
      }
      // Avoid the exact same channel twice in a row only when plenty of other
      // high-interest options remain, so a liked creator is not starved.
      var preferred = candidates.filter(function (v) {
        return (v.channelId || v.channel) !== lastChannel;
      });
      if (preferred.length >= 3) candidates = preferred;

      var pick;
      if (!hasSignals) {
        pick = candidates[Math.floor(rand() * candidates.length)];
      } else if (explore) {
        pick = candidates[Math.floor(rand() * candidates.length)];
      } else {
        pick = weightedPick(
          candidates,
          function (v) {
            return Math.exp(Math.max(-8, Math.min(12, videoScore(state, v) / 6)));
          },
          rand
        );
      }
      if (!pick) pick = pool[0];
      var idx = pool.indexOf(pick);
      if (idx >= 0) pool.splice(idx, 1);
      out.push(pick);
      lastCat = pick.category;
      lastChannel = pick.channelId || pick.channel;
    }
    return out;
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    EXPLORE_RATE: EXPLORE_RATE,
    SKIP_MS: SKIP_MS,
    defaultState: defaultState,
    load: load,
    save: save,
    reset: reset,
    recordEvent: recordEvent,
    scoreCategory: scoreCategory,
    scoreChannel: scoreChannel,
    videoScore: videoScore,
    buildQueue: buildQueue
  };
});
