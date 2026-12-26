
const SUPABASE_URL = "https://weohfwnhtunabcjhrtpg.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_hHDL5Pge5kc7MYHgfTokRA_vuS-goDt";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

const $ = id => document.getElementById(id);

const rupiah = angka =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(Number(angka || 0));

function tanggalLokal() {
  const sekarang = new Date();
  const offset = sekarang.getTimezoneOffset() * 60000;
  return new Date(sekarang.getTime() - offset)
    .toISOString().slice(0, 10);
}

function tanggalWIB(nilai) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date(nilai));
}

function aman(nilai) {
  return String(nilai ?? "").replace(/[&<>"']/g, karakter => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[karakter]);
}


async function cekOwner() {
  const {
    data: { session },
    error: sessionError
  } = await supabaseClient.auth.getSession();

  if (sessionError || !session) {
    window.location.href = "login.html";
    return false;
  }

  const { data: akun, error } = await supabaseClient
    .from("akun_pengelola")
    .select("nama_lengkap, role, status")
    .eq("auth_user_id", session.user.id)
    .single();

  if (
    error ||
    !akun ||
    akun.role !== "Owner" ||
    akun.status !== "Aktif"
  ) {
    alert("Akses hanya untuk Owner yang aktif.");
    await supabaseClient.auth.signOut();
    window.location.href = "login.html";
    return false;
  }

  if ($("namaOwner")) {
    $("namaOwner").textContent = akun.nama_lengkap;
  }

  return true;
}


async function muatLaporan() {
  const awal = $("tanggalMulai").value;
  const akhir = $("tanggalAkhir").value;
  const pesan = $("pesanLaporan");

  if (!awal || !akhir) {
    pesan.textContent = "Pilih tanggal awal dan akhir.";
    return;
  }

  if (awal > akhir) {
    pesan.textContent = "Tanggal awal tidak boleh melebihi tanggal akhir.";
    return;
  }

  $("tombolTampilkan").disabled = true;
  pesan.textContent = "Memuat laporan...";

  try {
    const awalISO = new Date(`${awal}T00:00:00+07:00`).toISOString();
    const akhirISO = new Date(
      new Date(`${akhir}T00:00:00+07:00`).getTime() +
      86400000
    ).toISOString();

    const [jualRes, manualRes] = await Promise.all([
      supabaseClient
        .from("penjualan")
        .select("id,id_transaksi,tanggal,jenis_penjualan,nama_pembeli,total,metode_pembayaran,status")
        .gte("tanggal", awalISO)
        .lt("tanggal", akhirISO)
        .eq("status", "Berhasil")
        .order("tanggal"),

      supabaseClient
        .from("omzet_manual_harian")
        .select("tanggal,tambahan_omzet,keterangan")
        .gte("tanggal", awal)
        .lte("tanggal", akhir)
        .order("tanggal")
    ]);

    if (jualRes.error) throw jualRes.error;
    if (manualRes.error) throw manualRes.error;

    const penjualan = jualRes.data || [];
    const manual = manualRes.data || [];

    let umum = 0;
    let subsidi = 0;
    let totalManual = 0;

    const harian = {};

    penjualan.forEach(item => {
      const tanggal = tanggalWIB(item.tanggal);

      if (!harian[tanggal]) {
        harian[tanggal] = {
          transaksi: 0,
          umum: 0,
          subsidi: 0
        };
      }

      harian[tanggal].transaksi++;

      if (item.jenis_penjualan === "Umum") {
        umum += Number(item.total || 0);
        harian[tanggal].umum += Number(item.total || 0);
      }

      if (item.jenis_penjualan === "Subsidi") {
        subsidi += Number(item.total || 0);
        harian[tanggal].subsidi += Number(item.total || 0);
      }
    });

    const manualMap = {};

    manual.forEach(item => {
      const tanggal = item.tanggal;
      const jumlah = Number(item.tambahan_omzet || 0);

      totalManual += jumlah;
      manualMap[tanggal] = (manualMap[tanggal] || 0) + jumlah;
    });

    $("laporanUmum").textContent = rupiah(umum);
    $("laporanSubsidi").textContent = rupiah(subsidi);
    $("laporanManual").textContent = rupiah(totalManual);
    $("laporanTotalOmzet").textContent =
      rupiah(umum + subsidi + totalManual);

    const semuaTanggal = new Set([
      ...Object.keys(harian),
      ...Object.keys(manualMap)
    ]);

    const daftar = [...semuaTanggal].sort();

    $("isiLaporanPenjualan").innerHTML = daftar.length
      ? daftar.map(tanggal => {
          const data = harian[tanggal] || {
            transaksi: 0,
            umum: 0,
            subsidi: 0
          };

          const total = data.umum + data.subsidi;

          return `
            <tr>
              <td>${aman(tanggal)}</td>
              <td>${data.transaksi}</td>
              <td>${rupiah(data.umum)}</td>
              <td>${rupiah(data.subsidi)}</td>
              <td>${rupiah(total)}</td>
            </tr>
          `;
        }).join("")
      : `<tr><td colspan="5">Tidak ada transaksi pada periode ini.</td></tr>`;

    pesan.textContent =
      `Laporan berhasil dimuat. ${penjualan.length} transaksi ditemukan.`;

  } catch (error) {
    console.error(error);
    pesan.textContent = "Gagal memuat laporan: " + error.message;
  } finally {
    $("tombolTampilkan").disabled = false;
  }
}

function cetakLaporan() {
  window.print();
}

async function mulai() {
  const hariIni = tanggalLokal();

  $("tanggalMulai").value = hariIni;
  $("tanggalAkhir").value = hariIni;

  $("tombolTampilkan").addEventListener("click", muatLaporan);
  $("tombolCetakLaporan").addEventListener("click", cetakLaporan);

  $("tombolLogout").addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
    window.location.href = "login.html";
  });

  if (await cekOwner()) {
    await muatLaporan();
  }
}

mulai();
