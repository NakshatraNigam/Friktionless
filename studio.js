(function () {
  var STORAGE_GRADE = 'friktionless_grade';
  var STORAGE_SECRETS = 'friktionless_secrets';
  var GRADES = [
    { id: 'ink', label: 'LUT: Ink' },
    { id: 'sepia', label: 'LUT: 16mm' },
    { id: 'nocturne', label: 'LUT: Nocturne' },
    { id: 'acid', label: 'LUT: Acid Print' }
  ];
  var TOTAL_SECRETS = 5;
  var QUIPS = [
    'Cut on the action. Never on hesitation.',
    'Sound is half the picture.',
    'Keep the pace honest.',
    'Ship clean, then refine.',
    'A quiet frame says more than noise.'
  ];
  var REEL_COMMENTS = [
    'Pacing on the hook is razor sharp.',
    'Audio bed sits right in the pocket.',
    'Grade looks straight off 16mm.',
    'Clean cut, zero wasted frames.'
  ];

  var SPARK_SVG = '<svg viewBox="0 0 32 32" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M16 3 L17.3 12.7 L23.5 8.5 L19.3 14.7 L29 16 L19.3 17.3 L23.5 23.5 L17.3 19.3 L16 29 L14.7 19.3 L8.5 23.5 L12.7 17.3 L3 16 L12.7 14.7 L8.5 8.5 L14.7 12.7 Z"/></svg>';
  var PLAY_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M7 5v14l12-7z"/></svg>';
  var PAUSE_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
  var REPLAY_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>';

  var audioCtx = null;
  var takeNumber = 1;
  var toastTimer = null;

  function getAudioCtx() {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(function () {});
    return audioCtx;
  }

  function playClapSound() {
    var ctx = getAudioCtx();
    if (!ctx) return;
    var now = ctx.currentTime;
    var bufferSize = Math.floor(ctx.sampleRate * 0.09);
    var buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.015));
    }
    var src = ctx.createBufferSource();
    src.buffer = buffer;
    var filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1450, now);
    filter.Q.setValueAtTime(1.8, now);
    var gain = ctx.createGain();
    gain.gain.setValueAtTime(0.42, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  function playSynthPad(kind) {
    var ctx = getAudioCtx();
    if (!ctx) return;
    var now = ctx.currentTime;
    if (kind === 'kick') {
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
      g.gain.setValueAtTime(0.55, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (kind === 'snare') {
      playClapSound();
      var sOsc = ctx.createOscillator();
      var sGain = ctx.createGain();
      sOsc.type = 'triangle';
      sOsc.frequency.setValueAtTime(210, now);
      sOsc.frequency.exponentialRampToValueAtTime(110, now + 0.08);
      sGain.gain.setValueAtTime(0.25, now);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      sOsc.connect(sGain);
      sGain.connect(ctx.destination);
      sOsc.start(now);
      sOsc.stop(now + 0.11);
    } else if (kind === 'rim') {
      var rOsc = ctx.createOscillator();
      var rGain = ctx.createGain();
      rOsc.type = 'square';
      rOsc.frequency.setValueAtTime(840, now);
      rGain.gain.setValueAtTime(0.16, now);
      rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      rOsc.connect(rGain);
      rGain.connect(ctx.destination);
      rOsc.start(now);
      rOsc.stop(now + 0.05);
    } else if (kind === 'chord') {
      [220, 277.18, 329.63, 415.3].forEach(function (freq) {
        var cOsc = ctx.createOscillator();
        var cGain = ctx.createGain();
        cOsc.type = 'triangle';
        cOsc.frequency.setValueAtTime(freq, now);
        cGain.gain.setValueAtTime(0.08, now);
        cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
        cOsc.connect(cGain);
        cGain.connect(ctx.destination);
        cOsc.start(now);
        cOsc.stop(now + 0.66);
      });
    }
  }

  function getSecrets() {
    try {
      var raw = localStorage.getItem(STORAGE_SECRETS);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function unlockSecret(id, message) {
    var list = getSecrets();
    var isNew = list.indexOf(id) === -1;
    if (isNew) {
      list.push(id);
      try { localStorage.setItem(STORAGE_SECRETS, JSON.stringify(list)); } catch (e) {}
      updateSecretsUI();
      showToast('Secret ' + list.length + '/' + TOTAL_SECRETS + ': ' + message);
    } else if (message) {
      showToast(message);
    }
  }

  function updateSecretsUI() {
    var count = getSecrets().length;
    document.querySelectorAll('[data-secrets-count]').forEach(function (el) {
      el.textContent = 'Secrets: ' + count + '/' + TOTAL_SECRETS;
    });
  }

  function showToast(text) {
    var toast = document.getElementById('studio-toast');
    if (!toast) return;
    toast.textContent = text;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.remove('is-visible');
    }, 3200);
  }

  function burstStars(x, y, count) {
    var total = count || 10;
    for (var i = 0; i < total; i++) {
      var star = document.createElement('span');
      star.className = 'star-burst';
      star.innerHTML = SPARK_SVG;
      star.style.left = (x + (Math.random() - 0.5) * 180) + 'px';
      star.style.top = (y + (Math.random() - 0.5) * 80) + 'px';
      star.style.animationDelay = (Math.random() * 0.18) + 's';
      document.body.appendChild(star);
      setTimeout(function (node) {
        if (node.parentNode) node.parentNode.removeChild(node);
      }, 1600, star);
    }
  }

  function applyGrade(gradeId, announce) {
    var found = GRADES.find(function (g) { return g.id === gradeId; }) || GRADES[0];
    if (found.id === 'ink') {
      document.documentElement.removeAttribute('data-grade');
    } else {
      document.documentElement.setAttribute('data-grade', found.id);
    }
    try { localStorage.setItem(STORAGE_GRADE, found.id); } catch (e) {}
    document.querySelectorAll('[data-lut-label]').forEach(function (btn) {
      btn.textContent = found.label;
    });
    if (announce) {
      if (found.id !== 'ink') {
        unlockSecret('lut', 'Color grade switched to ' + found.label);
      } else {
        showToast('Color grade reset to ' + found.label);
      }
    }
  }

  function cycleGrade() {
    var current = document.documentElement.getAttribute('data-grade') || 'ink';
    var idx = GRADES.findIndex(function (g) { return g.id === current; });
    var next = GRADES[(idx + 1) % GRADES.length];
    applyGrade(next.id, true);
  }

  function toggleViewfinder() {
    var active = document.documentElement.classList.toggle('has-viewfinder');
    document.querySelectorAll('[data-vf-toggle]').forEach(function (btn) {
      btn.classList.toggle('is-on', active);
    });
    if (active) {
      unlockSecret('viewfinder', 'Director viewfinder active (press V to exit)');
    } else {
      showToast('Viewfinder guides hidden');
    }
  }

  function openSlate() {
    var slate = document.getElementById('slate-modal');
    if (!slate) return;
    takeNumber += 1;
    var takeEl = slate.querySelector('[data-slate-take]');
    var pageEl = slate.querySelector('[data-slate-scene]');
    if (takeEl) takeEl.textContent = String(takeNumber).padStart(2, '0');
    if (pageEl) pageEl.textContent = (document.title.split('—')[0] || 'STUDIO').trim().toUpperCase();
    slate.classList.add('is-open');
    playClapSound();
    unlockSecret('slate', 'Clapperboard snapped — Scene ' + pageEl.textContent + ', Take ' + takeNumber);
    clearTimeout(slate._hideTimer);
    slate._hideTimer = setTimeout(function () {
      slate.classList.remove('is-open');
    }, 3400);
  }

  function injectHUD() {
    if (!document.getElementById('viewfinder-hud')) {
      var hud = document.createElement('div');
      hud.id = 'viewfinder-hud';
      hud.className = 'viewfinder-hud';
      hud.innerHTML =
        '<div class="vf-thirds"></div>' +
        '<div class="vf-cross"></div>' +
        '<span class="vf-readout" id="vf-readout">24.00 FPS · 1/48 · REC</span>' +
        '<span class="vf-lens">35MM ANAMORPHIC · INDIA</span>';
      document.body.appendChild(hud);
    }

    if (!document.getElementById('slate-modal')) {
      var slate = document.createElement('div');
      slate.id = 'slate-modal';
      slate.className = 'slate-modal';
      slate.setAttribute('role', 'status');
      slate.innerHTML =
        '<div class="slate-stripes"></div>' +
        '<div class="slate-body">' +
        '<div><strong>PROD:</strong> FRIKTIONLESS STUDIO</div>' +
        '<div class="slate-grid">' +
        '<div><span>SCENE</span><br><strong data-slate-scene>HOME</strong></div>' +
        '<div><span>TAKE</span><br><strong data-slate-take>01</strong></div>' +
        '<div><span>CAM</span><br><strong>A · 24FPS</strong></div>' +
        '<div><span>DIR</span><br><strong>CREW</strong></div>' +
        '</div></div>';
      slate.addEventListener('click', function () {
        slate.classList.remove('is-open');
      });
      document.body.appendChild(slate);
    }

    if (!document.getElementById('studio-toast')) {
      var toast = document.createElement('div');
      toast.id = 'studio-toast';
      toast.className = 'studio-toast';
      toast.setAttribute('aria-live', 'polite');
      document.body.appendChild(toast);
    }
  }

  function initNavigation() {
    var file = location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.navlinks a, .drawer-links a').forEach(function (link) {
      var href = link.getAttribute('href');
      if (href === file) link.classList.add('is-active');
    });

    var toggle = document.querySelector('[data-menu-toggle]');
    var drawer = document.getElementById('mobile-drawer');
    var closeBtn = document.querySelector('[data-drawer-close]');
    if (toggle && drawer) {
      function setDrawer(open) {
        drawer.classList.toggle('is-open', open);
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        document.body.style.overflow = open ? 'hidden' : '';
      }
      toggle.addEventListener('click', function () { setDrawer(true); });
      if (closeBtn) closeBtn.addEventListener('click', function () { setDrawer(false); });
      drawer.querySelectorAll('a').forEach(function (a) {
        a.addEventListener('click', function () { setDrawer(false); });
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && drawer.classList.contains('is-open')) setDrawer(false);
      });
    }

    var clockEl = document.querySelector('[data-studio-clock]');
    if (clockEl) {
      function tickClock() {
        try {
          var str = new Intl.DateTimeFormat('en-IN', {
            timeZone: 'Asia/Kolkata',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false
          }).format(new Date());
          clockEl.textContent = 'IST ' + str;
        } catch (e) {
          clockEl.textContent = 'STUDIO LIVE';
        }
      }
      tickClock();
      setInterval(tickClock, 1000);
    }

    // Triple-tap brand emblem for Clapperboard Slate
    document.querySelectorAll('.brand-mark').forEach(function (brandStar) {
      var clicks = 0;
      var resetTimer = null;
      brandStar.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        clicks += 1;
        clearTimeout(resetTimer);
        if (clicks >= 3) {
          clicks = 0;
          openSlate();
          return;
        }
        resetTimer = setTimeout(function () {
          var count = clicks;
          clicks = 0;
          if (count === 1 && file !== 'index.html') {
            location.href = 'index.html';
          }
        }, 340);
      });
    });
  }

  function initMediaManager() {
    function pauseOthers(activeEl) {
      document.querySelectorAll('video, audio').forEach(function (el) {
        if (el !== activeEl && !el.paused) el.pause();
      });
    }
    document.querySelectorAll('video, audio').forEach(function (media) {
      media.addEventListener('play', function () { pauseOthers(media); });
    });
  }

  function initReels() {
    document.querySelectorAll('.reel-video').forEach(function (frame) {
      var video = frame.querySelector('video');
      var button = frame.querySelector('.reel-play');
      if (!video || !button) return;

      function togglePlay() {
        if (video.paused) video.play().catch(function () {});
        else video.pause();
      }
      button.addEventListener('click', togglePlay);
      video.addEventListener('click', togglePlay);
      video.addEventListener('play', function () {
        frame.classList.add('is-playing');
        button.innerHTML = PAUSE_SVG;
        button.setAttribute('aria-label', 'Pause reel');
      });
      video.addEventListener('pause', function () {
        frame.classList.remove('is-playing');
        button.innerHTML = PLAY_SVG;
        button.setAttribute('aria-label', 'Play reel');
      });
      video.addEventListener('ended', function () {
        frame.classList.remove('is-playing');
        button.innerHTML = REPLAY_SVG;
        button.setAttribute('aria-label', 'Replay reel');
      });
    });

    document.querySelectorAll('[data-reel-like]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var liked = btn.classList.toggle('is-liked');
        var label = btn.querySelector('small');
        var base = parseInt(btn.getAttribute('data-base') || '128', 10);
        if (label) label.textContent = liked ? String(base + 1) : String(base);
        var rect = btn.getBoundingClientRect();
        if (liked) burstStars(rect.left, rect.top, 4);
      });
    });

    document.querySelectorAll('[data-reel-comment]').forEach(function (btn, idx) {
      btn.addEventListener('click', function () {
        showToast('Crew note: "' + REEL_COMMENTS[idx % REEL_COMMENTS.length] + '"');
      });
    });

    document.querySelectorAll('[data-reel-share]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (navigator.share) {
          navigator.share({ title: 'Friktionless — Work', url: location.href }).catch(function () {});
        } else if (navigator.clipboard) {
          navigator.clipboard.writeText(location.href).then(function () {
            showToast('Work link copied to clipboard');
          }).catch(function () { showToast('Share link: work.html'); });
        }
      });
    });

    document.querySelectorAll('.reel-follow').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var following = btn.classList.toggle('is-following');
        btn.textContent = following ? 'Following' : 'Follow';
      });
    });
  }

  function formatTime(sec) {
    if (!isFinite(sec) || sec < 0) return '00:00';
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  function initAudioDecks() {
    var cards = document.querySelectorAll('.audio-card');
    if (!cards.length) return;

    cards.forEach(function (card, cardIdx) {
      var audio = card.querySelector('audio');
      if (!audio) return;

      var barCount = 28;
      var barsHtml = '';
      for (var i = 0; i < barCount; i++) {
        var h = 28 + Math.round(Math.abs(Math.sin((i + 1) * (cardIdx + 1.4) * 0.65)) * 68);
        barsHtml += '<span class="deck-bar" style="height:' + h + '%"></span>';
      }

      var deck = document.createElement('div');
      deck.className = 'deck-row';
      deck.innerHTML =
        '<button class="deck-play" type="button" aria-label="Play track">' + PLAY_SVG + '</button>' +
        '<div class="deck-wave-wrap">' +
        '<div class="deck-bars" aria-hidden="true">' + barsHtml + '</div>' +
        '<input class="deck-scrub" type="range" min="0" max="100" value="0" aria-label="Seek track">' +
        '<div class="deck-meta"><span data-cur>00:00</span><span data-dur>--:--</span></div>' +
        '</div>';
      card.appendChild(deck);

      var playBtn = deck.querySelector('.deck-play');
      var bars = deck.querySelectorAll('.deck-bar');
      var barsWrap = deck.querySelector('.deck-bars');
      var scrub = deck.querySelector('.deck-scrub');
      var curEl = deck.querySelector('[data-cur]');
      var durEl = deck.querySelector('[data-dur]');

      function syncProgress() {
        var dur = audio.duration || 0;
        var cur = audio.currentTime || 0;
        curEl.textContent = formatTime(cur);
        if (dur > 0) {
          durEl.textContent = formatTime(dur);
          var ratio = cur / dur;
          scrub.value = String(Math.round(ratio * 100));
          var activeCount = Math.round(ratio * bars.length);
          bars.forEach(function (b, idx) {
            b.classList.toggle('is-played', idx < activeCount);
            b.classList.toggle('is-active', !audio.paused && Math.abs(idx - activeCount) <= 1);
          });
        }
      }

      playBtn.addEventListener('click', function () {
        if (audio.paused) audio.play().catch(function () {});
        else audio.pause();
      });

      audio.addEventListener('loadedmetadata', syncProgress);
      audio.addEventListener('timeupdate', syncProgress);
      audio.addEventListener('play', function () {
        card.classList.add('is-playing');
        playBtn.innerHTML = PAUSE_SVG;
        playBtn.setAttribute('aria-label', 'Pause track');
        syncProgress();
      });
      audio.addEventListener('pause', function () {
        card.classList.remove('is-playing');
        playBtn.innerHTML = PLAY_SVG;
        playBtn.setAttribute('aria-label', 'Play track');
        bars.forEach(function (b) { b.classList.remove('is-active'); });
      });
      audio.addEventListener('ended', function () {
        card.classList.remove('is-playing');
        playBtn.innerHTML = PLAY_SVG;
        bars.forEach(function (b) { b.classList.remove('is-active'); });
      });

      scrub.addEventListener('input', function () {
        if (audio.duration) {
          audio.currentTime = (Number(scrub.value) / 100) * audio.duration;
          syncProgress();
        }
      });

      barsWrap.addEventListener('click', function (e) {
        if (!audio.duration) return;
        var rect = barsWrap.getBoundingClientRect();
        var ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
        audio.currentTime = ratio * audio.duration;
        if (audio.paused) audio.play().catch(function () {});
        syncProgress();
      });
    });

    // Pocket Synth Easter Egg
    var synthPanel = document.getElementById('pocket-synth');
    var synthToggles = document.querySelectorAll('[data-synth-toggle]');
    if (synthPanel && synthToggles.length) {
      synthToggles.forEach(function (btn) {
        btn.addEventListener('click', function () {
          var open = synthPanel.classList.toggle('is-open');
          if (open) unlockSecret('synth', 'Pocket Studio Synth unlocked (keys 1–4 or tap pads)');
        });
      });
      synthPanel.querySelectorAll('[data-pad]').forEach(function (pad) {
        pad.addEventListener('click', function () {
          var kind = pad.getAttribute('data-pad');
          playSynthPad(kind);
          pad.classList.add('is-hit');
          setTimeout(function () { pad.classList.remove('is-hit'); }, 140);
          unlockSecret('synth', 'Pocket Studio Synth unlocked');
        });
      });
    }
  }

  function initServiceFilters() {
    var pills = document.querySelectorAll('[data-filter]');
    var cards = document.querySelectorAll('[data-category]');
    if (!pills.length || !cards.length) return;

    pills.forEach(function (pill) {
      pill.addEventListener('click', function () {
        var cat = pill.getAttribute('data-filter');
        pills.forEach(function (p) { p.classList.toggle('is-active', p === pill); });
        cards.forEach(function (card) {
          var match = cat === 'all' || card.getAttribute('data-category') === cat;
          card.classList.toggle('is-hidden', !match);
        });
      });
    });
  }

  function initContactPage() {
    document.querySelectorAll('[data-copy-num]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var num = btn.getAttribute('data-copy-num');
        if (!num) return;
        if (navigator.clipboard) {
          navigator.clipboard.writeText(num).then(function () {
            showToast('Copied ' + num);
            btn.textContent = 'Copied';
            setTimeout(function () { btn.textContent = 'Copy'; }, 1600);
          }).catch(function () { showToast(num); });
        } else {
          showToast(num);
        }
      });
    });

    var chips = document.querySelectorAll('[data-brief-chip]');
    var noteInput = document.getElementById('brief-note');
    var copyBriefBtn = document.getElementById('copy-brief-btn');
    if (chips.length && copyBriefBtn) {
      chips.forEach(function (chip) {
        chip.addEventListener('click', function () {
          chip.classList.toggle('is-selected');
        });
      });
      copyBriefBtn.addEventListener('click', function () {
        var selected = [];
        chips.forEach(function (c) {
          if (c.classList.contains('is-selected')) selected.push(c.textContent.trim());
        });
        var summary =
          'Friktionless Project Brief\n' +
          'Scope: ' + (selected.length ? selected.join(', ') : 'General enquiry') + '\n' +
          'Notes: ' + ((noteInput && noteInput.value.trim()) || 'To be discussed on call');
        if (navigator.clipboard) {
          navigator.clipboard.writeText(summary).then(function () {
            showToast('Project brief copied — ready to share on call/chat');
          }).catch(function () {
            showToast('Select your scope and call us directly');
          });
        }
      });
    }
  }

  function initEasterEggs() {
    injectHUD();

    // Restore saved LUT
    var savedGrade = 'ink';
    try { savedGrade = localStorage.getItem(STORAGE_GRADE) || 'ink'; } catch (e) {}
    applyGrade(savedGrade, false);
    updateSecretsUI();

    document.querySelectorAll('[data-vf-toggle]').forEach(function (btn) {
      btn.addEventListener('click', toggleViewfinder);
    });
    document.querySelectorAll('[data-lut-cycle]').forEach(function (btn) {
      btn.addEventListener('click', cycleGrade);
    });
    document.querySelectorAll('[data-slate-open]').forEach(function (btn) {
      btn.addEventListener('click', openSlate);
    });

    // Ticker spark easter egg
    document.querySelectorAll('.ticker-spark').forEach(function (btn, idx) {
      btn.addEventListener('click', function (e) {
        var rect = btn.getBoundingClientRect();
        burstStars(rect.left, rect.top, 6);
        showToast('Studio note: "' + QUIPS[idx % QUIPS.length] + '"');
        e.stopPropagation();
      });
    });

    // Footer copyright 5-tap secret + Konami code
    var copyrightBtn = document.querySelector('[data-credits-trigger]');
    if (copyrightBtn) {
      var taps = 0;
      var tapTimer = null;
      copyrightBtn.addEventListener('click', function (e) {
        taps += 1;
        clearTimeout(tapTimer);
        tapTimer = setTimeout(function () { taps = 0; }, 1400);
        if (taps >= 5) {
          taps = 0;
          var r = copyrightBtn.getBoundingClientRect();
          burstStars(r.left + 40, r.top - 40, 18);
          playSynthPad('chord');
          unlockSecret('credits', 'Roll Credits! Thanks for exploring Friktionless');
        }
      });
    }

    var secretsBtn = document.querySelector('[data-secrets-btn]');
    if (secretsBtn) {
      secretsBtn.addEventListener('click', function () {
        var list = getSecrets();
        if (list.length >= TOTAL_SECRETS) {
          showToast('All 5/5 studio secrets unlocked! Try V, L, C or Konami.');
        } else {
          showToast('Found ' + list.length + '/' + TOTAL_SECRETS + ' secrets · Hints: Viewfinder, LUT, Slate, Synth, 5× © tap');
        }
      });
    }

    // Laptop keyboard shortcuts + Konami code
    var konami = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
    var kIndex = 0;
    document.addEventListener('keydown', function (e) {
      var tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      var key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (key === konami[kIndex]) {
        kIndex += 1;
        if (kIndex === konami.length) {
          kIndex = 0;
          burstStars(window.innerWidth / 2, window.innerHeight / 3, 20);
          playSynthPad('chord');
          unlockSecret('credits', 'Konami Director Cut unlocked!');
        }
      } else {
        kIndex = 0;
      }

      if (key === 'v') toggleViewfinder();
      else if (key === 'l') cycleGrade();
      else if (key === 'c') openSlate();
      else if (key === 'm') {
        var synthPanel = document.getElementById('pocket-synth');
        if (synthPanel) {
          synthPanel.classList.toggle('is-open');
          unlockSecret('synth', 'Pocket Studio Synth unlocked (keys 1–4)');
        } else {
          showToast('Head to Music to play the Pocket Synth (or press V / L / C)');
        }
      } else if (['1', '2', '3', '4'].indexOf(key) !== -1) {
        var padMap = { '1': 'kick', '2': 'snare', '3': 'rim', '4': 'chord' };
        var synthOpen = document.getElementById('pocket-synth');
        if (synthOpen && synthOpen.classList.contains('is-open')) {
          var kind = padMap[key];
          playSynthPad(kind);
          var targetPad = synthOpen.querySelector('[data-pad="' + kind + '"]');
          if (targetPad) {
            targetPad.classList.add('is-hit');
            setTimeout(function () { targetPad.classList.remove('is-hit'); }, 140);
          }
        }
      } else if (e.key === '?') {
        showToast('Shortcuts: [V] Viewfinder · [L] Color LUT · [C] Clapperboard · [M] Synth');
      }
    });

    // Update viewfinder readout gently on scroll
    window.addEventListener('scroll', function () {
      if (!document.documentElement.classList.contains('has-viewfinder')) return;
      var el = document.getElementById('vf-readout');
      if (!el) return;
      var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      var pct = Math.round((window.scrollY / max) * 100);
      el.textContent = '24.00 FPS · 1/48 · REEL ' + String(pct).padStart(2, '0') + '%';
    }, { passive: true });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initNavigation();
    initMediaManager();
    initReels();
    initAudioDecks();
    initServiceFilters();
    initContactPage();
    initEasterEggs();
  });
})();
