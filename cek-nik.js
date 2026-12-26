
// KONEKSI SUPABASE
const SUPABASE_URL = "https://weohfwnhtunabcjhrtpg.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_hHDL5Pge5kc7MYHgfTokRA_vuS-goDt";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

const formCekNik = document.getElementById("formCekNik");
const inputNama = document.getElementById("namaWarga");
const hasilCekNik = document.getElementById("hasilCekNik");

// PENCARIAN NAMA DAN RIWAYAT PEMBELIAN
formCekNik.addEventListener("submit", async function (event) {
  event.preventDefault();

  const nama = inputNama.value.trim();

  if (nama.length < 3) {
    hasilCekNik.textContent =
      "Masukkan nama lengkap minimal 3 karakter.";
    return;
  }

  hasilCekNik.textContent = "Sedang mencari data warga...";

  try {
    // PENCARIAN NAMA MELALUI RPC
    const { data: warga, error } = await supabaseClient.rpc(
      "cari_nama_warga",
      { p_nama: nama }
    );

    if (error) throw error;

    if (!warga || warga.length === 0) {
      hasilCekNik.textContent = "Data warga tidak ditemukan.";
      return;
    }

    const daftarNama = [
      ...new Set(warga.map(item => item.nama_lengkap))
    ];

    hasilCekNik.innerHTML = `
      <h3 class="judul-hasil">Hasil Pencarian</h3>
      <p>Ditemukan ${daftarNama.length} nama warga.</p>
      <div id="daftarHasilWarga">
        <p>Sedang mengambil riwayat pembelian...</p>
      </div>
    `;

    const daftarHasil = document.getElementById("daftarHasilWarga");

    // AMBIL RIWAYAT PEMBELIAN MELALUI RPC
    const hasilRiwayat = await Promise.all(
      daftarNama.map(async namaWarga => {
        const { data, error } = await supabaseClient.rpc(
          "cari_riwayat_warga",
          { p_nama: namaWarga }
        );

        if (error) throw error;

        return {
          nama: namaWarga,
          riwayat: data || []
        };
      })
    );

    daftarHasil.innerHTML = hasilRiwayat.map(item => `
      <div class="hasil-warga">
        <div class="ikon-warga">
          <svg xmlns="http://www.w3.org/2000/svg"
            width="28" height="28" viewBox="0 0 24 24"
            fill="none" stroke="currentColor"
            stroke-width="1.8" stroke-linecap="round"
            stroke-linejoin="round">
            <circle cx="12" cy="8" r="4"/>
            <path d="M5 21v-2a7 7 0 0 1 14 0v2"/>
          </svg>
        </div>

        <div class="detail-warga">
          <span class="label-hasil">NAMA LENGKAP</span>
          <h4>${amanTeks(item.nama)}</h4>
          <span class="status-warga">
            <span class="titik-status"></span>
            Aktif
          </span>
        </div>

        <div class="riwayat-warga">
          <h4>Riwayat Pembelian</h4>

          ${
            item.riwayat.length > 0
              ? `
                <div class="tabel-riwayat">
                  <table>
                    <thead>
                      <tr>
                        <th>Tanggal</th>
                        <th>Produk</th>
                        <th>Jumlah</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${item.riwayat.map(transaksi => `
                        <tr>
                          <td>${formatTanggal(transaksi.tanggal)}</td>
                          <td>${amanTeks(transaksi.jenis_produk)}</td>
                          <td>${amanTeks(transaksi.jumlah)} ${amanTeks(transaksi.satuan)}</td>
                          <td>${amanTeks(transaksi.status_transaksi)}</td>
                        </tr>
                      `).join("")}
                    </tbody>
                  </table>
                </div>
              `
              : `<p>Belum ada riwayat pembelian.</p>`
          }
        </div>
      </div>
    `).join("");

  } catch (error) {
    console.error("Gagal mencari data warga:", error);

    hasilCekNik.textContent =
      "Gagal mengambil data. Pesan error: " + error.message;
  }
});

// FORMAT TANGGAL INDONESIA
function formatTanggal(tanggal) {
  if (!tanggal) return "-";

  const bagian = tanggal.split("-");

  if (bagian.length !== 3) return amanTeks(tanggal);

  return `${bagian[2]}/${bagian[1]}/${bagian[0]}`;
}

// MENGAMANKAN TEKS
function amanTeks(teks) {
  return String(teks ?? "").replace(/[&<>"']/g, karakter => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[karakter]);
}
