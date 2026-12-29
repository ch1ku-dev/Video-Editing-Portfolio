export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "sm-theme";
export const THEME_CHANGE_EVENT = "sm-theme-change";

/**
 * Blocking inline script injected into <head> so the saved theme is applied
 * to <html> before the first paint (zero flash on reload).
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}")==="dark"?"dark":"light";var r=document.documentElement;r.setAttribute("data-theme",t);r.classList.toggle("dark",t==="dark");}catch(e){var r=document.documentElement;r.setAttribute("data-theme","light");r.classList.remove("dark");}})();`;
