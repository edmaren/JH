// ../pub-game-store/native/state/install-location.js
// reconstructed from the esbuild bundle in eboot.bin


  var SHADOWMOUNT = "http://127.0.0.1:10101/api/v1/games/info";
  var STORAGE_ROOT = /^(\/data|\/mnt\/(?:usb|ext)\d+)\//;
  async function locateInstall({ http, fs, roots, title }) {
    const found = await registeredInstall({ http, title });
    const install = found ? fromShadowMount(found) : inHomebrew({ fs, roots, title });
    if (install.installDir && !fs.exists(`${install.installDir}/eboot.bin`)) throw new Error(`javierhelicon Store's install folder ${install.installDir} has no eboot.bin`);
    if (install.image && !fs.exists(install.image)) throw new Error(`javierhelicon Store's image ${install.image} is missing`);
    const path = install.installDir ?? install.image;
    const root2 = STORAGE_ROOT.exec(path)?.[1] ?? path.replace(/\/[^/]+\/[^/]+$/, "");
    return { ...install, workDir: `${root2}/fdlps-update` };
  }
  async function registeredInstall({ http, title }) {
    try {
      const response = await http.request(SHADOWMOUNT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title_id: title }),
        maxBytes: 64 * 1024
      });
      if (!response.ok) return null;
      const info = await response.json();
      return info?.path ? { path: info.path, type: info.source_type } : null;
    } catch {
      return null;
    }
  }
  function fromShadowMount({ path, type }) {
    if (type === "folder") return { installDir: path };
    if (type === "image" && path.endsWith(".exfat")) return { image: path };
    throw new Error(`ShadowMount runs javierhelicon Store from ${path}, an install of type ${type}`);
  }
  function imagesIn({ fs, dir, title }) {
    if (!fs.exists(dir)) return [];
    const current = `${title.toLowerCase()}.exfat`;
    const branded = new RegExp(`^fdlps(?:Store)?(?:-${title})?\\b.*\\.exfat$`, "i");
    return fs.readDir(dir)
      .filter((entry) => !entry.isDirectory && (entry.name.toLowerCase() === current || branded.test(entry.name)))
      .map((entry) => ({ image: `${dir}/${entry.name}` }));
  }
  function inHomebrew({ fs, roots, title }) {
    const found = roots().flatMap((root2) => [
      ...fs.exists(`${root2}/homebrew/${title}/eboot.bin`) ? [{ installDir: `${root2}/homebrew/${title}` }] : [],
      ...imagesIn({ fs, dir: `${root2}/homebrew`, title })
    ]);
    if (found.length !== 1) throw new Error(found.length ? `javierhelicon Store is installed twice: ${found.map((item) => item.installDir ?? item.image).join(" and ")}` : "javierhelicon Store's install was not found");
    return found[0];
  }

export { locateInstall };
