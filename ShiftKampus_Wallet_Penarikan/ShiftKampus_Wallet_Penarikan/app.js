// =========================================================
// APP.JS - Pencocokan KRS, Kamera QR, E-Wallet/Rekening & Tarik Saldo
// =========================================================

let userProfile = {
  name: "",
  npm: "",
  prodi: "",
  campus: "",
  payoutProvider: "DANA",
  payoutNumber: "",
  ktmUploaded: false,
  ktpUploaded: false
};

let selectedDay = "Senin";
let pendingBookingId = null;
let activeShiftTitle = "Shift Paruh Waktu";
let activeShiftWage = 85000;
let isCheckedIn = false;
let timerInterval = null;
let elapsedSeconds = 0;
let completedShifts = 0;
let totalEarnings = 0;
let withdrawalLogs = [];
let activeCameraStream = null;

function refreshIcons() {
  if (typeof lucide !== "undefined") {
    lucide.createIcons();
  }
}

function formatRupiah(num) {
  return "Rp " + Number(num || 0).toLocaleString("id-ID");
}

function hasAnyKrsSchedule() {
  return Object.values(classSchedules).some((list) => Array.isArray(list) && list.length > 0);
}

function updateWalletUI() {
  document.getElementById("profile-total-wage").textContent = formatRupiah(totalEarnings);
  document.getElementById("profile-payout-provider").textContent = `Tujuan: ${userProfile.payoutProvider || "DANA"}`;
  document.getElementById("profile-payout-number").textContent = `No. Akun: ${userProfile.payoutNumber || "-"}`;

  const historyEl = document.getElementById("withdrawal-history");
  if (!withdrawalLogs.length) {
    historyEl.innerHTML = `<p class="text-[11px] text-slate-400 italic">Belum ada riwayat penarikan saldo.</p>`;
    return;
  }

  historyEl.innerHTML = withdrawalLogs
    .map(
      (item) => `
      <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center gap-2">
        <div>
          <p class="font-bold text-slate-800">Tarik ${formatRupiah(item.amount)}</p>
          <p class="text-[11px] text-slate-500">${item.provider} • ${item.account} (${item.time})</p>
        </div>
        <span class="text-[10px] font-bold bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-lg">Berhasil</span>
      </div>
    `
    )
    .join("");
}

// =========================================================
// BAGIAN 0: REGISTRASI AKUN MAHASISWA DARI AWAL
// =========================================================
function toggleDocCheck(docType) {
  if (docType === "ktm") {
    userProfile.ktmUploaded = !userProfile.ktmUploaded;
    const box = document.getElementById("box-ktm");
    const status = document.getElementById("status-ktm");
    if (userProfile.ktmUploaded) {
      box.className = "cursor-pointer border-2 border-emerald-500 rounded-2xl p-3 text-center transition bg-emerald-50";
      status.textContent = "✓ KTM Terlampir";
      status.className = "text-[11px] font-bold text-emerald-700 mt-0.5";
    } else {
      box.className = "cursor-pointer border-2 border-dashed border-slate-300 hover:border-indigo-500 rounded-2xl p-3 text-center transition bg-slate-50";
      status.textContent = "Klik untuk lampirkan";
      status.className = "text-[11px] text-slate-500 mt-0.5";
    }
  } else if (docType === "ktp") {
    userProfile.ktpUploaded = !userProfile.ktpUploaded;
    const box = document.getElementById("box-ktp");
    const status = document.getElementById("status-ktp");
    if (userProfile.ktpUploaded) {
      box.className = "cursor-pointer border-2 border-emerald-500 rounded-2xl p-3 text-center transition bg-emerald-50";
      status.textContent = "✓ KTP Terlampir";
      status.className = "text-[11px] font-bold text-emerald-700 mt-0.5";
    } else {
      box.className = "cursor-pointer border-2 border-dashed border-slate-300 hover:border-indigo-500 rounded-2xl p-3 text-center transition bg-slate-50";
      status.textContent = "Klik untuk lampirkan";
      status.className = "text-[11px] text-slate-500 mt-0.5";
    }
  }
}

function handleRegister(event) {
  event.preventDefault();
  userProfile.name = document.getElementById("reg-name").value.trim();
  userProfile.npm = document.getElementById("reg-npm").value.trim();
  userProfile.prodi = document.getElementById("reg-prodi").value.trim();
  userProfile.campus = document.getElementById("reg-campus").value.trim();
  userProfile.payoutProvider = document.getElementById("reg-payout-provider").value;
  userProfile.payoutNumber = document.getElementById("reg-payout-number").value.trim();

  document.getElementById("header-greeting").textContent = `Halo, ${userProfile.name} 👋`;
  document.getElementById("profile-name").textContent = userProfile.name;
  document.getElementById("profile-npm-prodi").textContent = `NPM: ${userProfile.npm} • ${userProfile.prodi}`;
  document.getElementById("profile-campus").textContent = `📍 ${userProfile.campus}`;
  document.getElementById("modal-applicant-info").textContent = `${userProfile.name} (NPM ${userProfile.npm})`;

  updateWalletUI();

  document.getElementById("onboarding-screen").classList.add("hidden");
  document.getElementById("main-app").classList.remove("hidden");

  renderShifts();
  renderDaySelector();
  renderScheduleTimeline();
  refreshIcons();
  showToast(`Akun ${userProfile.name} siap! Silakan masukkan Jadwal KRS terlebih dahulu.`);
}

function resetDemo() {
  stopCameraStream();
  classSchedules = JSON.parse(JSON.stringify(emptyClassSchedules));
  shiftTemplates.forEach((j) => (j.booked = false));
  selectedDay = "Senin";
  completedShifts = 0;
  totalEarnings = 0;
  withdrawalLogs = [];

  document.getElementById("profile-completed-count").textContent = "0 Shift";
  document.getElementById("banner-title").textContent = "Belum ada shift dikunci";
  document.getElementById("banner-time").textContent = "Masukkan KRS lalu pilih shift yang cocok";
  updateWalletUI();

  document.getElementById("main-app").classList.add("hidden");
  document.getElementById("onboarding-screen").classList.remove("hidden");
  switchTab("cari");
}

// =========================================================
// NAVIGASI ANTAR TAB
// =========================================================
function switchTab(tabName) {
  const tabs = ["cari", "jadwal", "tracker", "profil"];
  tabs.forEach((t) => {
    document.getElementById(`tab-${t}`).classList.add("hidden");
    const navBtn = document.getElementById(`nav-${t}`);
    navBtn.classList.remove("text-indigo-600", "font-bold");
    navBtn.classList.add("text-slate-400", "font-medium");
  });

  document.getElementById(`tab-${tabName}`).classList.remove("hidden");
  const activeNav = document.getElementById(`nav-${tabName}`);
  activeNav.classList.remove("text-slate-400", "font-medium");
  activeNav.classList.add("text-indigo-600", "font-bold");
}

// =========================================================
// PENCOCOKAN SHIFT DENGAN JADWAL KULIAH YANG DIINPUT
// =========================================================
function evaluateShiftAgainstKrs(job) {
  const dayClasses = classSchedules[job.day] || [];

  for (const cls of dayClasses) {
    if (job.startHour < cls.end && job.endHour > cls.start) {
      return {
        matched: false,
        reason: `Bentrok dengan kuliah "${cls.name}" (${cls.start}.00–${cls.end}.00)`
      };
    }
  }

  if (dayClasses.length > 0) {
    const endOfLastClass = Math.max(...dayClasses.map((c) => c.end));
    return {
      matched: true,
      reason: `Cocok di jam kosong setelah kuliah (${endOfLastClass}.00 ke atas)`
    };
  }

  return {
    matched: false,
    reason: `Belum ada jadwal kuliah diinput untuk hari ${job.day}`
  };
}

// =========================================================
// RENDER SHIFT CARDS
// =========================================================
function renderShifts() {
  const onlyFreeSlots = document.getElementById("filter-free-slot").checked;
  const container = document.getElementById("shift-list");
  container.innerHTML = "";

  if (!hasAnyKrsSchedule()) {
    document.getElementById("shift-count").textContent = "0 Shift Cocok";
    container.innerHTML = `
      <div class="bg-white border-2 border-dashed border-slate-300 rounded-2xl p-6 text-center space-y-3">
        <div class="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
          <i data-lucide="calendar-plus" class="w-6 h-6"></i>
        </div>
        <div>
          <h3 class="text-sm font-bold text-slate-900">Jadwal Kuliah (KRS) Belum Dimasukkan</h3>
          <p class="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Silakan masukkan jadwal kuliah kamu terlebih dahulu di menu <strong>Jadwal KRS</strong> agar antarmuka mencocokkan slot kosong dan menampilkan shift yang sesuai.
          </p>
        </div>
        <button onclick="switchTab('jadwal')" class="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-sm transition">
          <i data-lucide="calendar" class="w-4 h-4"></i>
          <span>Buka Menu Jadwal KRS</span>
        </button>
      </div>
    `;
    refreshIcons();
    return;
  }

  let visibleCount = 0;

  shiftTemplates.forEach((job) => {
    const evalResult = evaluateShiftAgainstKrs(job);
    if (onlyFreeSlots && !evalResult.matched) return;

    visibleCount++;
    const duration = job.endHour - job.startHour;

    const card = document.createElement("div");
    card.className = `shift-card bg-white rounded-2xl p-4 sm:p-5 shadow-sm border ${
      evalResult.matched ? "border-slate-200/90" : "border-amber-200 bg-amber-50/20"
    } space-y-3.5`;

    card.innerHTML = `
      <div class="flex flex-wrap justify-between items-center gap-2 pb-2.5 border-b border-slate-100">
        <span class="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700">
          Bidang: ${job.category}
        </span>
        <span class="text-[11px] font-bold px-2.5 py-1 rounded-lg ${
          evalResult.matched
            ? "bg-emerald-100 text-emerald-700"
            : "bg-amber-100 text-amber-800"
        }">
          ${evalResult.matched ? "✓ Cocok dengan KRS" : "• " + evalResult.reason}
        </span>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div class="bg-slate-50 p-3 rounded-xl">
          <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Posisi Pekerjaan</p>
          <p class="text-sm font-extrabold text-slate-900 mt-0.5">${job.title}</p>
        </div>

        <div class="bg-slate-50 p-3 rounded-xl">
          <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Tempat Kerja & Lokasi</p>
          <p class="text-sm font-bold text-slate-800 mt-0.5">${job.company}</p>
          <p class="text-[11px] text-slate-500">${job.address}</p>
        </div>

        <div class="bg-slate-50 p-3 rounded-xl">
          <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Waktu & Durasi Shift</p>
          <p class="font-bold text-slate-800 mt-0.5 flex items-center gap-1.5">
            <i data-lucide="clock" class="w-3.5 h-3.5 text-indigo-600"></i>
            <span>${job.day}, ${String(job.startHour).padStart(2, "0")}.00 – ${String(job.endHour).padStart(2, "0")}.00 (${duration} Jam)</span>
          </p>
        </div>

        <div class="bg-emerald-50/70 border border-emerald-100 p-3 rounded-xl">
          <p class="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Upah per Shift & Jarak</p>
          <p class="text-sm font-extrabold text-emerald-700 mt-0.5">${formatRupiah(job.wage)}</p>
          <p class="text-[11px] text-slate-600 flex items-center gap-1 mt-0.5">
            <i data-lucide="map-pin" class="w-3 h-3 text-rose-500"></i>
            <span>${job.distance}</span>
          </p>
        </div>
      </div>

      <button 
        onclick="openBookingModal(${job.id})"
        ${job.booked || !evalResult.matched ? "disabled" : ""}
        class="w-full py-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 ${
          job.booked
            ? "bg-emerald-100 text-emerald-700 cursor-default"
            : evalResult.matched
            ? "bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm"
            : "bg-slate-200 text-slate-500 cursor-not-allowed"
        }">
        ${
          job.booked
            ? '<i data-lucide="check-circle-2" class="w-4 h-4"></i> Shift Sudah Dikunci'
            : evalResult.matched
            ? '<i data-lucide="zap" class="w-4 h-4"></i> Ambil Shift Ini (One-Tap Booking)'
            : "Belum Sesuai Slot KRS"
        }
      </button>
    `;

    container.appendChild(card);
  });

  if (visibleCount === 0) {
    container.innerHTML = `
      <div class="bg-white border border-slate-200 rounded-2xl p-5 text-center space-y-2">
        <p class="text-xs font-bold text-slate-800">Belum ada shift yang cocok dengan jam kosong KRS yang kamu masukkan.</p>
        <p class="text-[11px] text-slate-500">Coba tambahkan jadwal kuliah di hari lain atau matikan toggle filter di atas untuk melihat seluruh daftar shift.</p>
      </div>
    `;
  }

  document.getElementById("shift-count").textContent = `${visibleCount} Shift Cocok`;
  refreshIcons();
}

// =========================================================
// ONE-TAP SHIFT BOOKING MODAL
// =========================================================
function openBookingModal(jobId) {
  const job = shiftTemplates.find((j) => j.id === jobId);
  if (!job) return;

  pendingBookingId = jobId;
  document.getElementById("modal-job-title").textContent = `${job.title} — ${job.company}`;
  document.getElementById("modal-job-detail").textContent = `Jadwal: ${job.day}, ${job.startHour}.00–${job.endHour}.00 • Upah: ${formatRupiah(job.wage)}`;
  document.getElementById("booking-modal").classList.remove("hidden");
}

function closeBookingModal() {
  document.getElementById("booking-modal").classList.add("hidden");
  pendingBookingId = null;
}

function confirmBooking() {
  const job = shiftTemplates.find((j) => j.id === pendingBookingId);
  if (job) {
    job.booked = true;
    activeShiftTitle = `${job.title} — ${job.company}`;
    activeShiftWage = job.wage;
    document.getElementById("banner-title").textContent = activeShiftTitle;
    document.getElementById("banner-time").textContent = `${job.day}, ${job.startHour}.00 - ${job.endHour}.00 • Upah ${formatRupiah(job.wage)}`;
    document.getElementById("tracker-job-title").textContent = activeShiftTitle;
    document.getElementById("tracker-job-time").textContent = `Jadwal: ${job.day}, ${job.startHour}.00 - ${job.endHour}.00 • Upah: ${formatRupiah(job.wage)}`;
    document.getElementById("tracker-wage").textContent = formatRupiah(job.wage);
    showToast(`Shift "${job.title}" berhasil dikunci dengan KTM ${userProfile.name}!`);
  }
  closeBookingModal();
  renderShifts();
}

// =========================================================
// INPUT JADWAL KULIAH / KRS INTERAKTIF
// =========================================================
function renderDaySelector() {
  const days = Object.keys(classSchedules);
  const container = document.getElementById("day-selector");
  container.innerHTML = "";

  days.forEach((day) => {
    const btn = document.createElement("button");
    const isActive = day === selectedDay;
    btn.className = `px-4 py-2 rounded-xl text-xs font-bold shrink-0 transition ${
      isActive
        ? "bg-indigo-600 text-white shadow-xs"
        : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
    }`;
    btn.textContent = day;
    btn.onclick = () => {
      selectedDay = day;
      renderDaySelector();
      renderScheduleTimeline();
    };
    container.appendChild(btn);
  });
}

function renderScheduleTimeline() {
  document.getElementById("selected-day-title").textContent = `Jadwal Kuliah Hari ${selectedDay}`;
  const container = document.getElementById("schedule-timeline");
  container.innerHTML = "";

  const classes = [...(classSchedules[selectedDay] || [])].sort((a, b) => a.start - b.start);

  if (classes.length === 0) {
    container.innerHTML = `
      <div class="p-4 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-1.5">
        <p class="text-xs font-bold text-slate-700">Belum Ada Jadwal Kuliah Diinput pada Hari ${selectedDay}</p>
        <p class="text-[11px] text-slate-500">Klik tombol <strong>Input Jadwal KRS</strong> di atas untuk menambahkan mata kuliah hari ${selectedDay}.</p>
      </div>
    `;
    return;
  }

  let pointerHour = 8;

  classes.forEach((cls, idx) => {
    if (cls.start > pointerHour) {
      container.innerHTML += `
        <div class="p-3 rounded-xl bg-emerald-50 border border-dashed border-emerald-300 flex justify-between items-center">
          <div>
            <p class="text-xs font-bold text-emerald-800">Slot Jam Kosong (${cls.start - pointerHour} Jam)</p>
            <p class="text-[11px] text-emerald-600">${String(pointerHour).padStart(2, "0")}.00 - ${String(cls.start).padStart(2, "0")}.00 • Tersedia untuk Shift</p>
          </div>
          <span class="text-[10px] font-bold bg-emerald-600 text-white px-2.5 py-1 rounded-lg">Kosong</span>
        </div>
      `;
    }

    container.innerHTML += `
      <div class="p-3 rounded-xl bg-slate-100 border border-slate-200 flex justify-between items-center gap-2">
        <div>
          <p class="text-xs font-bold text-slate-800">📚 ${cls.name}</p>
          <p class="text-[11px] text-slate-500">${String(cls.start).padStart(2, "0")}.00 - ${String(cls.end).padStart(2, "0")}.00 • ${cls.room}</p>
        </div>
        <button onclick="deleteClass('${selectedDay}', ${idx})" class="text-[11px] font-semibold text-rose-600 hover:bg-rose-100 px-2.5 py-1 rounded-lg transition">
          Hapus
        </button>
      </div>
    `;

    pointerHour = Math.max(pointerHour, cls.end);
  });

  if (pointerHour < 21) {
    container.innerHTML += `
      <div class="p-3 rounded-xl bg-emerald-50 border border-dashed border-emerald-300 flex justify-between items-center">
        <div>
          <p class="text-xs font-bold text-emerald-800">Slot Jam Kosong (${21 - pointerHour} Jam)</p>
          <p class="text-[11px] text-emerald-600">${String(pointerHour).padStart(2, "0")}.00 - 21.00 • Tersedia untuk Shift</p>
        </div>
        <span class="text-[10px] font-bold bg-emerald-600 text-white px-2.5 py-1 rounded-lg">Kosong</span>
      </div>
    `;
  }
}

function openKrsModal() {
  document.getElementById("input-class-day").value = selectedDay;
  document.getElementById("krs-modal").classList.remove("hidden");
}

function closeKrsModal() {
  document.getElementById("krs-modal").classList.add("hidden");
}

function saveKrsSchedule() {
  const day = document.getElementById("input-class-day").value;
  const name = document.getElementById("input-class-name").value.trim();
  const room = document.getElementById("input-class-room").value.trim() || "Ruang Kuliah";
  const start = parseInt(document.getElementById("input-class-start").value, 10);
  const end = parseInt(document.getElementById("input-class-end").value, 10);

  if (!name) {
    showToast("Harap isi nama mata kuliah terlebih dahulu!");
    return;
  }
  if (isNaN(start) || isNaN(end) || end <= start) {
    showToast("Jam selesai harus lebih besar dari jam mulai!");
    return;
  }

  classSchedules[day].push({ name, start, end, room });
  selectedDay = day;
  document.getElementById("input-class-name").value = "";
  document.getElementById("input-class-room").value = "";

  closeKrsModal();
  renderDaySelector();
  renderScheduleTimeline();
  renderShifts();
  showToast(`KRS "${name}" (${day}, ${start}.00–${end}.00) tersimpan. Shift yang cocok kini muncul di Cari Shift!`);
}

function deleteClass(day, index) {
  const sorted = [...classSchedules[day]].sort((a, b) => a.start - b.start);
  const target = sorted[index];
  classSchedules[day] = classSchedules[day].filter((c) => c !== target);
  renderScheduleTimeline();
  renderShifts();
  showToast(`Jadwal "${target.name}" dihapus.`);
}

// =========================================================
// LIVE TRACKER & KAMERA PEMINDAI QR KEHADIRAN
// =========================================================
function handleTrackerButton() {
  if (!isCheckedIn) {
    openQrScanner();
  } else {
    completeCheckOut();
  }
}

async function openQrScanner() {
  const modal = document.getElementById("qr-camera-modal");
  const videoEl = document.getElementById("qr-video-feed");
  const fallbackEl = document.getElementById("camera-fallback-msg");

  modal.classList.remove("hidden");
  fallbackEl.classList.add("hidden");
  refreshIcons();

  try {
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      activeCameraStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false
      });
      videoEl.srcObject = activeCameraStream;
    } else {
      fallbackEl.classList.remove("hidden");
    }
  } catch (err) {
    fallbackEl.classList.remove("hidden");
  }
}

function stopCameraStream() {
  if (activeCameraStream) {
    activeCameraStream.getTracks().forEach((track) => track.stop());
    activeCameraStream = null;
  }
  const videoEl = document.getElementById("qr-video-feed");
  if (videoEl) {
    videoEl.srcObject = null;
  }
}

function closeQrScanner() {
  stopCameraStream();
  document.getElementById("qr-camera-modal").classList.add("hidden");
}

function completeQrCheckIn() {
  closeQrScanner();

  const btn = document.getElementById("btn-checkin-action");
  const badge = document.getElementById("tracker-status-badge");
  const logs = document.getElementById("reminder-logs");

  isCheckedIn = true;
  badge.textContent = "Sedang Bekerja (QR & GPS Terverifikasi)";
  badge.className = "inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 mb-1.5";

  btn.innerHTML = `<i data-lucide="log-out" class="w-5 h-5"></i><span>Check-Out & Selesaikan Shift</span>`;
  btn.className = "w-full py-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md transition";

  const nowTime = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

  logs.innerHTML = `
    <div class="flex items-start gap-2.5 p-3 bg-emerald-50 rounded-xl">
      <i data-lucide="check-circle-2" class="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"></i>
      <div>
        <p class="font-semibold text-emerald-900">Scan QR Berhasil (${nowTime} WIT)</p>
        <p class="text-emerald-700 mt-0.5">Presensi masuk ${userProfile.name || "Mahasiswa"} tercatat pada QR Mitra UKM & GPS valid.</p>
      </div>
    </div>
  ` + logs.innerHTML;

  timerInterval = setInterval(() => {
    elapsedSeconds++;
    const hrs = String(Math.floor(elapsedSeconds / 3600)).padStart(2, "0");
    const mins = String(Math.floor((elapsedSeconds % 3600) / 60)).padStart(2, "0");
    const secs = String(elapsedSeconds % 60).padStart(2, "0");
    document.getElementById("work-timer").textContent = `${hrs}:${mins}:${secs}`;
  }, 1000);

  refreshIcons();
  showToast("QR Mitra UKM berhasil dipindai! Presensi Check-In tercatat.");
}

function completeCheckOut() {
  const btn = document.getElementById("btn-checkin-action");
  const badge = document.getElementById("tracker-status-badge");
  const logs = document.getElementById("reminder-logs");

  isCheckedIn = false;
  clearInterval(timerInterval);
  elapsedSeconds = 0;
  document.getElementById("work-timer").textContent = "00:00:00";

  badge.textContent = "Shift Selesai • Upah Cair";
  badge.className = "inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 mb-1.5";

  btn.innerHTML = `<i data-lucide="camera" class="w-5 h-5"></i><span>Scan QR Kehadiran di Tempat Kerja</span>`;
  btn.className = "w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md transition";

  completedShifts++;
  totalEarnings += activeShiftWage;
  document.getElementById("profile-completed-count").textContent = `${completedShifts} Shift`;
  updateWalletUI();

  const destLabel = `${userProfile.payoutProvider || "E-Wallet"} (${userProfile.payoutNumber || "-"})`;

  logs.innerHTML = `
    <div class="flex items-start gap-2.5 p-3 bg-indigo-50 rounded-xl">
      <i data-lucide="wallet" class="w-4 h-4 text-indigo-600 shrink-0 mt-0.5"></i>
      <div>
        <p class="font-semibold text-indigo-900">Shift Selesai • Upah Masuk ke Saldo</p>
        <p class="text-indigo-700 mt-0.5">Saldo ${formatRupiah(activeShiftWage)} masuk ke akun & siap ditarik ke ${destLabel}.</p>
      </div>
    </div>
  ` + logs.innerHTML;

  refreshIcons();
  showToast(`Check-Out berhasil! Upah ${formatRupiah(activeShiftWage)} masuk ke saldo.`);
}

// =========================================================
// PENGATURAN E-WALLET / REKENING & PENARIKAN SALDO
// =========================================================
function openPayoutEditModal() {
  document.getElementById("edit-payout-provider").value = userProfile.payoutProvider || "DANA";
  document.getElementById("edit-payout-number").value = userProfile.payoutNumber || "";
  document.getElementById("payout-edit-modal").classList.remove("hidden");
}

function closePayoutEditModal() {
  document.getElementById("payout-edit-modal").classList.add("hidden");
}

function savePayoutTarget() {
  const provider = document.getElementById("edit-payout-provider").value;
  const num = document.getElementById("edit-payout-number").value.trim();
  if (!num) {
    showToast("Masukkan nomor E-Wallet atau nomor rekening terlebih dahulu!");
    return;
  }
  userProfile.payoutProvider = provider;
  userProfile.payoutNumber = num;
  updateWalletUI();
  closePayoutEditModal();
  showToast(`Tujuan pencairan diperbarui ke ${provider} (${num}).`);
}

function openWithdrawModal() {
  if (!userProfile.payoutNumber) {
    showToast("Silakan isi nomor E-Wallet / rekening tujuan terlebih dahulu!");
    openPayoutEditModal();
    return;
  }
  document.getElementById("withdraw-available-balance").textContent = formatRupiah(totalEarnings);
  document.getElementById("withdraw-target-info").textContent = `Tujuan: ${userProfile.payoutProvider} • ${userProfile.payoutNumber}`;
  document.getElementById("withdraw-amount-input").value = totalEarnings > 0 ? totalEarnings : "";
  document.getElementById("withdraw-modal").classList.remove("hidden");
}

function closeWithdrawModal() {
  document.getElementById("withdraw-modal").classList.add("hidden");
}

function processWithdrawal() {
  const amount = parseInt(document.getElementById("withdraw-amount-input").value, 10);
  if (isNaN(amount) || amount <= 0) {
    showToast("Masukkan nominal penarikan yang valid!");
    return;
  }
  if (amount > totalEarnings) {
    showToast("Nominal penarikan melebihi saldo upah yang tersedia!");
    return;
  }

  totalEarnings -= amount;
  const nowStr = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  withdrawalLogs.unshift({
    amount,
    provider: userProfile.payoutProvider,
    account: userProfile.payoutNumber,
    time: nowStr
  });

  updateWalletUI();
  closeWithdrawModal();
  showToast(`Penarikan ${formatRupiah(amount)} ke ${userProfile.payoutProvider} (${userProfile.payoutNumber}) berhasil!`);
}

function showToast(msg) {
  const toast = document.getElementById("toast");
  document.getElementById("toast-message").textContent = msg;
  toast.classList.remove("hidden");
  setTimeout(() => {
    toast.classList.add("hidden");
  }, 3200);
}

window.addEventListener("DOMContentLoaded", () => {
  refreshIcons();
});
