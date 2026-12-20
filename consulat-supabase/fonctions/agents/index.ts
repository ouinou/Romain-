// Fonction réservée aux agents connectés.
//   fichier : lien temporaire (2 minutes) vers une photo ou une pièce, avec trace dans le journal
//   comptes : création, réinitialisation du mot de passe, activation/désactivation (Consul général, administrateur)
import { createClient } from "npm:@supabase/supabase-js@2";

const ORIGINES = (Deno.env.get("ORIGINES_AUTORISEES") ?? "https://ouinou.github.io,http://127.0.0.1:8200").split(",").map((s) => s.trim());
const DOMAINE = "agents.cgtd.invalid"; // les identifiants sont convertis en adresses internes, jamais utilisées pour écrire
const ROLES = ["agent", "chef_service", "consul", "administrateur"];
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

Deno.serve(async (req) => {
  const origine = req.headers.get("origin") ?? "";
  const h: Record<string, string> = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", Vary: "Origin" };
  if (ORIGINES.includes(origine)) {
    h["Access-Control-Allow-Origin"] = origine;
    h["Access-Control-Allow-Methods"] = "POST, OPTIONS";
    h["Access-Control-Allow-Headers"] = "content-type, authorization, apikey, x-client-info";
  }
  const repondre = (code: number, corps: unknown) => new Response(JSON.stringify(corps), { status: code, headers: h });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  if (req.method !== "POST" || !ORIGINES.includes(origine)) return repondre(403, { ok: false, erreur: "Refusé." });

  // Qui appelle ? (jeton de session de l'agent)
  const jeton = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: u } = await admin.auth.getUser(jeton);
  if (!u?.user) return repondre(401, { ok: false, erreur: "Session expirée. Reconnectez-vous." });
  const { data: moi } = await admin.from("profils").select("*").eq("id", u.user.id).eq("actif", true).maybeSingle();
  if (!moi) return repondre(403, { ok: false, erreur: "Compte désactivé ou inconnu." });
  const journal = (action: string, cible?: string | null, detail?: string | null) =>
    admin.from("journal").insert({ utilisateur_id: moi.id, action, cible: cible ?? null, detail: detail?.slice(0, 255) ?? null });

  try {
    const d = await req.json();
    const action = new URL(req.url).searchParams.get("action");

    if (action === "fichier") {
      if (!["agent", "chef_service", "consul"].includes(moi.role)) return repondre(403, { ok: false, erreur: "Votre rôle ne donne pas accès aux dossiers." });
      let chemin: string | null = null, ref = "", nom = "";
      if (d.piece) {
        const { data: p } = await admin.from("pieces").select("fichier, nom_original, demandes(reference)").eq("id", d.piece).maybeSingle();
        // deno-lint-ignore no-explicit-any
        if (p) { chemin = p.fichier; nom = p.nom_original; ref = (p as any).demandes.reference; }
      } else if (d.photo) {
        const { data: dem } = await admin.from("demandes").select("photo, reference, nom").eq("id", d.photo).maybeSingle();
        if (dem?.photo) { chemin = dem.photo; ref = dem.reference; nom = `${dem.reference}_${dem.nom}_photo-4x4.jpg`; }
      }
      if (!chemin) return repondre(404, { ok: false, erreur: "Fichier introuvable." });
      const telecharger = !!d.telecharger;
      const { data: s, error } = await admin.storage.from("dossiers").createSignedUrl(chemin, 120, telecharger ? { download: d.piece ? `${ref}_${nom}` : nom } : undefined);
      if (error) throw error;
      if (telecharger) await journal(d.piece ? "telechargement_piece" : "telechargement_photo", ref, d.piece ? nom : null);
      return repondre(200, { ok: true, url: s.signedUrl });
    }

    if (action === "comptes") {
      if (!["consul", "administrateur"].includes(moi.role)) return repondre(403, { ok: false, erreur: "Votre rôle ne permet pas de gérer les comptes." });
      if (d.op === "creer") {
        const ident = String(d.identifiant ?? "").trim().toLowerCase();
        const nom = String(d.nom ?? "").trim().slice(0, 120);
        if (!/^[a-z0-9._-]{3,60}$/.test(ident)) return repondre(422, { ok: false, erreur: "Identifiant : 3 à 60 caractères, lettres minuscules, chiffres, point, tiret." });
        if (!nom || !ROLES.includes(d.role)) return repondre(422, { ok: false, erreur: "Indiquez le nom et le rôle." });
        const mdp = motDePasse();
        const { data: c, error } = await admin.auth.admin.createUser({ email: `${ident}@${DOMAINE}`, password: mdp, email_confirm: true });
        if (error) return repondre(422, { ok: false, erreur: /already|exists|registered/i.test(error.message) ? "Cet identifiant existe déjà." : error.message });
        await admin.from("profils").insert({ id: c.user.id, identifiant: ident, nom, role: d.role });
        await journal("compte_cree", ident, d.role);
        return repondre(200, { ok: true, identifiant: ident, mot_de_passe: mdp });
      }
      const { data: c } = await admin.from("profils").select("*").eq("id", d.id).maybeSingle();
      if (!c || c.id === moi.id) return repondre(422, { ok: false, erreur: "Opération impossible sur ce compte." });
      if (d.op === "reinitialiser") {
        const mdp = motDePasse();
        const { error } = await admin.auth.admin.updateUserById(c.id, { password: mdp });
        if (error) throw error;
        await admin.from("profils").update({ doit_changer: true }).eq("id", c.id);
        await journal("compte_modifie", c.identifiant, "Mot de passe réinitialisé");
        return repondre(200, { ok: true, identifiant: c.identifiant, mot_de_passe: mdp });
      }
      if (d.op === "activer" || d.op === "desactiver") {
        const actif = d.op === "activer";
        await admin.auth.admin.updateUserById(c.id, { ban_duration: actif ? "none" : "876000h" });
        await admin.from("profils").update({ actif }).eq("id", c.id);
        await journal("compte_modifie", c.identifiant, actif ? "Activé" : "Désactivé");
        return repondre(200, { ok: true });
      }
    }
    return repondre(404, { ok: false, erreur: "Action inconnue." });
  } catch (e) {
    console.error(e);
    return repondre(500, { ok: false, erreur: "Erreur du serveur." });
  }
});

function motDePasse(): string {
  const a = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const r = crypto.getRandomValues(new Uint8Array(12));
  return [...r].map((b) => a[b % a.length]).join("") + (10 + (crypto.getRandomValues(new Uint8Array(1))[0] % 90));
}
