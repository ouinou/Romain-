// Fonction publique, appelée par les formulaires du site du Consulat.
//   POST ?action=deposer : enregistre une demande (réponses, photo, pièces), renvoie sa référence
//   POST ?action=suivre  : renvoie l'état d'une demande (référence + date de naissance)
import { createClient } from "npm:@supabase/supabase-js@2";

const ORIGINES = (Deno.env.get("ORIGINES_AUTORISEES") ?? "https://ouinou.github.io,http://127.0.0.1:8200").split(",").map((s) => s.trim());
const MAX_PIECE = 5 * 1024 * 1024;
const MAX_PHOTO = 3 * 1024 * 1024;
const MAX_TOTAL = 20 * 1024 * 1024;
const DEPOTS_PAR_HEURE = 10;
const SUIVIS_PAR_HEURE = 30;
const TYPES: Record<string, { fr: string; en: string }> = {
  CC: { fr: "Carte consulaire", en: "Consular card" },
  AN: { fr: "Acte de naissance", en: "Birth certificate" },
  LP: { fr: "Laissez-passer", en: "Emergency travel document" },
  VI: { fr: "Visa", en: "Visa" },
};
const STATUTS: Record<string, { fr: string; en: string }> = {
  recue: { fr: "Reçue en ligne", en: "Received online" },
  presentee: { fr: "Présentée au guichet", en: "Registered at the counter" },
  traitement: { fr: "En traitement", en: "Being processed" },
  prete: { fr: "Prête à retirer", en: "Ready for collection" },
  retiree: { fr: "Retirée", en: "Collected" },
  rejetee: { fr: "Rejetée", en: "Rejected" },
};
const MESSAGES: Record<string, { fr: string; en: string }> = {
  recue: {
    fr: "Votre demande a été reçue. Elle ne sera enregistrée qu'après votre passage au Consulat général avec la fiche imprimée et les pièces originales.",
    en: "Your application has been received. It will only be registered once you come to the Consulate General with the printed form and the original documents.",
  },
  presentee: { fr: "Votre dossier a été enregistré au guichet du Consulat général.", en: "Your file has been registered at the Consulate General." },
  traitement: { fr: "Votre dossier est en cours de traitement.", en: "Your file is being processed." },
  prete: {
    fr: "Votre document est prêt. Vous pouvez venir le retirer au Consulat général, muni de votre pièce d'identité et de la fiche.",
    en: "Your document is ready. You may collect it at the Consulate General with your ID and the form.",
  },
  retiree: { fr: "Votre document a été retiré. Le dossier est clos.", en: "Your document has been collected. The file is closed." },
  rejetee: { fr: "Votre demande n'a pas pu aboutir.", en: "Your application could not be completed." },
};

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

class Refus extends Error {
  constructor(public code: number, public fr: string, public en: string = fr) {
    super(fr);
  }
}

Deno.serve(async (req) => {
  const origine = req.headers.get("origin") ?? "";
  const cors: Record<string, string> = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", Vary: "Origin" };
  if (ORIGINES.includes(origine)) {
    cors["Access-Control-Allow-Origin"] = origine;
    cors["Access-Control-Allow-Methods"] = "POST, OPTIONS";
    cors["Access-Control-Allow-Headers"] = "content-type, authorization, apikey, x-client-info";
    cors["Access-Control-Max-Age"] = "86400";
  }
  const repondre = (code: number, corps: unknown) => new Response(JSON.stringify(corps), { status: code, headers: cors });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (!ORIGINES.includes(origine)) return repondre(403, { ok: false, erreur: "Origine non autorisée.", error: "Origin not allowed." });
  if (req.method !== "POST") return repondre(405, { ok: false, erreur: "Méthode non autorisée." });
  if (Number(req.headers.get("content-length") ?? 0) > MAX_TOTAL * 1.4) {
    return repondre(413, { ok: false, erreur: "Dossier trop volumineux (20 Mo au maximum).", error: "File too large (20 MB maximum)." });
  }
  try {
    const entree = await req.json().catch(() => null);
    if (!entree || typeof entree !== "object") throw new Refus(400, "Données illisibles.", "Unreadable data.");
    const action = new URL(req.url).searchParams.get("action");
    const empreinte = await empreinteIp(req);
    if (action === "deposer") return repondre(201, await deposer(entree, empreinte));
    if (action === "suivre") return repondre(200, await suivre(entree, empreinte));
    throw new Refus(404, "Action inconnue.");
  } catch (e) {
    if (e instanceof Refus) return repondre(e.code, { ok: false, erreur: e.fr, error: e.en });
    console.error(e);
    return repondre(500, { ok: false, erreur: "Erreur du serveur. Réessayez plus tard.", error: "Server error. Please try again later." });
  }
});

// Empreinte non réversible de l'adresse IP : sert seulement à limiter les abus
async function empreinteIp(req: Request): Promise<string> {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "inconnue";
  const cle = await crypto.subtle.importKey("raw", new TextEncoder().encode(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", cle, new TextEncoder().encode(ip));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function limite(empreinte: string, genre: string, max: number) {
  const depuis = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await admin.from("tentatives").select("id", { count: "exact", head: true })
    .eq("empreinte", empreinte).eq("genre", genre).gt("cree_le", depuis);
  if ((count ?? 0) >= max) {
    throw new Refus(429, "Trop d'envois depuis cette connexion. Réessayez dans une heure.", "Too many attempts from this connection. Please try again in an hour.");
  }
  await admin.from("tentatives").insert({ empreinte, genre });
  if (Math.random() < 0.02) await admin.from("tentatives").delete().lt("cree_le", new Date(Date.now() - 172800_000).toISOString());
}

function texte(v: unknown, max = 2000): string {
  if (typeof v !== "string" && typeof v !== "number") return "";
  return String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max);
}

function dateIso(v: unknown): string {
  const s = texte(v, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return "";
  const d = new Date(s + "T00:00:00Z");
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s ? s : "";
}

function decoder(v: unknown): Uint8Array | null {
  if (typeof v !== "string") return null;
  const m = v.slice(0, 100).match(/^data:[a-z0-9.+\/-]+;base64,/i);
  if (!m) return null;
  try {
    const bin = atob(v.slice(m[0].length));
    const o = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) o[i] = bin.charCodeAt(i);
    return o;
  } catch {
    return null;
  }
}

// Type réel du fichier, lu dans ses premiers octets (l'extension ne compte pas)
function typeReel(o: Uint8Array): string | null {
  if (o[0] === 0xff && o[1] === 0xd8 && o[2] === 0xff) return "image/jpeg";
  if (o[0] === 0x89 && o[1] === 0x50 && o[2] === 0x4e && o[3] === 0x47 && o[4] === 0x0d && o[5] === 0x0a) return "image/png";
  if (o[0] === 0x25 && o[1] === 0x50 && o[2] === 0x44 && o[3] === 0x46 && o[4] === 0x2d) return "application/pdf";
  return null;
}

function reference(type: string): string {
  const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const alea = crypto.getRandomValues(new Uint8Array(6));
  const jour = new Date().toLocaleDateString("sv-SE", { timeZone: "Africa/Douala" }).replace(/-/g, "");
  return `CGTD-${type}-${jour}-${[...alea].map((b) => a[b % a.length]).join("")}`;
}

// deno-lint-ignore no-explicit-any
async function deposer(d: any, empreinte: string) {
  if (texte(d.site_web) !== "") throw new Refus(400, "Demande refusée.", "Request refused.");
  const type = texte(d.type, 4);
  if (!TYPES[type]) throw new Refus(422, "Type de démarche inconnu.", "Unknown procedure.");
  await limite(empreinte, "depot", DEPOTS_PAR_HEURE);
  const langue = d.langue === "en" ? "en" : "fr";

  const donnees: Record<string, string> = {};
  for (const [k, v] of Object.entries(d.donnees ?? {}).slice(0, 150)) {
    if (/^[a-z0-9_]{1,60}$/.test(k)) donnees[k] = texte(v);
  }
  const sections = (Array.isArray(d.sections) ? d.sections : []).slice(0, 20)
    // deno-lint-ignore no-explicit-any
    .filter((s: any) => s && typeof s === "object")
    // deno-lint-ignore no-explicit-any
    .map((s: any) => ({
      titre: texte(s.titre, 300),
      // deno-lint-ignore no-explicit-any
      champs: (Array.isArray(s.champs) ? s.champs : []).slice(0, 80).filter((c: any) => c && typeof c === "object")
        // deno-lint-ignore no-explicit-any
        .map((c: any) => ({ libelle: texte(c.libelle, 300), valeur: texte(c.valeur) })),
    }));

  const nom = donnees.nom ?? donnees.enfant_nom ?? "";
  const prenoms = donnees.prenoms ?? donnees.enfant_prenoms ?? "";
  if (!nom) throw new Refus(422, "Le nom est obligatoire.", "Surname is required.");
  const brut = d.brut ?? {};
  const naissance = dateIso(brut.date_naissance ?? brut.enfant_date);
  if (!naissance) throw new Refus(422, "La date de naissance est obligatoire.", "Date of birth is required.");

  let photo: Uint8Array | null = null;
  if (d.photo) {
    photo = decoder(d.photo);
    const t = photo && typeReel(photo);
    if (!photo || (t !== "image/jpeg" && t !== "image/png") || photo.length > MAX_PHOTO) {
      throw new Refus(422, "La photo n'est pas une image valide.", "The photo is not a valid image.");
    }
  } else if (["CC", "LP", "VI"].includes(type)) {
    throw new Refus(422, "La photo 4x4 est obligatoire.", "The 4x4 photo is required.");
  }

  const pieces: { libelle: string; nom: string; mime: string; octets: Uint8Array }[] = [];
  let total = photo?.length ?? 0;
  for (const pj of (Array.isArray(d.pieces) ? d.pieces : []).slice(0, 15)) {
    const o = decoder(pj?.data);
    if (!o) continue;
    const mime = typeReel(o);
    if (!mime) {
      throw new Refus(422, "Pièce jointe refusée : seuls les fichiers PDF, JPEG et PNG sont acceptés.",
        "Attachment refused: only PDF, JPEG and PNG files are accepted.");
    }
    if (o.length > MAX_PIECE) throw new Refus(422, "Une pièce jointe dépasse 5 Mo.", "An attachment exceeds 5 MB.");
    total += o.length;
    const nomFichier = texte(String(pj.nom ?? "piece").split(/[\\/]/).pop(), 200) || "piece";
    pieces.push({ libelle: texte(pj.libelle, 255), nom: nomFichier, mime, octets: o });
  }
  if (total > MAX_TOTAL) throw new Refus(413, "Dossier trop volumineux (20 Mo au maximum).", "File too large (20 MB maximum).");

  // Fichiers d'abord (noms aléatoires), puis la base ; en cas d'échec, les fichiers sont supprimés
  const mois = new Date().toISOString().slice(0, 7).replace("-", "/");
  const ecrits: string[] = [];
  const ext: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "application/pdf": "pdf" };
  const deposerFichier = async (o: Uint8Array, mime: string) => {
    const chemin = `${mois}/${crypto.randomUUID()}.${ext[mime]}`;
    const { error } = await admin.storage.from("dossiers").upload(chemin, o, { contentType: mime });
    if (error) throw error;
    ecrits.push(chemin);
    return chemin;
  };
  try {
    const fichierPhoto = photo ? await deposerFichier(photo, typeReel(photo)!) : null;
    const chemins = [];
    for (const p of pieces) chemins.push(await deposerFichier(p.octets, p.mime));

    let ref = "", id = 0;
    for (let essai = 0; essai < 5 && !id; essai++) {
      ref = reference(type);
      const { data, error } = await admin.from("demandes").insert({
        reference: ref, type, nom: nom.slice(0, 120), prenoms: prenoms.slice(0, 160), date_naissance: naissance,
        telephone: texte(donnees.telephone ?? donnees.declarant_tel, 40), email: texte(donnees.email ?? donnees.declarant_email, 160),
        langue, donnees, sections, photo: fichierPhoto,
      }).select("id").single();
      if (error && error.code !== "23505") throw error;
      if (data) id = data.id;
    }
    if (!id) throw new Error("référence");
    if (pieces.length) {
      const { error } = await admin.from("pieces").insert(pieces.map((p, i) => ({
        demande_id: id, libelle: p.libelle, nom_original: p.nom, fichier: chemins[i], type_mime: p.mime, taille: p.octets.length,
      })));
      if (error) {
        await admin.from("demandes").delete().eq("id", id);
        throw error;
      }
    }
    await admin.from("historique").insert({ demande_id: id, nouveau: "recue", commentaire: "Demande envoyée en ligne" });
    await admin.from("journal").insert({ action: "depot_en_ligne", cible: ref, detail: `${TYPES[type].fr}, ${pieces.length} pièce(s)` });
    return { ok: true, reference: ref };
  } catch (e) {
    if (ecrits.length) await admin.storage.from("dossiers").remove(ecrits);
    throw e;
  }
}

// deno-lint-ignore no-explicit-any
async function suivre(d: any, empreinte: string) {
  await limite(empreinte, "suivi", SUIVIS_PAR_HEURE);
  const l = d.langue === "en" ? "en" : "fr";
  const ref = texte(d.reference, 40).toUpperCase();
  const naissance = dateIso(d.naissance);
  const { data } = ref && naissance
    ? await admin.from("demandes").select("type, statut, motif_rejet, maj_le").eq("reference", ref).eq("date_naissance", naissance).maybeSingle()
    : { data: null };
  // Même réponse que la référence existe ou non : on ne révèle rien sans la bonne date
  if (!data) {
    throw new Refus(404, "Aucune demande ne correspond à cette référence et à cette date de naissance.",
      "No application matches this reference and date of birth.");
  }
  let message = MESSAGES[data.statut][l];
  if (data.statut === "rejetee" && data.motif_rejet) message += (l === "en" ? " Reason: " : " Motif : ") + data.motif_rejet;
  return {
    ok: true, type: TYPES[data.type][l], statut: data.statut, libelle: STATUTS[data.statut][l], message,
    maj_le: new Date(data.maj_le).toLocaleDateString("fr-FR", { timeZone: "Africa/Douala" }),
  };
}
