(function () {
  function createArcadeAudio(themeName) {
    const themes = {
      space: {
        lead: [64, 67, 71, 72, 71, 67, 64, 60],
        bass: [36, 36, 43, 43, 38, 38, 41, 41],
        tempoMs: 180
      },
      jungle: {
        lead: [67, 69, 72, 69, 67, 64, 67, 64],
        bass: [40, 40, 43, 43, 36, 36, 38, 38],
        tempoMs: 195
      },
      runner: {
        lead: [72, 74, 76, 79, 76, 74, 72, 69],
        bass: [36, 43, 36, 43, 38, 45, 38, 45],
        tempoMs: 155
      },
      puzzle: {
        lead: [60, 64, 67, 72, 67, 64, 60, 55],
        bass: [36, 36, 31, 31, 34, 34, 29, 29],
        tempoMs: 220
      },
      duel: {
        lead: [67, 70, 74, 70, 67, 63, 67, 63],
        bass: [36, 43, 41, 38, 36, 43, 41, 38],
        tempoMs: 185
      }
    };

    const theme = themes[themeName] || themes.space;
    let ctx = null;
    let musicGain = null;
    let sfxGain = null;
    let musicMuted = false;
    let sfxMuted = false;
    let started = false;
    let step = 0;
    let intervalId = null;

    function injectControls() {
      if (document.getElementById("arcade-audio-controls")) {
        return;
      }
      const wrap = document.createElement("div");
      wrap.id = "arcade-audio-controls";
      wrap.style.position = "fixed";
      wrap.style.top = "10px";
      wrap.style.right = "10px";
      wrap.style.zIndex = "1000";
      wrap.style.display = "flex";
      wrap.style.gap = "8px";
      wrap.style.flexWrap = "wrap";

      const makeButton = function (id, label) {
        const btn = document.createElement("button");
        btn.id = id;
        btn.type = "button";
        btn.textContent = label;
        btn.style.fontFamily = "'Trebuchet MS', Verdana, sans-serif";
        btn.style.fontSize = "12px";
        btn.style.padding = "8px 10px";
        btn.style.border = "1px solid #5fa7c7";
        btn.style.borderRadius = "8px";
        btn.style.background = "rgba(10, 16, 22, 0.82)";
        btn.style.color = "#d9fbff";
        btn.style.cursor = "pointer";
        btn.style.letterSpacing = "0.04em";
        return btn;
      };

      wrap.appendChild(makeButton("arcade-music-toggle", "Music: On [M]"));
      wrap.appendChild(makeButton("arcade-sfx-toggle", "SFX: On [B]"));
      document.body.appendChild(wrap);

      document.getElementById("arcade-music-toggle").addEventListener("click", function () {
        toggleMusic();
      });
      document.getElementById("arcade-sfx-toggle").addEventListener("click", function () {
        toggleSfx();
      });
    }

    function updateButtons() {
      const musicBtn = document.getElementById("arcade-music-toggle");
      const sfxBtn = document.getElementById("arcade-sfx-toggle");
      if (musicBtn) {
        musicBtn.textContent = "Music: " + (musicMuted ? "Off" : "On") + " [M]";
      }
      if (sfxBtn) {
        sfxBtn.textContent = "SFX: " + (sfxMuted ? "Off" : "On") + " [B]";
      }
    }

    function midiToFreq(note) {
      return 440 * Math.pow(2, (note - 69) / 12);
    }

    function ensureContext() {
      if (!ctx) {
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtor) {
          return false;
        }
        ctx = new AudioCtor();
        musicGain = ctx.createGain();
        sfxGain = ctx.createGain();
        musicGain.gain.value = 0.04;
        sfxGain.gain.value = 0.08;
        musicGain.connect(ctx.destination);
        sfxGain.connect(ctx.destination);
      }
      if (ctx.state === "suspended") {
        ctx.resume();
      }
      if (!started) {
        started = true;
        startMusicLoop();
      }
      return true;
    }

    function pulse(targetGain, frequency, duration, type, volume, delaySeconds) {
      if (!ctx || !targetGain) {
        return;
      }
      const when = ctx.currentTime + (delaySeconds || 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || "square";
      osc.frequency.setValueAtTime(frequency, when);
      gain.gain.setValueAtTime(0, when);
      gain.gain.linearRampToValueAtTime(volume, when + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
      osc.connect(gain);
      gain.connect(targetGain);
      osc.start(when);
      osc.stop(when + duration + 0.02);
    }

    function noiseBurst(duration, volume) {
      if (!ctx || !sfxGain) {
        return;
      }
      const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      }
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffer;
      gain.gain.value = volume;
      source.connect(gain);
      gain.connect(sfxGain);
      source.start();
    }

    function musicStep() {
      if (!ctx || musicMuted) {
        return;
      }
      const leadNote = theme.lead[step % theme.lead.length];
      const bassNote = theme.bass[step % theme.bass.length];
      pulse(musicGain, midiToFreq(bassNote), 0.16, "triangle", 0.03, 0);
      pulse(musicGain, midiToFreq(leadNote), 0.12, "square", 0.02, 0.02);
      if (step % 2 === 0) {
        pulse(musicGain, midiToFreq(leadNote + 12), 0.08, "square", 0.01, 0.08);
      }
      step += 1;
    }

    function startMusicLoop() {
      if (intervalId) {
        return;
      }
      intervalId = window.setInterval(musicStep, theme.tempoMs);
    }

    function sfx(kind) {
      if (sfxMuted || !ensureContext()) {
        return;
      }
      switch (kind) {
        case "shoot":
          pulse(sfxGain, 880, 0.05, "square", 0.06, 0);
          pulse(sfxGain, 1320, 0.03, "square", 0.03, 0.02);
          break;
        case "hit":
          pulse(sfxGain, 180, 0.08, "sawtooth", 0.07, 0);
          noiseBurst(0.04, 0.03);
          break;
        case "coin":
          pulse(sfxGain, 988, 0.05, "square", 0.05, 0);
          pulse(sfxGain, 1318, 0.07, "square", 0.04, 0.04);
          break;
        case "win":
          pulse(sfxGain, 523, 0.08, "triangle", 0.05, 0);
          pulse(sfxGain, 659, 0.08, "triangle", 0.05, 0.08);
          pulse(sfxGain, 784, 0.12, "triangle", 0.06, 0.16);
          break;
        case "error":
          pulse(sfxGain, 210, 0.1, "sawtooth", 0.05, 0);
          pulse(sfxGain, 180, 0.1, "sawtooth", 0.04, 0.05);
          break;
        case "move":
          pulse(sfxGain, 440, 0.04, "square", 0.035, 0);
          break;
        default:
          pulse(sfxGain, 660, 0.04, "square", 0.03, 0);
          break;
      }
    }

    function toggleMusic() {
      ensureContext();
      musicMuted = !musicMuted;
      if (musicGain) {
        musicGain.gain.value = musicMuted ? 0 : 0.04;
      }
      updateButtons();
      if (!musicMuted) {
        musicStep();
      }
      if (!sfxMuted) {
        sfx("move");
      }
    }

    function toggleSfx() {
      ensureContext();
      sfxMuted = !sfxMuted;
      if (sfxGain) {
        sfxGain.gain.value = sfxMuted ? 0 : 0.08;
      }
      updateButtons();
      if (!sfxMuted) {
        sfx("move");
      }
    }

    function bindGenericInput() {
      document.addEventListener("pointerdown", function () {
        ensureContext();
      }, { passive: true });

      document.addEventListener("keydown", function (event) {
        const key = event.key.toLowerCase();
        if (key === "m") {
          event.preventDefault();
          toggleMusic();
          return;
        }
        if (key === "b") {
          event.preventDefault();
          toggleSfx();
          return;
        }
        ensureContext();
        if (event.repeat) {
          return;
        }
        if (key === " " || key === "enter") {
          sfx("shoot");
        } else if (["arrowleft", "arrowright", "arrowup", "arrowdown", "a", "s", "d", "w"].includes(key)) {
          sfx("move");
        } else if (/^[1-9]$/.test(key)) {
          sfx("move");
        }
      });

      document.addEventListener("click", function (event) {
        ensureContext();
        const target = event.target;
        if (!target) {
          return;
        }
        const tag = target.tagName;
        if (tag === "BUTTON") {
          sfx("move");
          return;
        }
        if (target.classList && (target.classList.contains("cell") || target.classList.contains("dpad") || target.classList.contains("mbtn"))) {
          sfx("move");
        }
      });
    }

    injectControls();
    updateButtons();
    bindGenericInput();

    return {
      ensure: ensureContext,
      toggleMusic: toggleMusic,
      toggleSfx: toggleSfx,
      sfx: sfx
    };
  }

  window.createArcadeAudio = createArcadeAudio;
})();
