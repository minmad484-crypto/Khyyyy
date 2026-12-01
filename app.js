// SYNTHESIZER MUSIK LATAR AMBIENT / LO-FI (WEB AUDIO API - BEBAS CORS & OFFLINE READY)
class AmbientMusicPlayer {
  constructor() {
    this.ctx = null;
    this.isPlaying = false;
    this.timer = null;
    this.step = 0;
    // Progresi akor hangat (Fmaj7 -> Em7 -> Dm7 -> Cmaj7)
    this.chords = [
      [174.61, 220.00, 261.63, 329.63], // Fmaj7
      [164.81, 196.00, 246.94, 293.66], // Em7
      [146.83, 174.61, 220.00, 261.63], // Dm7
      [130.81, 164.81, 196.00, 246.94]  // Cmaj7
    ];
    this.melodyNotes = [523.25, 493.88, 440.00, 392.00, 329.63, 392.00, 440.00, 493.88];
  }

  toggle() {
    if (this.isPlaying) {
      this.stop();
    } else {
      this.start();
    }
    return this.isPlaying;
  }

  start() {
    if (this.isPlaying) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }
    this.isPlaying = true;
    this._playStep();
    this.timer = setInterval(() => this._playStep(), 1100);
  }

  stop() {
    this.isPlaying = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  _playTone(freq, duration, volume, type = "sine") {
    if (!this.ctx || !this.isPlaying) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  _playStep() {
    if (!this.isPlaying) return;
    const chordIdx = Math.floor(this.step / 4) % this.chords.length;
    const chord = this.chords[chordIdx];

    // Mainkan akor pad lembut setiap ketukan ke-0
    if (this.step % 4 === 0) {
      chord.forEach((freq) => {
        this._playTone(freq, 3.8, 0.022, "triangle");
      });
      // Bass halus
      this._playTone(chord[0] / 2, 3.5, 0.035, "sine");
    }

    // Petikan melodi ringan
    const note = this.melodyNotes[this.step % this.melodyNotes.length];
    this._playTone(note, 1.2, 0.018, "sine");

    this.step++;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const scene3d = new TerminalScene3D("canvasContainer");
  const musicPlayer = new AmbientMusicPlayer();

  // Default seimbang agar saat dibuka langsung berada pada status NORMAL (rho = 62.5%)
  const state = {
    isRunning: true,
    simHours: 0,
    arrivalRate: 0.15,    // kapal/jam
    jettyPumpRate: 600,   // ton/jam
    distRate: 360,        // ton/jam
    cargoPerShip: 2500,   // ton
    tankCapacity: 30000,  // ton total (6 tangki x 5.000 ton)
    tankVolume: 13500,    // ton awal (45%)
    tankLevelPct: 45.0,
    rho: 0.625,
    lq: 1.04,
    wq: 6.94,
    status: "ok",
    shipPhase: "unloading",
    phaseProgress: 0,
    shipCargoRemaining: 2500
  };

  // DOM References
  const elArrival = document.getElementById("arrivalRate");
  const elJettyPump = document.getElementById("jettyPumpRate");
  const elDistRate = document.getElementById("distRate");
  const elCargo = document.getElementById("cargoPerShip");

  const valArrival = document.getElementById("valArrival");
  const valJettyPump = document.getElementById("valJettyPump");
  const valDistRate = document.getElementById("valDistRate");
  const valCargo = document.getElementById("valCargo");

  const kpiRho = document.getElementById("kpiRho");
  const kpiWq = document.getElementById("kpiWq");
  const kpiLq = document.getElementById("kpiLq");
  const kpiTankPct = document.getElementById("kpiTankPct");
  const kpiTankTon = document.getElementById("kpiTankTon");

  const banner = document.getElementById("bottleneckBanner");
  const cycleBadge = document.getElementById("shipCycleBadge");
  const simHoursDisplay = document.getElementById("simHoursDisplay");
  const btnMusic = document.getElementById("btnMusic");

  // Tombol Musik Latar
  btnMusic.addEventListener("click", () => {
    const playing = musicPlayer.toggle();
    btnMusic.innerHTML = playing ? "&#9835; Musik: ON" : "&#9835; Musik: OFF";
    btnMusic.classList.toggle("playing", playing);
  });

  function syncInputs() {
    state.arrivalRate = parseFloat(elArrival.value);
    state.jettyPumpRate = parseFloat(elJettyPump.value);
    state.distRate = parseFloat(elDistRate.value);
    state.cargoPerShip = parseFloat(elCargo.value);

    valArrival.textContent = state.arrivalRate.toFixed(2);
    valJettyPump.textContent = state.jettyPumpRate;
    valDistRate.textContent = state.distRate;
    valCargo.textContent = state.cargoPerShip;
  }

  [elArrival, elJettyPump, elDistRate, elCargo].forEach((input) => {
    input.addEventListener("input", syncInputs);
  });

  document.getElementById("btnToggleSim").addEventListener("click", (e) => {
    state.isRunning = !state.isRunning;
    e.target.textContent = state.isRunning ? "Jeda" : "Lanjut";
  });

  document.getElementById("btnResetSim").addEventListener("click", () => {
    state.simHours = 0;
    state.tankVolume = 13500;
    state.tankLevelPct = 45.0;
    state.shipPhase = "unloading";
    state.phaseProgress = 0;
    state.shipCargoRemaining = state.cargoPerShip;
  });

  document.querySelectorAll(".cam-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".cam-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      scene3d.setCameraPreset(btn.dataset.cam);
    });
  });

  function stepSimulation(dtSimHours, dtReal) {
    // 1. Model Antrian M/M/1
    const mu = state.jettyPumpRate / state.cargoPerShip;
    const rawRho = state.arrivalRate / mu;
    const effectiveRho = Math.min(rawRho, 0.97);

    state.rho = rawRho;
    state.lq = (effectiveRho * effectiveRho) / (1 - effectiveRho);
    state.wq = state.lq / state.arrivalRate;

    // 2. Siklus Kapal Tanker & Neraca Massa 6 Tangki
    if (state.isRunning) {
      state.simHours += dtSimHours;

      if (state.shipPhase === "berthing") {
        state.phaseProgress += dtReal * 0.45;
        if (state.phaseProgress >= 1) {
          state.shipPhase = "unloading";
          state.phaseProgress = 0;
          state.shipCargoRemaining = state.cargoPerShip;
        }
      } else if (state.shipPhase === "unloading") {
        const pumpedTon = state.jettyPumpRate * dtSimHours;
        state.shipCargoRemaining -= pumpedTon;
        state.tankVolume += pumpedTon;

        if (state.shipCargoRemaining <= 0) {
          state.shipPhase = "departing";
          state.phaseProgress = 0;
        }
      } else if (state.shipPhase === "departing") {
        state.phaseProgress += dtReal * 0.45;
        if (state.phaseProgress >= 1) {
          state.shipPhase = "berthing";
          state.phaseProgress = 0;
        }
      }

      // Laju distribusi keluar Q_out
      state.tankVolume -= state.distRate * dtSimHours;
      state.tankVolume = Math.max(0, Math.min(state.tankCapacity, state.tankVolume));
    }

    state.tankLevelPct = (state.tankVolume / state.tankCapacity) * 100;

    const phaseLabels = {
      berthing: "Fase: Tanker Merapat ke Jetty",
      unloading: "Fase: Bongkar Muat (MLA)",
      departing: "Fase: Tanker Lepas Sandar"
    };
    cycleBadge.textContent = phaseLabels[state.shipPhase];
    simHoursDisplay.textContent = `${state.simHours.toFixed(1)} jam`;

    // 3. Evaluasi Bottleneck
    banner.className = "status-banner";
    if (rawRho >= 1.0) {
      state.status = "danger";
      banner.classList.add("status-danger");
      banner.textContent =
        "BOTTLENECK KRITIS (Dermaga): Kedatangan kapal melampaui kapasitas pompa (ρ ≥ 100%).";
    } else if (state.tankLevelPct >= 90) {
      state.status = "danger";
      banner.classList.add("status-danger");
      banner.textContent =
        "PERINGATAN OVERFLOW (6 Tangki ≥ 90%): Tingkatkan laju distribusi keluar (Q_out).";
    } else if (rawRho >= 0.85 || state.tankLevelPct >= 75) {
      state.status = "warn";
      banner.classList.add("status-warn");
      banner.textContent =
        "WASPADA UTILISASI TINGGI: Antrian kapal lepas pantai atau level tangki mendekati batas.";
    } else {
      state.status = "ok";
      banner.classList.add("status-ok");
      banner.textContent =
        "Status Sistem: NORMAL — Siklus bongkar muat tanker, trestle, dan 6 tangki timbun seimbang.";
    }

    // 4. Update KPI Cards
    kpiRho.textContent = `${(rawRho * 100).toFixed(1)}%`;
    kpiWq.textContent = rawRho >= 1.0 ? "∞ (Overload)" : `${state.wq.toFixed(2)} jam`;
    kpiLq.textContent = rawRho >= 1.0 ? "> 10 kapal" : `${state.lq.toFixed(2)} kapal`;
    kpiTankPct.textContent = `${state.tankLevelPct.toFixed(1)}%`;
    kpiTankTon.textContent = `${Math.round(state.tankVolume).toLocaleString("id-ID")} / 30.000 ton`;
  }

  syncInputs();

  let lastTime = performance.now();
  function animate(now) {
    const dtReal = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;

    stepSimulation(dtReal * 0.65, dtReal);
    scene3d.updateVisuals(state, dtReal);
    requestAnimationFrame(animate);
  }

  requestAnimationFrame(animate);
});
