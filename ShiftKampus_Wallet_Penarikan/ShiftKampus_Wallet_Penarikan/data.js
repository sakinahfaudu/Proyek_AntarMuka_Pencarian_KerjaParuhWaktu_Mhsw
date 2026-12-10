// =========================================================
// DATA.JS - Awalnya Kosong & Template Shift yang Cocok per KRS
// =========================================================

// Awalnya kosong dari Senin sampai Sabtu agar saat presentasi
// kamu bisa memasukkan jadwal kuliah secara langsung dari nol.
const emptyClassSchedules = {
  Senin: [],
  Selasa: [],
  Rabu: [],
  Kamis: [],
  Jumat: [],
  Sabtu: []
};

let classSchedules = JSON.parse(JSON.stringify(emptyClassSchedules));

// Katalog lowongan shift yang akan dicocokkan dengan slot jam kosong
// dari jadwal kuliah yang kamu masukkan saat presentasi.
const shiftTemplates = [
  {
    id: 1,
    title: "Barista Paruh Waktu",
    company: "Kopi Kenangan Kampus",
    address: "Jl. Raya Kampus No. 12",
    day: "Rabu",
    startHour: 13,
    endHour: 17,
    wage: 85000,
    distance: "450 meter dari Kampus",
    category: "F&B / Kafe",
    booked: false
  },
  {
    id: 2,
    title: "Kasir & Pramuniaga",
    company: "Indomaret Gerbang Utama",
    address: "Depan Pintu Masuk Kampus",
    day: "Senin",
    startHour: 13,
    endHour: 17,
    wage: 80000,
    distance: "200 meter dari Kampus",
    category: "Retail",
    booked: false
  },
  {
    id: 3,
    title: "Admin Input Data Event",
    company: "Coworking Space Kreatif",
    address: "Jl. Pemuda No. 45",
    day: "Selasa",
    startHour: 14,
    endHour: 18,
    wage: 100000,
    distance: "1.1 km dari Kampus",
    category: "Administrasi",
    booked: false
  },
  {
    id: 4,
    title: "Staf Operasional & Kasir",
    company: "Minimarket Cendekia",
    address: "Jl. Pendidikan No. 8",
    day: "Kamis",
    startHour: 13,
    endHour: 17,
    wage: 85000,
    distance: "500 meter dari Kampus",
    category: "Retail",
    booked: false
  },
  {
    id: 5,
    title: "Asisten Fotokopi & Percetakan",
    company: "Print Express Mahasiswa",
    address: "Kompleks Ruko Cendekia",
    day: "Jumat",
    startHour: 13,
    endHour: 17,
    wage: 90000,
    distance: "150 meter dari Kampus",
    category: "Jasa & Percetakan",
    booked: false
  },
  {
    id: 6,
    title: "Kru Event & Ticketing",
    company: "Auditorium Graha Mahasiswa",
    address: "Area Pusat Kegiatan Mahasiswa",
    day: "Sabtu",
    startHour: 9,
    endHour: 15,
    wage: 150000,
    distance: "300 meter dari Kampus",
    category: "Event Organizer",
    booked: false
  }
];
