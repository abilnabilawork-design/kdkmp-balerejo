
const SUPABASE_URL = "https://weohfwnhtunabcjhrtpg.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_hHDL5Pge5kc7MYHgfTokRA_vuS-goDt";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

const $ = id => document.getElementById(id);

const rupiah = angka => new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0
}).format(Number(angka) || 0);

const aman = teks => String(teks ?? "").replace(/[&<>"']/g, karakter => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;",
  '"': "&quot;", "'": "&#039;"
}[karakter]));

function tanggalLokal(date = new Date()) {
  const tahun = date.getFullYear();
  const bulan = String(date.getMonth() + 1).padStart(2, "0");
  const hari = String(date.getDate()).padStart(2, "0");
  return `${tahun}-${bulan}-${hari}`;
}

function rentangTanggal(tanggal) {
  const awal = new Date(`${tanggal}T00:00:00`);
  const akhir = new Date(awal);
  akhir.setDate(akhir.getDate() + 1);
  return {
    awal: awal.toISOString(),
    akhir: akhir.toISOString()
  };
}

let dataRekap = [];
let dataSetoran = [];
let dataOmzetManual = null;
async function cekOwner() {
  const { data: { session } } = await supabaseClient.auth.getSession();

  if (!session) {
    location.href = "login.html";
    return false;
  }

  const { data: akun, error } = await supabaseClient
    .from("akun_pengelola")
    .select("nama_lengkap, role, status")
    .eq("auth_user_id", session.user.id)
    .single();

  if (error || !akun || akun.role !== "Owner" || akun.status !== "Aktif") {
    alert("Akses hanya untuk Owner aktif.");
    await supabaseClient.auth.signOut();
    location.href = "login.html";
    return false;
  }

  if ($("namaPenyetor") && !$("namaPenyetor").value) {
    $("namaPenyetor").value = akun.nama_lengkap;
  }

  return true;
}

async function ambilOmzet(tanggal) {
  const { awal, akhir } = rentangTanggal(tanggal);

  const { data, error } = await supabaseClient
    .from("penjualan")
    .select("id, id_transaksi, tanggal, jenis_penjualan, nama_pembeli, total, metode_pembayaran, status")
    .gte("tanggal", awal)
    .lt("tanggal", akhir)
    .eq("status", "Berhasil")
    .order("tanggal", { ascending: true });

  if (error) throw error;
  return data || [];
}

async function ambilSetoran(tanggal) {
  const { data, error } = await supabaseClient
    .from("setoran_omzet")
    .select("*")
    .eq("tanggal", tanggal)
    .order("created_at", { ascending: true });

  if (error) throw error;
  return data || [];
}
async function ambilOmzetManual(tanggal) {
  const { data, error } = await supabaseClient
    .from("omzet_manual_harian")
    .select("*")
    .eq("tanggal", tanggal)
    .maybeSingle();

  if (error) throw error;
  return data;
}
function hitungRekap(data) {
  const umum = data.filter(x => x.jenis_penjualan === "Umum");
  const subsidi = data.filter(x => x.jenis_penjualan === "Subsidi");

  return {
    umum: umum.reduce((a, x) => a + Number(x.total), 0),
    subsidi: subsidi.reduce((a, x) => a + Number(x.total), 0),
    total: data.reduce((a, x) => a + Number(x.total), 0),
    jumlahUmum: umum.length,
    jumlahSubsidi: subsidi.length
  };
}

async function muatHalaman() {
  const tanggal = $("tanggalRekap").value || tanggalLokal();

  try {
    const [penjualan, setoran, manual] = await Promise.all([
      ambilOmzet(tanggal),
      ambilSetoran(tanggal),
      ambilOmzetManual(tanggal)
    ]);

    dataRekap = penjualan;
    dataSetoran = setoran;
    dataOmzetManual = manual;

    const rekap = hitungRekap(penjualan);
    const tambahanManual = Number(manual?.tambahan_omzet || 0);
    const totalOmzet = rekap.total + tambahanManual;

    const totalDisetor = setoran.reduce(
      (a, x) => a + Number(x.jumlah_disetor),
      0
    );

    const sisa = Math.max(0, totalOmzet - totalDisetor);

    $("isiRekap").innerHTML = `
      <tr>
        <td>Penjualan Umum</td>
        <td>${rekap.jumlahUmum}</td>
        <td>${rupiah(rekap.umum)}</td>
      </tr>
      <tr>
        <td>Penjualan Subsidi</td>
        <td>${rekap.jumlahSubsidi}</td>
        <td>${rupiah(rekap.subsidi)}</td>
      </tr>
      <tr>
        <td>Tambahan Omzet Manual</td>
        <td>-</td>
        <td>
  ${rupiah(tambahanManual)}
  ${
    manual?.bukti_close_shift_path
      ? `<button type="button" class="btn-tambah-keranjang"
          onclick="lihatBuktiCloseShift()">Lihat Bukti</button>`
      : ""
  }
</td>
      </tr>
      <tr>
        <th colspan="2">TOTAL OMZET</th>
        <th>${rupiah(totalOmzet)}</th>
      </tr>
    `;

    $("omzetHariIni").textContent = rupiah(totalOmzet);
    $("omzetUmum").textContent = rupiah(rekap.umum);
    $("omzetSubsidi").textContent = rupiah(rekap.subsidi);
    $("belumDisetor").textContent = rupiah(sisa);

    tampilkanSetoran(setoran, totalOmzet);

  } catch (error) {
    console.error(error);

    $("isiRekap").innerHTML =
      `<tr><td colspan="3">Gagal memuat rekap: ${aman(error.message)}</td></tr>`;

    $("riwayatSetoran").innerHTML =
      `<tr><td colspan="6">Gagal memuat riwayat setoran.</td></tr>`;
  }
}

async function muatRingkasanHariIni() {
  try {
    const hariIni = tanggalLokal();

    const [penjualan, setoran, manual] = await Promise.all([
      ambilOmzet(hariIni),
      ambilSetoran(hariIni),
      ambilOmzetManual(hariIni)
    ]);

    const rekap = hitungRekap(penjualan);
    const totalOmzet =
      rekap.total + Number(manual?.tambahan_omzet || 0);

    const totalSetoran = setoran.reduce(
      (a, x) => a + Number(x.jumlah_disetor),
      0
    );

    $("omzetHariIni").textContent = rupiah(totalOmzet);
    $("omzetUmum").textContent = rupiah(rekap.umum);
    $("omzetSubsidi").textContent = rupiah(rekap.subsidi);
    $("belumDisetor").textContent =
      rupiah(Math.max(0, totalOmzet - totalSetoran));

  } catch (error) {
    console.error("Ringkasan hari ini:", error);
  }
}
async function simpanOmzetManual() {
  const tanggal = $("tanggalOmzetManual").value;
  const tambahan = Number($("tambahanOmzetManual").value);
  const file = $("buktiCloseShift").files[0];
  const keterangan = $("keteranganOmzetManual").value.trim();

  if (!tanggal || !Number.isFinite(tambahan) || tambahan < 0 || !file) {
    $("pesanOmzetManual").textContent =
      "Lengkapi tanggal, nominal tambahan, dan bukti Close Shift.";
    return;
  }

  if (
    !["image/jpeg", "image/png", "application/pdf"].includes(file.type) ||
    file.size > 10 * 1024 * 1024
  ) {
    $("pesanOmzetManual").textContent =
      "File harus JPG, PNG, atau PDF dan maksimal 10 MB.";
    return;
  }

  const tombol = $("tombolSimpanOmzetManual");
  tombol.disabled = true;
  $("pesanOmzetManual").textContent = "Mengunggah bukti Close Shift...";

  let path = null;

  try {
    const { data: { user }, error: userError } =
      await supabaseClient.auth.getUser();

    if (userError || !user) {
      throw new Error("Sesi login tidak ditemukan. Silakan login kembali.");
    }

    const namaFile = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");

    path = `${user.id}/omzet/${tanggal}/${Date.now()}-${namaFile}`;

    const { error: uploadError } = await supabaseClient.storage
      .from("arsip-omzet")
      .upload(path, file, {
        upsert: false,
        contentType: file.type
      });

    if (uploadError) throw uploadError;

    const { data, error } = await supabaseClient.rpc(
      "simpan_omzet_manual",
      {
        p_tanggal: tanggal,
        p_tambahan: tambahan,
        p_bukti_path: path,
        p_keterangan: keterangan
      }
    );

    if (error) throw error;

    $("pesanOmzetManual").textContent =
      `Omzet manual berhasil disimpan. Total omzet: ${rupiah(data.total_omzet)}.`;

    $("tambahanOmzetManual").value = "";
    $("buktiCloseShift").value = "";
    $("keteranganOmzetManual").value = "";

    $("tanggalRekap").value = tanggal;

    await muatHalaman();
    await muatRingkasanHariIni();

  } catch (error) {
    if (path) {
      await supabaseClient.storage
        .from("arsip-omzet")
        .remove([path]);
    }

    $("pesanOmzetManual").textContent = error.message;

  } finally {
    tombol.disabled = false;
  }
}
function tampilkanSetoran(data, totalOmzet) {
  if (!data.length) {
    $("riwayatSetoran").innerHTML =
      `<tr><td colspan="6">Belum ada setoran pada tanggal ini.</td></tr>`;
    return;
  }

  let akumulasiSetoran = 0;

  $("riwayatSetoran").innerHTML = data.map((item, index) => {
    akumulasiSetoran += Number(item.jumlah_disetor);

    const sisa = Math.max(0, totalOmzet - akumulasiSetoran);

    return `
      <tr>
        <td>${aman(item.tanggal)}</td>
        <td>${rupiah(totalOmzet)}</td>
        <td>${rupiah(item.jumlah_disetor)}</td>
        <td>${rupiah(sisa)}</td>
        <td>${aman(item.status)}</td>
        <td>
          <button class="btn-hapus-item" type="button"
            onclick="cetakBuktiSetoran(${index})">
            Cetak Bukti
          </button>

          <button class="btn-tambah-keranjang" type="button"
            onclick="lihatBuktiSetoran(${index})">
            Lihat Lampiran
          </button>
        </td>
      </tr>
    `;
  }).join("");
}

async function simpanSetoran() {
  const tanggalOmzet = $("tanggalOmzetSetoran").value;
  const tanggalSetoran = $("tanggalSetoran").value;
  const jumlah = Number($("jumlahSetoran").value);
  const metode = $("metodeSetoran").value;
  const nama = $("namaPenyetor").value.trim();
  const keterangan = $("keteranganSetoran").value.trim();
  const file = $("buktiSetoran").files[0];

  if (
    !tanggalOmzet ||
    !tanggalSetoran ||
    !Number.isFinite(jumlah) ||
    jumlah <= 0 ||
    !nama ||
    !file
  ) {
    $("pesanSetoran").textContent =
      "Lengkapi tanggal omzet, tanggal setoran, jumlah, nama, dan bukti setoran.";
    return;
  }

  if (
    !["image/jpeg", "image/png", "application/pdf"].includes(file.type) ||
    file.size > 10 * 1024 * 1024
  ) {
    $("pesanSetoran").textContent =
      "File bukti harus JPG, PNG, atau PDF dan maksimal 10 MB.";
    return;
  }

  const tombol = $("tombolSimpanSetoran");
  tombol.disabled = true;
  $("pesanSetoran").textContent = "Mengunggah bukti setoran...";

  let path = null;

  try {
    const { data: { user }, error: userError } =
      await supabaseClient.auth.getUser();

    if (userError || !user) {
      throw new Error("Sesi login tidak ditemukan. Silakan login kembali.");
    }

    const namaFile = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");

    path = `${user.id}/setoran/${tanggalOmzet}/${Date.now()}-${namaFile}`;

    const { error: uploadError } = await supabaseClient.storage
      .from("arsip-omzet")
      .upload(path, file, {
        upsert: false,
        contentType: file.type
      });

    if (uploadError) throw uploadError;

    const { data, error } = await supabaseClient.rpc(
      "simpan_setoran_omzet_v2",
      {
        p_tanggal_omzet: tanggalOmzet,
        p_tanggal_setoran: tanggalSetoran,
        p_jumlah: jumlah,
        p_metode: metode,
        p_nama: nama,
        p_keterangan: keterangan,
        p_bukti_path: path
      }
    );

    if (error) throw error;

    $("pesanSetoran").textContent =
      `Setoran berhasil disimpan. Status: ${data.status}.`;

    $("jumlahSetoran").value = "";
    $("keteranganSetoran").value = "";
    $("buktiSetoran").value = "";

    $("tanggalRekap").value = tanggalOmzet;

    await muatHalaman();
    await muatRingkasanHariIni();

  } catch (error) {
    if (path) {
      await supabaseClient.storage
        .from("arsip-omzet")
        .remove([path]);
    }

    $("pesanSetoran").textContent = error.message;

  } finally {
    tombol.disabled = false;
  }
}

function cetakSlipOmzet() {
  const tanggal = $("tanggalRekap").value;
  const rekap = hitungRekap(dataRekap);
  const tambahanManual =
    Number(dataOmzetManual?.tambahan_omzet || 0);

  const totalOmzet = rekap.total + tambahanManual;

  const tanggalFormat = new Date(tanggal + "T00:00:00")
    .toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric"
    });

  const isi = `
    <div class="info-tanggal">
      <span>Tanggal laporan</span>
      <strong>${aman(tanggalFormat)}</strong>
    </div>

    <h3 class="subjudul">Rincian Omzet Penjualan</h3>

    <table class="tabel-omzet">
      <tr>
        <td>Penjualan Umum</td>
        <td>${rupiah(rekap.umum)}</td>
      </tr>
      <tr>
        <td>Penjualan Subsidi</td>
        <td>${rupiah(rekap.subsidi)}</td>
      </tr>
      <tr>
        <td>Tambahan Omzet Manual</td>
        <td>${rupiah(tambahanManual)}</td>
      </tr>
      <tr class="baris-total">
        <td>Total Omzet</td>
        <td>${rupiah(totalOmzet)}</td>
      </tr>
    </table>

    <div class="jumlah-transaksi">
      <span>Jumlah transaksi website</span>
      <strong>${dataRekap.length} transaksi</strong>
    </div>
  `;

  cetakDokumen("SLIP OMZET PENJUALAN", isi);
}

function cetakDokumen(judul, isi) {
  const popup = window.open("", "_blank", "width=900,height=750");
const logoUrl = new URL(
  "images/logo-kdkmp-fixed.png",
  window.location.href
).href;
  if (!popup) {
    alert("Izinkan pop-up pada browser untuk mencetak dokumen.");
    return;
  }

  popup.document.open();
  popup.document.write(`
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${judul}</title>

      <style>
        * {
          box-sizing: border-box;
        }

        body {
          margin: 0;
          padding: 35px;
          background: #eee9e7;
          font-family: Arial, sans-serif;
          color: #302326;
        }

        .dokumen {
  width: 210mm;
  min-height: 297mm;
  margin: 0 auto;
  padding: 20mm;
  background: #fff;
  box-shadow: 0 4px 25px rgba(0,0,0,.10);
  box-sizing: border-box;
}

        .kop {
          display: flex;
          align-items: center;
          gap: 18px;
          padding-bottom: 22px;
          border-bottom: 3px solid #631327;
        }

       .logo {
  width: 70px;
  height: 70px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #631327;
  color: white;
  font-size: 19px;
  font-weight: bold;
}

        .identitas h2 {
          margin: 0 0 7px;
          color: #631327;
          font-size: 21px;
          letter-spacing: .5px;
        }

        .identitas p {
          margin: 0;
          color: #666;
          font-size: 12px;
        }

        .judul {
          margin: 35px 0 28px;
          text-align: center;
          color: #631327;
          font-size: 19px;
          letter-spacing: 1px;
        }

        .info-tanggal {
          display: flex;
          justify-content: space-between;
          padding: 13px 16px;
          margin-bottom: 30px;
          background: #f7f2f0;
          border-radius: 6px;
          font-size: 13px;
        }

        .subjudul {
          margin: 0 0 15px;
          color: #631327;
          font-size: 15px;
        }

        .tabel-omzet {
          width: 100%;
          border-collapse: collapse;
          font-size: 14px;
        }

        .tabel-omzet td {
          padding: 17px 14px;
          border-bottom: 1px solid #e8dfe0;
        }

        .tabel-omzet td:last-child {
          text-align: right;
          font-weight: 600;
        }

        .baris-total td {
          padding: 20px 14px;
          background: #631327;
          color: white;
          font-size: 16px;
          font-weight: bold;
          border: none;
        }

        .jumlah-transaksi {
          display: flex;
          justify-content: space-between;
          margin-top: 22px;
          padding: 15px;
          border: 1px solid #e8dfe0;
          border-radius: 6px;
          font-size: 13px;
        }

        .tanda-tangan {
  display: flex;
  justify-content: flex-end;
  margin-top: 35px;
  page-break-inside: avoid;
}

.kolom-ttd {
  width: 220px;
  text-align: center;
  font-size: 12px;
}

.kolom-ttd p {
  margin: 0 0 5px;
}

.kolom-ttd .garis {
  height: 55px;
}

        .garis {
          height: 75px;
          border-bottom: 1px solid #333;
          margin-bottom: 8px;
        }

        .footer {
          margin-top: 55px;
          padding-top: 15px;
          border-top: 1px solid #ddd;
          text-align: center;
          color: #888;
          font-size: 11px;
        }

        .tombol-cetak {
          display: block;
          margin: 25px auto;
          padding: 12px 30px;
          border: none;
          border-radius: 6px;
          background: #631327;
          color: white;
          font-size: 14px;
          cursor: pointer;
        }

        .tombol-cetak:hover {
          background: #8e2a3a;
        }

        @page {
  size: A4 portrait;
  margin: 0;
}

        @media print {
          body {
            padding: 0;
            background: white;
          }

          .dokumen {
  width: 210mm;
  min-height: 297mm;
  margin: 0;
  padding: 20mm;
  box-shadow: none;
}

          .tombol-cetak {
            display: none;
          }
        }
      </style>
    </head>

    <body>
      <div class="dokumen">
        <div class="kop">
          <img
  src="${logoUrl}"
  alt="Logo Koperasi Desa Merah Putih"
  width="65"
  height="65"
  style="width:65px !important;height:65px !important;max-width:65px !important;max-height:65px !important;object-fit:contain;flex-shrink:0;display:block;"
>
          <div class="identitas">
            <h2>GERAI KDKMP BALEREJO</h2>
            <p>Koperasi Desa/Kelurahan Merah Putih</p>
            <p>Balerejo</p>
          </div>
        </div>

        <h1 class="judul">${judul}</h1>

        <div class="isi">
          ${isi}
        </div>

        <div class="tanda-tangan">
  <div class="kolom-ttd">
    <p>Balerejo, ${new Date().toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric"
    })}</p>
    <p>Pengelola Gerai,</p>
    <div class="garis"></div>
    <strong>Gerai KDKMP Balerejo</strong>
  </div>
</div>

        <div class="footer">
          Dokumen ini diterbitkan oleh sistem administrasi Gerai KDKMP Balerejo.
        </div>
      </div>

      <button class="tombol-cetak" onclick="window.print()">
        Cetak Dokumen
      </button>
    </body>
    </html>
  `);

  popup.document.close();
}


function cetakBuktiSetoran(index) {
  const item = dataSetoran[index];
  if (!item) return;

  const formatTanggal = (tanggal) => {
    if (!tanggal || tanggal === "-") return "-";

    const d = new Date(tanggal);

    return Number.isNaN(d.getTime())
      ? "-"
      : d.toLocaleDateString("id-ID", {
          day: "numeric",
          month: "long",
          year: "numeric"
        });
  };

  const tanggalOmzet = formatTanggal(item.tanggal);
  const tanggalSetoran = formatTanggal(item.tanggal_setoran);

  const isi = `
    <div class="bukti-setoran">

      <div class="identitas-gerai">
        <h2>GERAI KDKMP BALEREJO</h2>
        <p>Bukti Penerimaan Setoran Omzet</p>
      </div>

      <hr>

      <table class="tabel-bukti">
        <tr>
          <td>Tanggal omzet</td>
          <td>${aman(tanggalOmzet)}</td>
        </tr>
        <tr>
          <td>Tanggal setoran</td>
          <td>${aman(tanggalSetoran)}</td>
        </tr>
        <tr>
          <td>Nama penyetor</td>
          <td>${aman(item.nama_penyetor || "-")}</td>
        </tr>
        <tr>
          <td>Metode pembayaran</td>
          <td>${aman(item.metode_setoran || "-")}</td>
        </tr>
      </table>

      <div class="nominal-bukti">
        <span>JUMLAH SETORAN</span>
        <h2>${rupiah(item.jumlah_disetor)}</h2>
      </div>

      <div class="status-bukti">
        <span>Status setoran</span>
        <strong>${aman(item.status || "-")}</strong>
      </div>

      <p class="keterangan-bukti">
        <strong>Keterangan:</strong><br>
        ${aman(item.keterangan || "-")}
      </p>

      <div class="ttd-bukti">
        <div>
          <p>Penyetor,</p>
          <br><br><br>
          <strong>${aman(item.nama_penyetor || "-")}</strong>
        </div>

        <div>
          <p>Balerejo, ${formatTanggal(new Date().toISOString())}</p>
          <p>Penerima,</p>
          <br><br><br>
          <strong>Pengelola Gerai</strong>
        </div>
      </div>

    </div>
  `;

  cetakDokumen("BUKTI SETORAN OMZET", isi);
}

function tanggalWIB(nilai) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date(nilai));
}

async function exportLaporanExcel() {
  const mulai = $("tanggalMulaiExcel").value;
  const akhir = $("tanggalAkhirExcel").value;
  const pesan = $("pesanExportExcel");
  const tombol = $("tombolExportExcel");

  if (!mulai || !akhir) {
    pesan.textContent = "Pilih tanggal awal dan akhir dahulu.";
    return;
  }

  if (mulai > akhir) {
    pesan.textContent = "Tanggal awal tidak boleh melebihi tanggal akhir.";
    return;
  }

  tombol.disabled = true;
  pesan.textContent = "Sedang menyiapkan laporan Excel...";

  try {
    if (!window.XLSX) {
      throw new Error("Library Excel belum berhasil dimuat. Muat ulang halaman.");
    }

    const batasAwal = new Date(`${mulai}T00:00:00`);
    const batasAkhir = new Date(`${akhir}T00:00:00`);
    batasAkhir.setDate(batasAkhir.getDate() + 1);

    const awalISO = batasAwal.toISOString();
    const akhirISO = batasAkhir.toISOString();

    const [penjualanRes, manualRes, setoranRes] = await Promise.all([
      supabaseClient
        .from("penjualan")
        .select("id_transaksi,tanggal,jenis_penjualan,nama_pembeli,total,metode_pembayaran,status")
        .gte("tanggal", awalISO)
        .lt("tanggal", akhirISO)
        .eq("status", "Berhasil")
        .order("tanggal"),

      supabaseClient
        .from("omzet_manual_harian")
        .select("tanggal,tambahan_omzet,keterangan,bukti_close_shift_path")
        .gte("tanggal", mulai)
        .lte("tanggal", akhir)
        .order("tanggal"),

      supabaseClient
        .from("setoran_omzet")
        .select("tanggal,tanggal_setoran,jumlah_disetor,metode_setoran,nama_penyetor,keterangan,status,bukti_setoran_path")
        .gte("tanggal", mulai)
        .lte("tanggal", akhir)
        .order("tanggal_setoran")
    ]);

    if (penjualanRes.error) throw penjualanRes.error;
    if (manualRes.error) throw manualRes.error;
    if (setoranRes.error) throw setoranRes.error;

    const penjualan = penjualanRes.data || [];
    const manual = manualRes.data || [];
    const setoran = setoranRes.data || [];

    const manualMap = new Map(
      manual.map(x => [x.tanggal, x])
    );

    const penjualanMap = new Map();
    const setoranMap = new Map();

    penjualan.forEach(x => {
      const tanggal = tanggalWIB(x.tanggal);

      if (!penjualanMap.has(tanggal)) {
        penjualanMap.set(tanggal, { umum: 0, subsidi: 0 });
      }

      const rekap = penjualanMap.get(tanggal);

      if (x.jenis_penjualan === "Umum") {
        rekap.umum += Number(x.total || 0);
      } else if (x.jenis_penjualan === "Subsidi") {
        rekap.subsidi += Number(x.total || 0);
      }
    });

    setoran.forEach(x => {
      const tanggal = x.tanggal;
      setoranMap.set(
        tanggal,
        (setoranMap.get(tanggal) || 0) + Number(x.jumlah_disetor || 0)
      );
    });

    const sheetRekap = [];
    const cursor = new Date(`${mulai}T00:00:00Z`);
    const batas = new Date(`${akhir}T00:00:00Z`);

    while (cursor <= batas) {
      const tanggal = cursor.toISOString().slice(0, 10);
      const jual = penjualanMap.get(tanggal) || { umum: 0, subsidi: 0 };
      const tambahan = Number(manualMap.get(tanggal)?.tambahan_omzet || 0);
      const total = jual.umum + jual.subsidi + tambahan;
      const disetor = setoranMap.get(tanggal) || 0;

      sheetRekap.push({
        "Tanggal": tanggal,
        "Penjualan Umum": jual.umum,
        "Penjualan Subsidi": jual.subsidi,
        "Tambahan Omzet Manual": tambahan,
        "Total Omzet": total,
        "Total Disetor": disetor,
        "Sisa Belum Disetor": Math.max(0, total - disetor)
      });

      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    const sheetTransaksi = penjualan.map(x => ({
      "ID Transaksi": x.id_transaksi || "",
      "Tanggal": tanggalWIB(x.tanggal),
      "Jenis Penjualan": x.jenis_penjualan,
      "Nama Pembeli": x.nama_pembeli || "",
      "Metode Pembayaran": x.metode_pembayaran || "",
      "Total": Number(x.total || 0),
      "Status": x.status
    }));

    const sheetManual = manual.map(x => ({
      "Tanggal Omzet": x.tanggal,
      "Tambahan Omzet": Number(x.tambahan_omzet || 0),
      "Keterangan": x.keterangan || "",
      "Referensi Bukti Close Shift": x.bukti_close_shift_path || ""
    }));

    const sheetSetoran = setoran.map(x => ({
      "Tanggal Omzet": x.tanggal,
      "Tanggal Setoran": x.tanggal_setoran
        ? tanggalWIB(x.tanggal_setoran) : "",
      "Jumlah Setoran": Number(x.jumlah_disetor || 0),
      "Metode Setoran": x.metode_setoran || "",
      "Nama Penyetor": x.nama_penyetor || "",
      "Keterangan": x.keterangan || "",
      "Status": x.status || "",
      "Referensi Bukti Setoran": x.bukti_setoran_path || ""
    }));

    const wb = XLSX.utils.book_new();

    function tambahSheet(nama, data, lebar) {
      const ws = XLSX.utils.json_to_sheet(data);
      ws["!cols"] = lebar.map(w => ({ wch: w }));
      XLSX.utils.book_append_sheet(wb, ws, nama);
    }

    tambahSheet("Rekap Omzet", sheetRekap, [16, 20, 20, 24, 20, 20, 24]);
    tambahSheet("Detail Transaksi", sheetTransaksi, [24, 16, 20, 25, 22, 18, 15]);
    tambahSheet("Omzet Manual", sheetManual, [16, 20, 35, 55]);
    tambahSheet("Riwayat Setoran", sheetSetoran, [16, 18, 20, 20, 25, 35, 15, 55]);

    const namaFile = `Laporan_KDKMP_${mulai}_s.d_${akhir}.xlsx`;

    XLSX.writeFile(wb, namaFile);

    pesan.textContent = "Berhasil! File Excel sudah diunduh.";

  } catch (error) {
    console.error(error);
    pesan.textContent = "Gagal membuat Excel: " + error.message;

  } finally {
    tombol.disabled = false;
  }
}

async function mulai() {
  const hariIni = tanggalLokal();

  if ($("tanggalRekap") && !$("tanggalRekap").value) {
    $("tanggalRekap").value = hariIni;
  }

  if ($("tanggalOmzetManual")) {
    $("tanggalOmzetManual").value = hariIni;
  }

  if ($("tanggalOmzetSetoran")) {
    $("tanggalOmzetSetoran").value = hariIni;
  }

  if ($("tanggalSetoran")) {
    $("tanggalSetoran").value = hariIni;
  }

  $("tombolSimpanSetoran")?.addEventListener(
    "click",
    simpanSetoran
  );

  $("tombolSimpanOmzetManual")?.addEventListener(
    "click",
    simpanOmzetManual
  );

  $("tombolSlip")?.addEventListener(
    "click",
    cetakSlipOmzet
  );
$("tombolExportExcel")?.addEventListener(
  "click",
  exportLaporanExcel
);
  $("tanggalRekap")?.addEventListener(
    "change",
    muatHalaman
  );

  if (await cekOwner()) {
    await muatHalaman();
    await muatRingkasanHariIni();
  }
}
document.addEventListener("DOMContentLoaded", () => {
  const tombol = document.getElementById("tombolExportExcel");

  if (tombol) {
    tombol.addEventListener("click", () => {
      exportLaporanExcel();
    });
  }
});

mulai();

async function bukaLampiran(path) {
  if (!path) {
    alert("Lampiran belum tersedia.");
    return;
  }

  try {
    const { data, error } = await supabaseClient.storage
      .from("arsip-omzet")
      .createSignedUrl(path, 60);

    if (error) throw error;

    window.open(data.signedUrl, "_blank");

  } catch (error) {
    alert("Gagal membuka lampiran: " + error.message);
  }
}

async function lihatBuktiSetoran(index) {
  const item = dataSetoran[index];
  if (!item) return;

  await bukaLampiran(item.bukti_setoran_path);
}

async function lihatBuktiCloseShift() {
  if (!dataOmzetManual) return;

  await bukaLampiran(dataOmzetManual.bukti_close_shift_path);
}