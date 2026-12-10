// Where this page's files live: the folder this module came from. On the artifact that is the page's own folder;
// on the studio's Webflow site it is the file host (Bunny), while the page itself is on felipesayao.studio. Every
// fetch goes through at(), so the same files work in both places.
export const BASE = new URL('./', import.meta.url).href;
export const at = (path) => new URL(path, BASE).href;
// the public page (the Webflow embed sets window.LUMENOVA = { public: 1 }): no tuning widget, no speed panel
export const PUBLIC = !!(window.LUMENOVA && window.LUMENOVA.public);
