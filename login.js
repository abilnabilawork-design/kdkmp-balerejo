const SUPABASE_URL = "https://weohfwnhtunabcjhrtpg.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_hHDL5Pge5kc7MYHgfTokRA_vuS-goDt";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);
const formLogin = document.getElementById("formLogin");
const pesanLogin = document.getElementById("pesanLogin");

formLogin.addEventListener("submit", async function (event) {
  event.preventDefault();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  pesanLogin.textContent = "Sedang memeriksa akun...";

  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;

    const { data: pengelola, error: roleError } = await supabaseClient
      .from("akun_pengelola")
      .select("nama_lengkap, role, status")
      .eq("auth_user_id", data.user.id)
      .single();

    if (roleError) throw roleError;

    if (pengelola.status !== "Aktif") {
      await supabaseClient.auth.signOut();
      throw new Error("Akun pengelola tidak aktif.");
    }

    if (pengelola.role === "Owner") {
      window.location.href = "dashboard-owner.html";
    } else if (pengelola.role === "Admin") {
      window.location.href = "dashboard-admin.html";
    } else {
      await supabaseClient.auth.signOut();
      throw new Error("Role akun tidak dikenali.");
    }

  } catch (error) {
    pesanLogin.textContent = error.message;
  }
});
