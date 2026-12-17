// Module sans "use client" : importé par le layout (composant serveur).
export const THEME_KEY = "manustock:theme";

/**
 * Exécuté avant le premier affichage : applique le thème choisi sans flash.
 * Clair si rien n'est choisi.
 */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");var d=t==="sombre"||(t==="systeme"&&matchMedia("(prefers-color-scheme: dark)").matches);if(d)document.documentElement.classList.add("dark")}catch(e){}})()`;
