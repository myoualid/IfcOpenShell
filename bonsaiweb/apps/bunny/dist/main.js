// apps/bunny/src/main.ts
import { bonsaiError, defaultRibbon as defaultRibbon2, defineOperation, findEntity } from "@aeco-dev/bonsaiweb";
import { editAttributes } from "@aeco-dev/ifcopenshell/api/attribute";

// apps/shared/src/boot.ts
import * as lib from "@aeco-dev/bonsaiweb";
import { attachUndo, autosave, createContext, createEngine, createShell, defaultRibbon, fileSystemStorage, loadModel, markSaved, measureReadout, on, opfsStorage, opfsViewCache, panelVisible, recoveryCopies, requestPanel, showContext, togglePanel } from "@aeco-dev/bonsaiweb";

// apps/shared/src/remote.ts
var DROPBOX_PAGE = /* @__PURE__ */ new Set(["www.dropbox.com", "dropbox.com", "dl.dropboxusercontent.com"]);
function contentUrl(input, base) {
  const url = new URL(input, base);
  const host = url.hostname.toLowerCase();
  if (!DROPBOX_PAGE.has(host)) return url.href;
  if (url.pathname.includes("/scl/fo/")) {
    throw new Error("A Dropbox folder link is not a file. Share the zip file.");
  }
  url.hostname = "dl.dropboxusercontent.com";
  url.protocol = "https:";
  url.searchParams.set("dl", "1");
  return url.href;
}
function sharedSrc(search = "") {
  const value = new URLSearchParams(search).get("src");
  return value?.trim() ?? "";
}
function fileNameFromUrl(href) {
  try {
    const name = decodeURIComponent(new URL(href).pathname.split("/").pop() || "");
    return name || "model";
  } catch {
    return "model";
  }
}
function isHtmlBody(bytes) {
  const head = new TextDecoder().decode(bytes.subarray(0, 64)).trimStart().toLowerCase();
  return head.startsWith("<!doctype") || head.startsWith("<html") || head.startsWith("<head");
}
function isZipBody(bytes) {
  return bytes.length >= 2 && bytes[0] === 80 && bytes[1] === 75;
}
async function fetchSharedFile(raw, base) {
  const href = contentUrl(raw, base);
  const response = await fetch(href, { credentials: "omit", redirect: "follow" });
  if (!response.ok) throw new Error(`Could not download the link: ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const name = fileNameFromUrl(href);
  if (isHtmlBody(bytes)) throw new Error("The link returned a web page, not the file.");
  if (name.toLowerCase().endsWith(".zip") && !isZipBody(bytes)) {
    throw new Error("The link did not return a zip.");
  }
  return new File([bytes], name);
}

// apps/shared/src/sessions.ts
import { button, dialog, el, iconButton } from "@aeco-dev/bonsaiweb/gui";
var sizeText = (bytes) => bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} kB` : `${(bytes / 1e6).toFixed(1)} MB`;
function chooseSession(copies) {
  return new Promise((resolve) => {
    let chosen = null;
    const list = el("div", { class: "SessionList", attrs: { "aria-label": "unsaved sessions" } });
    const box = dialog(
      { title: "Unsaved work", icon: "history", width: "30rem" },
      el("p", {}, "Earlier visits did not save this work. Open a session, or start a new one."),
      list,
      el("div", { class: "SessionList-actions" }, button("New session", () => box.close(), "add"))
    );
    const row = (copy) => {
      const models = copy.models.length ? copy.models.join(", ") : "no model";
      const item = el(
        "div",
        { class: "SessionList-item" },
        el(
          "div",
          { class: "SessionList-text" },
          el("strong", {}, copy.savedAt.toLocaleString()),
          el("span", {}, `${models} \xB7 ${sizeText(copy.size)}`)
        ),
        button("Open", () => {
          chosen = copy;
          box.close();
        }, "folder_open"),
        iconButton("delete", "Delete this unsaved work", async () => {
          await copy.storage.clear();
          item.remove();
          if (!list.children.length) box.close();
        })
      );
      return item;
    };
    list.append(...copies.map(row));
    box.addEventListener("close", () => {
      box.remove();
      resolve(chosen);
    });
    document.body.append(box);
    box.showModal();
  });
}

// apps/shared/src/boot.ts
var SAMPLE_IFC_URL = new URL("../../files/ifc/office_frame.ifc", import.meta.url).href;
var sampleGroup = {
  id: "RG_Sample",
  type: "RibbonGroup",
  name: "Sample",
  workMode: "Federation",
  children: [{ id: "RB_LoadSample", type: "Button", name: "Load sample", icon: "draft", operation: loadModel, args: [SAMPLE_IFC_URL] }]
};
async function bootApp(container, { title, ribbon = defaultRibbon, plugins = [], keepLive = false, startSample }) {
  const shell = await createShell(container, { title, ribbon, keepLive, logo: new URL("../../files/images/BonsaiWeb.svg", import.meta.url).href });
  const engine = await createEngine(shell.canvas, { viewCache: opfsViewCache() });
  const context = createContext(engine);
  attachUndo(context);
  await showContext(shell, context, { plugins, storage: fileSystemStorage() });
  window.bonsai = {
    shell,
    engine,
    context,
    // the package, for the console: bonsai.lib.fitAll( bonsai.context )
    lib,
    measureReadout: () => measureReadout(context),
    togglePanel: (id, show) => togglePanel(shell, id, show),
    panelVisible: (id) => panelVisible(shell, id),
    requestPanel: (id, data) => requestPanel(shell, id, data),
    ready: true
  };
  await recover(context, startSample);
  return { shell, engine, context };
}
async function recover(context, startSample) {
  let backup = opfsStorage(`autosave-${Date.now()}`);
  const src = sharedSrc(location.search);
  if (src) {
    try {
      await loadModel(context, await fetchSharedFile(src, document.baseURI));
    } catch (error) {
      console.error(`[bonsai] shared link: ${error.message}`);
    }
  } else if (backup.supported) {
    const copies = await recoveryCopies();
    const chosen = copies.length ? await chooseSession(copies) : null;
    const saved = chosen && await chosen.storage.read();
    if (chosen && saved) {
      await loadModel(context, saved);
      backup = chosen.storage;
    }
  }
  const start = !context.models.length && startSample ? context.engine?.viewer?.sampleFile(startSample) : null;
  if (start) {
    await loadModel(context, start);
    markSaved(context);
  }
  if (!backup.supported) return;
  const session = backup;
  autosave(context, session);
  on(context, "contextSaved", () => void session.clear());
}

// apps/bunny/src/main.ts
var markReviewed = defineOperation({
  id: "markReviewed",
  label: "Mark reviewed",
  undoable: true,
  available: (context) => context.selection.length ? true : "Select an element first",
  run: (context) => {
    const found = context.selection.flatMap((guid) => findEntity(context, guid) ?? []);
    if (!found.length) throw bonsaiError("NOT_FOUND", "Open the live file of the model first");
    for (const { file, entity } of found) editAttributes(file, entity, { Description: "Reviewed" });
    return found.length;
  }
});
await bootApp(document.body, {
  title: "Bonsai Web Bunny",
  keepLive: true,
  startSample: "bunny",
  ribbon: {
    ...defaultRibbon2,
    buttons: [
      ...defaultRibbon2.buttons,
      sampleGroup,
      { id: "RG_Review", type: "RibbonGroup", name: "Review", workMode: "Federation", children: [
        { id: "RB_MarkReviewed", type: "Button", name: "Mark reviewed", icon: "task_alt", operation: markReviewed }
      ] }
    ]
  }
});
export {
  markReviewed
};
