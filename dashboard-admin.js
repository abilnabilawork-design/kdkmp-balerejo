

const SUPABASE_URL = "https://weohfwnhtunabcjhrtpg.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_hHDL5Pge5kc7MYHgfTokRA_vuS-goDt";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

document.addEventListener("DOMContentLoaded", async () => {

  // CEK LOGIN DAN ROLE ADMIN
  async function cekAdmin() {
    const { data: { session }, error } =
      await supabaseClient.auth.getSession();

    if (error || !session) {
      window.location.href = "login.html";
      return false;
    }

    const { data: pengelola, error: roleError } =
      await supabaseClient
        .from("akun_pengelola")
        .select("nama_lengkap, role, status")
        .eq("auth_user_id", session.user.id)
        .maybeSingle();

    if (
      roleError ||
      !pengelola ||
      pengelola.role !== "Admin" ||
      pengelola.status !== "Aktif"
    ) {
      alert("Halaman ini hanya dapat diakses oleh Admin aktif.");

      await supabaseClient.auth.signOut();
      window.location.href = "login.html";
      return false;
    }

    document.getElementById("sapaanAdmin").textContent =
      `Halo, ${pengelola.nama_lengkap}!`;

    return true;
  }

  // LOGOUT
  document.getElementById("tombolLogout")
    .addEventListener("click", async () => {

      const { error } = await supabaseClient.auth.signOut();

      if (error) {
        alert("Gagal keluar: " + error.message);
        return;
      }

      window.location.href = "login.html";
    });

  await cekAdmin();

});
