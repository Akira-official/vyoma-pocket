/**
 * Vyoma Pocket — warm, hand-drawn line art: ink strokes over flat clay shapes.
 * Each piece draws itself once when it scrolls into view (see router initArt). Nothing loops.
 * Plain strings so the server can render them too.
 */
(function (root) {
  function ink(d, delay, extra) {
    return '<path class="ink' + (delay ? ' d' + delay : '') + (extra ? ' ' + extra : '') + '" pathLength="1" d="' + d + '"/>';
  }
  function shape(d, cls, delay) {
    return '<path class="' + (cls || 'clay') + (delay ? ' d' + delay : '') + '" d="' + d + '"/>';
  }
  function wrap(viewBox, body, cls, label) {
    return '<svg class="art art--draw ' + (cls || '') + '" viewBox="' + viewBox + '"' +
      (label ? ' role="img" aria-label="' + label + '"' : ' aria-hidden="true"') + ' focusable="false">' + body + '</svg>';
  }

  var ART = {
    // Half sun behind the mascot
    sun: function (cls) {
      var rays = [160, 138, 115, 90, 65, 42, 20].map(function (a, i) {
        var r = a * Math.PI / 180;
        var x1 = (200 + Math.cos(r) * 150).toFixed(1), y1 = (230 - Math.sin(r) * 150).toFixed(1);
        var x2 = (200 + Math.cos(r) * 182).toFixed(1), y2 = (230 - Math.sin(r) * 182).toFixed(1);
        return ink('M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2, (i % 6) + 1);
      }).join('');
      return wrap('0 0 400 240',
        shape('M76 230a124 124 0 0 1 248 0z', 'clay') +
        shape('M120 230a80 80 0 0 1 160 0z', 'clay-2', 1) +
        ink('M76 230a124 124 0 0 1 248 0') +
        ink('M20 230h360', 1) + rays, cls);
    },

    // Phone + laptop + browser window: "one app, every device"
    devices: function (cls) {
      return wrap('0 0 360 260',
        shape('M40 196c-14-62 34-128 112-140s160 30 170 96-44 98-140 100-128 4-142-56z', 'clay') +
        // laptop
        ink('M92 70h168a8 8 0 0 1 8 8v104H84V78a8 8 0 0 1 8-8z', 0, 'paper-fill') +
        ink('M60 182h240l-14 22H74z', 1, 'paper-fill') +
        ink('M156 192h48', 2) +
        // app window inside the laptop
        ink('M104 88h144v80H104z', 2) +
        ink('M104 100h144', 3) +
        ink('M112 94h.01M119 94h.01M126 94h.01', 3) +
        shape('M118 112h40v40h-40z', 'ember-fill', 4) +
        ink('M168 116h64M168 128h52M168 140h60', 4, 'ink-thin') +
        // phone
        ink('M262 112h50a8 8 0 0 1 8 8v96a8 8 0 0 1-8 8h-50a8 8 0 0 1-8-8v-96a8 8 0 0 1 8-8z', 3, 'paper-fill') +
        ink('M280 216h14', 4) +
        shape('M270 128h34v34h-34z', 'ember-fill', 5) +
        ink('M270 172h34M270 182h24', 5, 'ink-thin') +
        // little sync arc between them
        ink('M232 52c18-14 44-14 58 6', 5, 'ember-stroke') +
        ink('M284 50l7 9-10 3', 6, 'ember-stroke') +
        // sprig
        ink('M40 214c4-26 0-48-10-66', 4) +
        ink('M36 178c-14-4-20-14-20-24 12 2 20 10 20 24z', 5) +
        ink('M38 196c12-6 18-16 18-26-10 4-18 12-18 26z', 6),
        cls, 'A laptop and a phone running the same app');
    },

    // House rule 1: does one thing
    pencil: function (cls) {
      return wrap('0 0 80 80',
        shape('M10 52c0-20 16-38 36-38s26 18 24 34-16 24-32 24-28-4-28-20z', 'clay-2') +
        ink('M14 64c14-2 30-2 50 0', 1, 'ember-stroke') +
        ink('M50 14l12 12-28 28-15 3 3-15z', 2, 'paper-fill') +
        ink('M46 18l12 12', 3) +
        ink('M22 42l12 12', 3), cls);
    },
    // House rule 2: nothing phones home
    lock: function (cls) {
      return wrap('0 0 80 80',
        shape('M12 44c-2-18 14-34 32-34s28 16 26 32-14 28-30 28-26-8-28-26z', 'clay-2') +
        ink('M24 36h32a4 4 0 0 1 4 4v24a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4V40a4 4 0 0 1 4-4z', 1, 'paper-fill') +
        ink('M29 36v-8a11 11 0 0 1 22 0v8', 2) +
        ink('M40 48v8', 3, 'ember-stroke') +
        ink('M40 47h.01', 3), cls);
    },
    // House rule 3: works offline, on any device
    offline: function (cls) {
      return wrap('0 0 80 80',
        shape('M14 50c-4-20 10-38 30-38s30 14 28 32-14 26-30 26-24-4-28-20z', 'clay-2') +
        ink('M28 18h24a4 4 0 0 1 4 4v40a4 4 0 0 1-4 4H28a4 4 0 0 1-4-4V22a4 4 0 0 1 4-4z', 1, 'paper-fill') +
        ink('M36 58h8', 2) +
        ink('M31 38a12 12 0 0 1 18 0M35 43a6 6 0 0 1 10 0', 2) +
        ink('M40 48h.01', 3) +
        ink('M26 28l28 22', 4, 'ember-stroke'), cls);
    },
    // Empty shelf for "nothing here" states
    shelf: function (cls) {
      return wrap('0 0 160 130',
        shape('M24 96c-6-34 20-66 58-68s62 22 60 52-26 44-60 44-52-6-58-28z', 'clay') +
        ink('M14 98h132', 1) +
        ink('M26 98v10M134 98v10', 2) +
        ink('M44 98V62h18v36', 2, 'paper-fill') +
        ink('M64 98V70h14v28', 3, 'paper-fill') +
        ink('M98 98c0-14 6-22 16-22s16 8 16 22', 3, 'paper-fill') +
        ink('M130 82c8-2 12 4 10 10s-8 6-12 4', 4) +
        ink('M106 70c-4-6 4-10 0-16M116 68c-4-6 4-10 0-16', 5, 'ember-stroke'),
        cls);
    },
    // Pocket the red panda, cut out from the official pose sheet
    mascot: function (pose, cls, alt) {
      var sizes = { wave: [192, 254], thumbs: [197, 247], phone: [174, 255], cheer: [200, 242], laptop: [194, 231], tablet: [149, 237], think: [172, 235], crossed: [167, 231] };
      var s = sizes[pose] || sizes.wave;
      return '<img class="mascot-pose ' + (cls || '') + '" src="/assets/images/mascot/mascot-' + pose + '.webp" alt="' + (alt || '') + '" width="' + s[0] + '" height="' + s[1] + '" loading="lazy" decoding="async">';
    },
    // Hand-drawn underline for the hero
    underline: function () {
      return '<svg class="underline art art--draw" viewBox="0 0 300 20" preserveAspectRatio="none" aria-hidden="true">' +
        '<path class="ink ember-stroke d3" pathLength="1" style="stroke-width:5" d="M4 13C70 5 150 4 210 9s70 7 86 1"/></svg>';
    }
  };

  root.VyomaArt = ART;
})(typeof window !== 'undefined' ? window : this);
