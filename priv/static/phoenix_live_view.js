var LiveView = (() => {
  var __defProp = Object.defineProperty;
  var __defProps = Object.defineProperties;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getOwnPropSymbols = Object.getOwnPropertySymbols;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __propIsEnum = Object.prototype.propertyIsEnumerable;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __spreadValues = (a, b) => {
    for (var prop in b || (b = {}))
      if (__hasOwnProp.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    if (__getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(b)) {
        if (__propIsEnum.call(b, prop))
          __defNormalProp(a, prop, b[prop]);
      }
    return a;
  };
  var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));
  var __objRest = (source, exclude) => {
    var target = {};
    for (var prop in source)
      if (__hasOwnProp.call(source, prop) && exclude.indexOf(prop) < 0)
        target[prop] = source[prop];
    if (source != null && __getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(source)) {
        if (exclude.indexOf(prop) < 0 && __propIsEnum.call(source, prop))
          target[prop] = source[prop];
      }
    return target;
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // js/phoenix_live_view/index.ts
  var phoenix_live_view_exports = {};
  __export(phoenix_live_view_exports, {
    LiveSocket: () => LiveSocket,
    RenderingBuffer: () => RenderingBuffer,
    ReportingBuffer: () => ReportingBuffer,
    ViewHook: () => ViewHook,
    createHook: () => createHook,
    getFileURLForUpload: () => getFileURLForUpload,
    isUsedInput: () => isUsedInput
  });

  // js/phoenix_live_view/constants.ts
  var CONSECUTIVE_RELOADS = "consecutive-reloads";
  var MAX_RELOADS = 10;
  var RELOAD_JITTER_MIN = 5e3;
  var RELOAD_JITTER_MAX = 1e4;
  var FAILSAFE_JITTER = 3e4;
  var PHX_EVENT_CLASSES = [
    "phx-click-loading",
    "phx-change-loading",
    "phx-submit-loading",
    "phx-keydown-loading",
    "phx-keyup-loading",
    "phx-blur-loading",
    "phx-focus-loading",
    "phx-hook-loading"
  ];
  var PHX_DROP_TARGET_ACTIVE_CLASS = "phx-drop-target-active";
  var PHX_COMPONENT = "data-phx-component";
  var PHX_VIEW_REF = "data-phx-view";
  var PHX_LIVE_LINK = "data-phx-link";
  var PHX_TRACK_STATIC = "track-static";
  var PHX_LINK_STATE = "data-phx-link-state";
  var PHX_REF_LOADING = "data-phx-ref-loading";
  var PHX_REF_SRC = "data-phx-ref-src";
  var PHX_REF_LOCK = "data-phx-ref-lock";
  var PHX_PENDING_REFS = "phx-pending-refs";
  var PHX_TRACK_UPLOADS = "track-uploads";
  var PHX_UPLOAD_REF = "data-phx-upload-ref";
  var PHX_PREFLIGHTED_REFS = "data-phx-preflighted-refs";
  var PHX_DONE_REFS = "data-phx-done-refs";
  var PHX_ERROR_REFS = "data-phx-error-refs";
  var PHX_DROP_TARGET = "drop-target";
  var PHX_ACTIVE_ENTRY_REFS = "data-phx-active-refs";
  var PHX_LIVE_FILE_UPDATED = "phx:live-file:updated";
  var PHX_SKIP = "data-phx-skip";
  var PHX_MAGIC_ID = "data-phx-id";
  var PHX_PRUNE = "data-phx-prune";
  var PHX_CONNECTED_CLASS = "phx-connected";
  var PHX_LOADING_CLASS = "phx-loading";
  var PHX_ERROR_CLASS = "phx-error";
  var PHX_CLIENT_ERROR_CLASS = "phx-client-error";
  var PHX_SERVER_ERROR_CLASS = "phx-server-error";
  var PHX_PARENT_ID = "data-phx-parent-id";
  var PHX_MAIN = "data-phx-main";
  var PHX_ROOT_ID = "data-phx-root-id";
  var PHX_VIEWPORT_TOP = "viewport-top";
  var PHX_VIEWPORT_BOTTOM = "viewport-bottom";
  var PHX_VIEWPORT_OVERRUN_TARGET = "viewport-overrun-target";
  var PHX_TRIGGER_ACTION = "trigger-action";
  var PHX_HAS_FOCUSED = "phx-has-focused";
  var FOCUSABLE_INPUTS = [
    "text",
    "textarea",
    "number",
    "email",
    "password",
    "search",
    "tel",
    "url",
    "date",
    "time",
    "datetime-local",
    "color",
    "range"
  ];
  var CHECKABLE_INPUTS = ["checkbox", "radio"];
  var PHX_HAS_SUBMITTED = "phx-has-submitted";
  var PHX_SESSION = "data-phx-session";
  var PHX_VIEW_SELECTOR = `[${PHX_SESSION}]`;
  var PHX_STICKY = "data-phx-sticky";
  var PHX_STATIC = "data-phx-static";
  var PHX_READONLY = "data-phx-readonly";
  var PHX_DISABLED = "data-phx-disabled";
  var PHX_DISABLE_WITH = "disable-with";
  var PHX_DISABLE_WITH_RESTORE = "data-phx-disable-with-restore";
  var PHX_HOOK = "hook";
  var PHX_DEBOUNCE = "debounce";
  var PHX_THROTTLE = "throttle";
  var PHX_UPDATE = "update";
  var PHX_PATCH_FOCUSED = "patch-focused";
  var PHX_STREAM = "stream";
  var PHX_STREAM_ID = "data-phx-stream-id";
  var PHX_STREAM_REF = "data-phx-stream";
  var PHX_PORTAL = "data-phx-portal";
  var PHX_TELEPORTED_REF = "data-phx-teleported";
  var PHX_TELEPORTED_SRC = "data-phx-teleported-src";
  var PHX_RUNTIME_HOOK = "data-phx-runtime-hook";
  var PHX_LV_PID = "data-phx-pid";
  var PHX_KEY = "key";
  var PHX_PRIVATE = "phxPrivate";
  var PHX_AUTO_RECOVER = "auto-recover";
  var PHX_NO_UNUSED_FIELD = "no-unused-field";
  var PHX_LV_DEBUG = "phx:live-socket:debug";
  var PHX_LV_PROFILE = "phx:live-socket:profiling";
  var PHX_LV_LATENCY_SIM = "phx:live-socket:latency-sim";
  var PHX_LV_HISTORY_POSITION = "phx:nav-history-position";
  var PHX_PROGRESS = "progress";
  var PHX_MOUNTED = "mounted";
  var PHX_RELOAD_STATUS = "__phoenix_reload_status__";
  var LOADER_TIMEOUT = 1;
  var MAX_CHILD_JOIN_ATTEMPTS = 3;
  var BEFORE_UNLOAD_LOADER_TIMEOUT = 200;
  var DISCONNECTED_TIMEOUT = 500;
  var BINDING_PREFIX = "phx-";
  var PUSH_TIMEOUT = 3e4;
  var DEBOUNCE_TRIGGER = "debounce-trigger";
  var THROTTLED = "throttled";
  var DEBOUNCE_PREV_KEY = "debounce-prev-key";
  var DEFAULTS = {
    debounce: 300,
    throttle: 300
  };
  var PHX_PENDING_ATTRS = [PHX_REF_LOADING, PHX_REF_SRC, PHX_REF_LOCK];
  var STATIC = "s";
  var ROOT = "r";
  var COMPONENTS = "c";
  var KEYED = "k";
  var KEYED_COUNT = "kc";
  var KEYED_MOVED = "km";
  var EVENTS = "e";
  var REPLY = "r";
  var TITLE = "t";
  var TEMPLATES = "p";
  var STREAM = "stream";
  var PHX_LV_DIAGNOSTIC_EVENT = "phx:live-view:diagnostic";
  var PHX_LV_DIAGNOSTIC_VERSION = 1;

  // js/phoenix_live_view/entry_uploader.js
  var EntryUploader = class {
    constructor(entry, config, liveSocket) {
      const { chunk_size, chunk_timeout } = config;
      this.liveSocket = liveSocket;
      this.entry = entry;
      this.offset = 0;
      this.chunkSize = chunk_size;
      this.chunkTimeout = chunk_timeout;
      this.chunkTimer = null;
      this.errored = false;
      this.uploadChannel = liveSocket.channel(`lvu:${entry.ref}`, {
        token: entry.metadata()
      });
    }
    error(reason) {
      if (this.errored) {
        return;
      }
      this.entry.view.cancelSubmit(this.entry.fileEl.form, {
        reason: "upload-failed",
        inputs: [this.entry.fileEl]
      });
      this.uploadChannel.leave();
      this.errored = true;
      this.chunkTimer != null && clearTimeout(this.chunkTimer);
      if (reason === "writer_error") {
        this.entry.fail(reason, false);
        return;
      }
      this.entry.error(reason);
    }
    upload() {
      this.uploadChannel.onError((reason) => this.error(reason));
      this.uploadChannel.join().receive("ok", (_data) => this.readNextChunk()).receive("error", ({ reason }) => this.error(reason));
    }
    isDone() {
      return this.offset >= this.entry.file.size;
    }
    readNextChunk() {
      const reader = new window.FileReader();
      const blob = this.entry.file.slice(
        this.offset,
        this.chunkSize + this.offset
      );
      const onError = () => {
        this.entry.view.logError(
          "upload.read-failed",
          "Read error: " + (reader.error || "aborted"),
          { entry: this.entry, offset: this.offset }
        );
        this.error("failed");
      };
      reader.onerror = onError;
      reader.onabort = onError;
      reader.onload = (e) => {
        this.offset += /** @type {ArrayBuffer} */
        e.target.result.byteLength;
        this.pushChunk(
          /** @type {ArrayBuffer} */
          e.target.result
        );
      };
      reader.readAsArrayBuffer(blob);
    }
    pushChunk(chunk) {
      if (!this.uploadChannel.isJoined()) {
        return;
      }
      this.uploadChannel.push("chunk", chunk, this.chunkTimeout).receive("ok", () => {
        this.entry.progress(this.offset / this.entry.file.size * 100);
        if (!this.isDone()) {
          this.chunkTimer = setTimeout(
            () => this.readNextChunk(),
            this.liveSocket.getLatencySim() || 0
          );
        }
      }).receive("error", ({ reason }) => this.error(reason)).receive("timeout", () => this.error("timeout"));
    }
  };

  // js/phoenix_live_view/diagnostics.ts
  var dispatchDiagnostic = (diagnostic) => {
    window.dispatchEvent(
      new CustomEvent(PHX_LV_DIAGNOSTIC_EVENT, {
        detail: __spreadValues({
          version: PHX_LV_DIAGNOSTIC_VERSION
        }, diagnostic)
      })
    );
  };
  var logError = (code, message, metadata, context) => {
    console.error && console.error(message, metadata);
    dispatchDiagnostic(__spreadValues({
      level: "error",
      code,
      message,
      metadata
    }, context));
  };

  // js/phoenix_live_view/utils.ts
  var ensureSameOrigin = (href, kind) => {
    let url;
    try {
      url = new URL(href, window.location.href);
    } catch (e) {
      throw new Error(
        `expected ${kind} destination to be a valid URL, got: ${href}`
      );
    }
    if (url.origin !== window.location.origin) {
      throw new Error(
        `cannot ${kind} to "${href}" because its origin does not match the current origin "${window.location.origin}". Use window.location directly for cross-origin navigation.`
      );
    }
  };
  var resolveURL = (href) => {
    try {
      return new URL(href, document.baseURI).href;
    } catch (e) {
      return href;
    }
  };
  var isCid = (cid) => {
    const type = typeof cid;
    return type === "number" || type === "string" && /^(0|[1-9]\d*)$/.test(cid);
  };
  function detectDuplicateIds(reportError = logError) {
    const ids = /* @__PURE__ */ new Map();
    const elems = document.querySelectorAll("*[id]");
    for (let i = 0, len = elems.length; i < len; i++) {
      const id = elems[i].id;
      const existing = ids.get(id);
      if (existing) {
        reportError(
          "dom.duplicate-id",
          `Multiple IDs detected: ${id}. Ensure unique element ids.`,
          { id, elements: [existing, elems[i]] },
          { attribution: "app" }
        );
      } else {
        ids.set(id, elems[i]);
      }
    }
  }
  function detectInvalidStreamInserts(inserts, reportError = logError) {
    const invalidContainers = /* @__PURE__ */ new Set();
    Object.keys(inserts).forEach((id) => {
      const streamEl = document.getElementById(id);
      if (streamEl && streamEl.parentElement && streamEl.parentElement.getAttribute("phx-update") !== "stream") {
        invalidContainers.add(streamEl.parentElement);
      }
    });
    invalidContainers.forEach((container) => {
      const id = container.id;
      reportError(
        "dom.invalid-stream-container",
        `The stream container with id "${id}" is missing the phx-update="stream" attribute. Ensure it is set for streams to work properly.`,
        { id, container },
        { attribution: "app" }
      );
    });
  }
  var debug = (view, kind, msg, obj) => {
    if (view.liveSocket.isDebugEnabled()) {
      console.log(`${view.id} ${kind}: ${msg} - `, obj);
    }
  };
  var closure = (val) => typeof val === "function" ? val : function() {
    return val;
  };
  var clone = (obj) => {
    return JSON.parse(JSON.stringify(obj));
  };
  var deepClone = (obj) => {
    if ("structuredClone" in window) {
      return structuredClone(obj);
    } else {
      return JSON.parse(JSON.stringify(obj));
    }
  };
  var closestPhxBinding = (startEl, binding, borderEl) => {
    let el = startEl;
    do {
      if (el.matches(`[${binding}]`) && !("disabled" in el && el.disabled)) {
        return el;
      }
      el = el.parentElement;
    } while (el !== null && el.nodeType === 1 && !(borderEl && borderEl.isSameNode(el) || el.matches(PHX_VIEW_SELECTOR)));
    return null;
  };
  var isObject = (obj) => {
    return obj !== null && typeof obj === "object" && !(obj instanceof Array);
  };
  var isEqualObj = (obj1, obj2) => JSON.stringify(obj1) === JSON.stringify(obj2);
  var isEmpty = (obj) => {
    for (const x in obj) {
      return false;
    }
    return true;
  };
  var maybe = (el, callback) => el && callback(el);
  var channelUploader = function(entries, onError, resp, liveSocket) {
    entries.forEach((entry) => {
      const entryUploader = new EntryUploader(entry, resp.config, liveSocket);
      entryUploader.upload();
    });
  };
  var eventContainsFiles = (e) => {
    if (e.dataTransfer.types) {
      for (let i = 0; i < e.dataTransfer.types.length; i++) {
        if (e.dataTransfer.types[i] === "Files") {
          return true;
        }
      }
    }
    return false;
  };

  // js/phoenix_live_view/browser.ts
  var Browser = {
    canPushState() {
      return typeof history.pushState !== "undefined";
    },
    dropLocal(localStorage, namespace, subkey) {
      return localStorage.removeItem(this.localKey(namespace, subkey));
    },
    updateLocal(localStorage, namespace, subkey, initial, func) {
      const current = this.getLocal(localStorage, namespace, subkey);
      const key = this.localKey(namespace, subkey);
      const newVal = current === null ? initial : func(current);
      localStorage.setItem(key, JSON.stringify(newVal));
      return newVal;
    },
    getLocal(localStorage, namespace, subkey) {
      return JSON.parse(localStorage.getItem(this.localKey(namespace, subkey)));
    },
    updateCurrentState(callback) {
      if (!this.canPushState()) {
        return;
      }
      history.replaceState(
        callback(history.state || {}),
        "",
        window.location.href
      );
    },
    pushState(kind, meta, to, force = false) {
      if (this.canPushState()) {
        if (force || to !== window.location.href) {
          if (meta.type == "redirect" && meta.scroll) {
            const currentState = history.state || {};
            currentState.scroll = meta.scroll;
            history.replaceState(currentState, "", window.location.href);
          }
          delete meta.scroll;
          history[kind + "State"](meta, "", to || null);
          window.requestAnimationFrame(() => {
            const hashEl = this.getHashTargetEl(window.location.hash);
            if (hashEl) {
              hashEl.scrollIntoView();
            } else if (meta.type === "redirect") {
              window.scroll(0, 0);
            }
          });
        }
      } else if (to) {
        this.redirect(to);
      }
    },
    setCookie(name, value, maxAgeSeconds) {
      const expires = typeof maxAgeSeconds === "number" ? ` max-age=${maxAgeSeconds};` : "";
      document.cookie = `${name}=${value};${expires} path=/`;
    },
    deleteCookie(name) {
      document.cookie = `${name}=; max-age=-1; path=/`;
    },
    redirect(toURL, flash = null, navigate = (url) => {
      window.location.href = url;
    }) {
      if (flash) {
        this.setCookie("__phoenix_flash__", flash, 60);
      }
      navigate(toURL);
    },
    localKey(namespace, subkey) {
      return `${namespace}-${subkey}`;
    },
    getHashTargetEl(maybeHash) {
      const hash = maybeHash.toString().substring(1);
      if (hash === "") {
        return;
      }
      return document.getElementById(hash) || document.querySelector(`a[name="${hash}"]`);
    }
  };
  var browser_default = Browser;

  // js/phoenix_live_view/dom.ts
  var DOM = {
    byId(id) {
      return document.getElementById(id) || logError(
        "dom.element-not-found",
        `no id found for ${id}`,
        { id },
        { attribution: "internal" }
      );
    },
    elementFromTarget(target) {
      if (!(target instanceof Node)) {
        return null;
      }
      if (target.nodeType === Node.ELEMENT_NODE) {
        return target;
      } else {
        return target.parentElement;
      }
    },
    removeClass(el, className) {
      el.classList.remove(className);
      if (el.classList.length === 0) {
        el.removeAttribute("class");
      }
    },
    all(node, query, callback) {
      if (!node) {
        return [];
      }
      const array = Array.from(node.querySelectorAll(query));
      if (callback) {
        array.forEach(callback);
      }
      return array;
    },
    isUploadInput(el) {
      return el.type === "file" && el.getAttribute(PHX_UPLOAD_REF) !== null;
    },
    isAutoUpload(inputEl) {
      return inputEl.hasAttribute("data-phx-auto-upload");
    },
    findUploadInputs(node) {
      const formId = node.id;
      const inputsOutsideForm = this.all(
        document,
        `input[type="file"][${PHX_UPLOAD_REF}][form="${formId}"]`
      );
      return this.all(node, `input[type="file"][${PHX_UPLOAD_REF}]`).concat(
        inputsOutsideForm
      );
    },
    findComponent(viewId, cid, doc2 = document) {
      return doc2.querySelector(
        `[${PHX_VIEW_REF}="${viewId}"][${PHX_COMPONENT}="${cid}"]`
      );
    },
    getComponent(viewId, cid, doc2 = document) {
      const el = this.findComponent(viewId, cid, doc2);
      if (!el) {
        throw new Error(
          `no component found matching viewId ${viewId} and cid ${cid}`
        );
      }
      return el;
    },
    isPhxDestroyed(node) {
      return node.id && DOM.private(node, "destroyed") ? true : false;
    },
    wantsNewTab(e, el = e.target) {
      const wantsNewTab = e.ctrlKey || e.shiftKey || e.metaKey || e.button && e.button === 1;
      const isDownload = el instanceof HTMLAnchorElement && el.hasAttribute("download");
      const target = e.submitter && e.submitter.hasAttribute("formtarget") ? e.submitter.getAttribute("formtarget") : el.getAttribute("target");
      const isTargetBlank = target !== null && target.toLowerCase() === "_blank";
      const isTargetNamedTab = target !== null && target !== "" && !target.startsWith("_");
      return wantsNewTab || isTargetBlank || isDownload || isTargetNamedTab;
    },
    isUnloadableFormSubmit(e) {
      const isDialogSubmit = e.target && e.target.getAttribute("method") === "dialog" || e.submitter && e.submitter.getAttribute("formmethod") === "dialog";
      if (isDialogSubmit) {
        return false;
      } else {
        return !e.defaultPrevented && !this.wantsNewTab(e);
      }
    },
    isNewPageClick(e, currentLocation) {
      const href = e.target instanceof HTMLAnchorElement ? e.target.getAttribute("href") : null;
      let url;
      if (e.defaultPrevented || href === null || this.wantsNewTab(e)) {
        return false;
      }
      if (href.startsWith("mailto:") || href.startsWith("tel:")) {
        return false;
      }
      if (e.target.isContentEditable) {
        return false;
      }
      try {
        url = new URL(href);
      } catch (e2) {
        try {
          url = new URL(href, currentLocation);
        } catch (e3) {
          return true;
        }
      }
      if (url.host === currentLocation.host && url.protocol === currentLocation.protocol) {
        if (url.pathname === currentLocation.pathname && url.search === currentLocation.search) {
          return url.hash === "" && !url.href.endsWith("#");
        }
      }
      return url.protocol.startsWith("http");
    },
    markPhxChildDestroyed(el) {
      if (this.isPhxChild(el)) {
        el.setAttribute(PHX_SESSION, "");
      }
      this.putPrivate(el, "destroyed", true);
    },
    findPhxChildrenInFragment(html, parentId) {
      if (!new RegExp(PHX_PARENT_ID, "i").test(html)) {
        return [];
      }
      const template = document.createElement("template");
      template.innerHTML = html;
      return this.findPhxChildren(template.content, parentId);
    },
    isIgnored(el, phxUpdate) {
      return (el.getAttribute(phxUpdate) || el.getAttribute("data-phx-update")) === "ignore";
    },
    isPhxUpdate(el, phxUpdate, updateTypes) {
      return el.getAttribute && updateTypes.indexOf(el.getAttribute(phxUpdate)) >= 0;
    },
    findPhxSticky(el) {
      return this.all(el, `[${PHX_STICKY}]`);
    },
    findPhxChildren(el, parentId) {
      return this.all(el, `${PHX_VIEW_SELECTOR}[${PHX_PARENT_ID}="${parentId}"]`);
    },
    findExistingParentCIDs(viewId, cids, roots = [document]) {
      const parentCids = /* @__PURE__ */ new Set();
      const childrenCids = /* @__PURE__ */ new Set();
      cids.forEach((cid) => {
        roots.forEach(
          (root) => this.all(
            root,
            `[${PHX_VIEW_REF}="${viewId}"][${PHX_COMPONENT}="${cid}"]`
          ).forEach((parent) => {
            parentCids.add(cid);
            this.all(parent, `[${PHX_VIEW_REF}="${viewId}"][${PHX_COMPONENT}]`).map((el) => parseInt(el.getAttribute(PHX_COMPONENT))).forEach((childCID) => childrenCids.add(childCID));
          })
        );
      });
      childrenCids.forEach((childCid) => parentCids.delete(childCid));
      return parentCids;
    },
    private(el, key) {
      return el[PHX_PRIVATE] && el[PHX_PRIVATE][key];
    },
    deletePrivate(el, key) {
      el[PHX_PRIVATE] && delete el[PHX_PRIVATE][key];
    },
    putPrivate(el, key, value) {
      if (!el[PHX_PRIVATE]) {
        el[PHX_PRIVATE] = {};
      }
      el[PHX_PRIVATE][key] = value;
    },
    updatePrivate(el, key, defaultVal, updateFunc) {
      const existing = this.private(el, key);
      if (existing === void 0) {
        this.putPrivate(el, key, updateFunc(defaultVal));
      } else {
        this.putPrivate(el, key, updateFunc(existing));
      }
    },
    syncPendingAttrs(fromEl, toEl) {
      if (!fromEl.hasAttribute(PHX_REF_SRC)) {
        return;
      }
      PHX_EVENT_CLASSES.forEach((className) => {
        fromEl.classList.contains(className) && toEl.classList.add(className);
      });
      PHX_PENDING_ATTRS.filter((attr) => fromEl.hasAttribute(attr)).forEach(
        (attr) => {
          toEl.setAttribute(attr, fromEl.getAttribute(attr));
        }
      );
    },
    copyPrivates(target, source) {
      if (source[PHX_PRIVATE]) {
        target[PHX_PRIVATE] = source[PHX_PRIVATE];
      }
    },
    putTitle(str) {
      const titleEl = document.querySelector("title");
      if (titleEl) {
        const { prefix, suffix, default: defaultTitle } = titleEl.dataset;
        const isEmpty2 = typeof str !== "string" || str.trim() === "";
        if (isEmpty2 && typeof defaultTitle !== "string") {
          return;
        }
        const inner = isEmpty2 ? defaultTitle : str;
        document.title = `${prefix || ""}${inner || ""}${suffix || ""}`;
      } else {
        document.title = str;
      }
    },
    debounce(el, event, phxDebounce, defaultDebounce, phxThrottle, defaultThrottle, asyncFilter, callback) {
      let debounce = el.getAttribute(phxDebounce);
      let throttle = el.getAttribute(phxThrottle);
      if (debounce === "") {
        debounce = defaultDebounce;
      }
      if (throttle === "") {
        throttle = defaultThrottle;
      }
      const value = debounce || throttle;
      switch (value) {
        case null:
          return callback();
        case "blur":
          this.incCycle(el, "debounce-blur-cycle", () => {
            if (asyncFilter()) {
              callback();
            }
          });
          if (this.once(el, "debounce-blur")) {
            el.addEventListener(
              "blur",
              () => this.triggerCycle(el, "debounce-blur-cycle")
            );
          }
          return;
        default:
          const timeout = parseInt(value);
          const trigger = () => throttle ? this.deletePrivate(el, THROTTLED) : callback();
          const currentCycle = this.incCycle(el, DEBOUNCE_TRIGGER, trigger);
          if (isNaN(timeout)) {
            return logError(
              "dom.invalid-debounce",
              `invalid throttle/debounce value: ${value}`,
              { el, value },
              { attribution: "app" }
            );
          }
          if (throttle) {
            let newKeyDown = false;
            if (event.type === "keydown") {
              const prevKey = this.private(el, DEBOUNCE_PREV_KEY);
              this.putPrivate(el, DEBOUNCE_PREV_KEY, event.key);
              newKeyDown = prevKey !== event.key;
            }
            if (!newKeyDown && this.private(el, THROTTLED)) {
              return false;
            } else {
              callback();
              const t = setTimeout(() => {
                if (asyncFilter()) {
                  this.triggerCycle(el, DEBOUNCE_TRIGGER);
                }
              }, timeout);
              this.putPrivate(el, THROTTLED, t);
            }
          } else {
            setTimeout(() => {
              if (asyncFilter()) {
                this.triggerCycle(el, DEBOUNCE_TRIGGER, currentCycle);
              }
            }, timeout);
          }
          const form = el.form;
          if (form && this.once(form, "bind-debounce")) {
            form.addEventListener("submit", () => {
              Array.from(new FormData(form).entries(), ([name]) => {
                const namedItem = form.elements.namedItem(name);
                const input = namedItem instanceof RadioNodeList ? namedItem[0] : namedItem;
                if (input) {
                  this.incCycle(input, DEBOUNCE_TRIGGER);
                  this.deletePrivate(input, THROTTLED);
                }
              });
            });
          }
          if (this.once(el, "bind-debounce")) {
            el.addEventListener("blur", () => {
              clearTimeout(this.private(el, THROTTLED));
              if (asyncFilter()) {
                this.triggerCycle(el, DEBOUNCE_TRIGGER);
              }
            });
          }
      }
    },
    triggerCycle(el, key, currentCycle) {
      const [cycle, trigger] = this.private(el, key);
      if (!currentCycle) {
        currentCycle = cycle;
      }
      if (currentCycle === cycle) {
        this.incCycle(el, key);
        trigger();
      }
    },
    once(el, key) {
      if (this.private(el, key) === true) {
        return false;
      }
      this.putPrivate(el, key, true);
      return true;
    },
    incCycle(el, key, trigger = function() {
    }) {
      let [currentCycle] = this.private(el, key) || [0, trigger];
      currentCycle++;
      this.putPrivate(el, key, [currentCycle, trigger]);
      return currentCycle;
    },
    // maintains or adds privately used hook information
    // fromEl and toEl can be the same element in the case of a newly added node
    // fromEl and toEl can be any HTML node type, so we need to check if it's an element node
    maintainPrivateHooks(fromEl, toEl, phxViewportTop, phxViewportBottom) {
      if (fromEl.hasAttribute && fromEl.hasAttribute("data-phx-hook") && !toEl.hasAttribute("data-phx-hook")) {
        toEl.setAttribute("data-phx-hook", fromEl.getAttribute("data-phx-hook"));
      }
      if (toEl.hasAttribute && (toEl.hasAttribute(phxViewportTop) || toEl.hasAttribute(phxViewportBottom))) {
        toEl.setAttribute("data-phx-hook", "Phoenix.InfiniteScroll");
      }
    },
    putCustomElHook(el, hook) {
      if (el.isConnected) {
        el.setAttribute("data-phx-hook", "");
      } else {
        logError(
          "hook.non-connected-element",
          `
        hook attached to non-connected DOM element
        ensure you are calling createHook within your connectedCallback. ${el.outerHTML}
      `,
          { el },
          { attribution: "app" }
        );
      }
      this.putPrivate(el, "custom-el-hook", hook);
    },
    getCustomElHook(el) {
      return this.private(el, "custom-el-hook");
    },
    isUsedInput(el) {
      return el.nodeType === Node.ELEMENT_NODE && (this.private(el, PHX_HAS_FOCUSED) || this.private(el, PHX_HAS_SUBMITTED));
    },
    resetForm(form) {
      Array.from(form.elements).forEach((input) => {
        this.deletePrivate(input, PHX_HAS_FOCUSED);
        this.deletePrivate(input, PHX_HAS_SUBMITTED);
      });
    },
    isPhxChild(node) {
      return node.getAttribute && node.getAttribute(PHX_PARENT_ID);
    },
    isPhxSticky(node) {
      return node.getAttribute && node.getAttribute(PHX_STICKY) !== null;
    },
    isChildOfAny(el, parents) {
      return !!parents.find((parent) => parent.contains(el));
    },
    firstPhxChild(el) {
      return this.isPhxChild(el) ? el : this.all(el, `[${PHX_PARENT_ID}]`)[0];
    },
    // Returns the element and the content of all portals in it, as selectors don't match
    // the content of a template.
    portalRoots(el) {
      const portals = DOM.all(el, `template[${PHX_PORTAL}]`);
      return [
        el,
        ...portals.flatMap(
          (portal) => DOM.portalRoots(portal.content)
        )
      ];
    },
    isPortalTemplate(el) {
      return el.tagName === "TEMPLATE" && el.hasAttribute(PHX_PORTAL);
    },
    closestViewEl(el) {
      const portalOrViewEl = el.closest(
        `[${PHX_TELEPORTED_REF}],${PHX_VIEW_SELECTOR}`
      );
      if (!portalOrViewEl) {
        return null;
      }
      if (portalOrViewEl.hasAttribute(PHX_TELEPORTED_REF)) {
        return this.byId(portalOrViewEl.getAttribute(PHX_TELEPORTED_REF));
      } else if (portalOrViewEl.hasAttribute(PHX_SESSION)) {
        return portalOrViewEl;
      }
      return null;
    },
    dispatchEvent(target, name, opts = {}) {
      let defaultBubble = true;
      const isUploadTarget = target.nodeName === "INPUT" && target.type === "file";
      if (isUploadTarget && name === "click") {
        defaultBubble = false;
      }
      const bubbles = opts.bubbles === void 0 ? defaultBubble : !!opts.bubbles;
      const eventOpts = {
        bubbles,
        cancelable: true,
        detail: opts.detail || {}
      };
      const event = name === "click" ? new MouseEvent("click", eventOpts) : new CustomEvent(name, eventOpts);
      return target.dispatchEvent(event);
    },
    cloneNode(node, html) {
      if (typeof html === "undefined") {
        return node.cloneNode(true);
      } else {
        const cloned = node.cloneNode(false);
        cloned.innerHTML = html;
        return cloned;
      }
    },
    // merge attributes from source to target
    // if an element is ignored, we only merge data attributes
    // including removing data attributes that are no longer in the source
    mergeAttrs(target, source, opts = {}) {
      var _a;
      const exclude = new Set(opts.exclude || []);
      const isIgnored = opts.isIgnored;
      const sourceAttrs = source.attributes;
      for (let i = sourceAttrs.length - 1; i >= 0; i--) {
        const name = sourceAttrs[i].name;
        if (!exclude.has(name)) {
          const sourceValue = source.getAttribute(name);
          if (target.getAttribute(name) !== sourceValue && (!isIgnored || isIgnored && name.startsWith("data-"))) {
            target.setAttribute(name, sourceValue);
          }
        } else {
          if (name === "value") {
            const sourceValue = (_a = source.value) != null ? _a : source.getAttribute(name);
            if (target.value === sourceValue) {
              target.setAttribute("value", source.getAttribute(name));
            }
          }
        }
      }
      const targetAttrs = target.attributes;
      for (let i = targetAttrs.length - 1; i >= 0; i--) {
        const name = targetAttrs[i].name;
        if (isIgnored) {
          if (name.startsWith("data-") && !source.hasAttribute(name) && !PHX_PENDING_ATTRS.includes(name)) {
            target.removeAttribute(name);
          }
        } else {
          if (!source.hasAttribute(name)) {
            target.removeAttribute(name);
          }
        }
      }
    },
    mergeFocusedInput(target, source) {
      if (!(target instanceof HTMLSelectElement)) {
        DOM.mergeAttrs(target, source, { exclude: ["value"] });
      }
      if (source.readOnly) {
        target.setAttribute("readonly", true);
      } else {
        target.removeAttribute("readonly");
      }
    },
    hasSelectionRange(el) {
      return el.setSelectionRange && ["text", "textarea", "search", "url", "tel", "password"].includes(el.type);
    },
    restoreFocus(focused, selectionStart, selectionEnd) {
      if (focused instanceof HTMLSelectElement) {
        focused.focus();
      }
      if (!DOM.isTextualInput(focused)) {
        return;
      }
      const wasFocused = focused.matches(":focus");
      if (!wasFocused) {
        focused.focus();
      }
      if (this.hasSelectionRange(focused)) {
        focused.setSelectionRange(selectionStart, selectionEnd);
      }
    },
    /**
     * Returns true if the element is an input that can be focused and edited by the user,
     * so we can skip patching it if it has focus.
     */
    isEditableInput(el) {
      return this.isFormAssociated(el) && !(el instanceof HTMLButtonElement) && !(el instanceof HTMLInputElement && el.type === "button");
    },
    isFormAssociated(el) {
      if (!(el instanceof HTMLElement))
        return false;
      if (el.localName) {
        const customEl = customElements.get(el.localName);
        if (customEl) {
          return customEl.formAssociated === true;
        }
      }
      return el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement || el instanceof HTMLButtonElement;
    },
    syncAttrsToProps(el) {
      if (el instanceof HTMLInputElement && CHECKABLE_INPUTS.indexOf(el.type.toLocaleLowerCase()) >= 0) {
        el.checked = el.getAttribute("checked") !== null;
      }
    },
    isTextualInput(el) {
      return FOCUSABLE_INPUTS.indexOf(el.type) >= 0;
    },
    isNowTriggerFormExternal(el, phxTriggerExternal) {
      return el.getAttribute && el.getAttribute(phxTriggerExternal) !== null && document.body.contains(el);
    },
    cleanChildNodes(container, phxUpdate, reportError = logError) {
      if (DOM.isPhxUpdate(container, phxUpdate, ["append", "prepend", PHX_STREAM])) {
        const toRemove = [];
        container.childNodes.forEach((childNode) => {
          if (!("id" in childNode) || !childNode.id) {
            const isEmptyTextNode = childNode.nodeType === Node.TEXT_NODE && childNode.nodeValue && childNode.nodeValue.trim() === "";
            if (!isEmptyTextNode && childNode.nodeType !== Node.COMMENT_NODE) {
              reportError(
                "dom.invalid-phx-update-child",
                `only HTML element tags with an id are allowed inside containers with phx-update.

removing illegal node: "${("outerHTML" in childNode && childNode.outerHTML || childNode.nodeValue || "").trim()}"

`,
                { container, childNode, phxUpdate },
                { attribution: "app" }
              );
            }
            toRemove.push(childNode);
          }
        });
        toRemove.forEach((childNode) => childNode.remove());
      }
    },
    replaceRootContainer(container, tagName, attrs) {
      const retainedAttrs = /* @__PURE__ */ new Set([
        "id",
        PHX_SESSION,
        PHX_STATIC,
        PHX_MAIN,
        PHX_ROOT_ID
      ]);
      if (container.tagName.toLowerCase() === tagName.toLowerCase()) {
        Array.from(container.attributes).filter((attr) => !retainedAttrs.has(attr.name.toLowerCase())).forEach((attr) => container.removeAttribute(attr.name));
        Object.keys(attrs).filter((name) => !retainedAttrs.has(name.toLowerCase())).forEach((attr) => container.setAttribute(attr, attrs[attr]));
        return container;
      } else {
        const newContainer = document.createElement(tagName);
        Object.keys(attrs).forEach(
          (attr) => newContainer.setAttribute(attr, attrs[attr])
        );
        retainedAttrs.forEach((attr) => {
          const value = container.getAttribute(attr);
          if (value !== null) {
            newContainer.setAttribute(attr, value);
          }
        });
        newContainer.innerHTML = container.innerHTML;
        container.replaceWith(newContainer);
        return newContainer;
      }
    },
    getSticky(el, name, defaultVal) {
      const op = (DOM.private(el, "sticky") || []).find(
        ([existingName]) => name === existingName
      );
      if (op) {
        const [_name, _op, stashedResult] = op;
        return stashedResult;
      } else {
        return typeof defaultVal === "function" ? defaultVal() : defaultVal;
      }
    },
    putSticky(el, name, op) {
      const stashedResult = op(el);
      this.updatePrivate(el, "sticky", [], (ops) => {
        const existingIndex = ops.findIndex(
          ([existingName]) => name === existingName
        );
        if (existingIndex >= 0) {
          ops[existingIndex] = [name, op, stashedResult];
        } else {
          ops.push([name, op, stashedResult]);
        }
        return ops;
      });
    },
    applyStickyOperations(el) {
      const ops = DOM.private(el, "sticky");
      if (!ops) {
        return;
      }
      ops.forEach(([name, op, _stashed]) => this.putSticky(el, name, op));
    },
    // Reorder a child within its parent. When supported, use the atomic
    // moveBefore (https://developer.mozilla.org/en-US/docs/Web/API/Node/moveBefore)
    // so connected custom elements (and other state-bearing nodes like iframes)
    // are not disconnected and reconnected by the move. Falls back to
    // insertBefore otherwise. Passing `ref === null` moves to the end.
    // See also https://github.com/phoenixframework/phoenix_live_view/issues/4212.
    moveOrInsertBefore(parent, child, ref) {
      if (child.isConnected && typeof parent.moveBefore === "function") {
        try {
          parent.moveBefore(child, ref);
          return;
        } catch (e) {
        }
      }
      parent.insertBefore(child, ref);
    },
    isLocked(el) {
      var _a;
      const ref = (_a = el.getAttribute) == null ? void 0 : _a.call(el, PHX_REF_LOCK);
      return ref != null && ref !== this.private(el, "expiredLock");
    },
    attributeIgnored(attribute, ignoredAttributes) {
      return ignoredAttributes.some(
        (toIgnore) => attribute.name == toIgnore || toIgnore === "*" || toIgnore.includes("*") && attribute.name.match(toIgnore) != null
      );
    }
  };
  var dom_default = DOM;

  // js/phoenix_live_view/upload_entry.js
  var UploadEntry = class {
    static isActive(fileEl, file) {
      const ref = file._phxRef;
      const isNew = ref === void 0;
      const activeRefs = fileEl.getAttribute(PHX_ACTIVE_ENTRY_REFS).split(",");
      const isActive = !isNew && activeRefs.indexOf(ref) >= 0;
      return file.size > 0 && (isNew || isActive);
    }
    static isPreflighted(fileEl, file) {
      const preflightedRefs = fileEl.getAttribute(PHX_PREFLIGHTED_REFS).split(",");
      const isPreflighted = preflightedRefs.indexOf(LiveUploader.genFileRef(file)) >= 0;
      return isPreflighted && this.isActive(fileEl, file);
    }
    static isPreflightInProgress(file) {
      return file._preflightInProgress === true;
    }
    static markPreflightInProgress(file) {
      file._preflightInProgress = true;
    }
    constructor(fileEl, file, view, autoUpload) {
      this.ref = LiveUploader.genFileRef(file);
      this.fileEl = fileEl;
      this.file = file;
      this.view = view;
      this.meta = null;
      this._isCancelled = false;
      this._isDone = false;
      this._isErrored = false;
      this._progress = 0;
      this._lastProgressSent = -1;
      this._onCancel = function() {
      };
      this._onDone = function() {
      };
      this._onElUpdated = this.onElUpdated.bind(this);
      this.fileEl.addEventListener(PHX_LIVE_FILE_UPDATED, this._onElUpdated);
      this.autoUpload = autoUpload;
    }
    metadata() {
      return this.meta;
    }
    progress(progress) {
      this._progress = Math.floor(progress);
      if (this._progress > this._lastProgressSent) {
        if (this._progress >= 100) {
          this._progress = 100;
          this._lastProgressSent = 100;
          this._isDone = true;
          this.view.pushFileProgress(this.fileEl, this.ref, 100, () => {
            LiveUploader.untrackFile(this.fileEl, this.file);
            this._onDone();
          });
        } else {
          this._lastProgressSent = this._progress;
          this.view.pushFileProgress(this.fileEl, this.ref, this._progress);
        }
      }
    }
    isCancelled() {
      return this._isCancelled;
    }
    cancel() {
      this.file._preflightInProgress = false;
      this._isCancelled = true;
      this._isDone = true;
      try {
        this._onCancel();
      } finally {
        this._onDone();
      }
    }
    isDone() {
      return this._isDone;
    }
    error(reason = "failed") {
      this.fail(reason, true);
    }
    isErrored() {
      return this._isErrored;
    }
    isAutoUpload() {
      return this.autoUpload;
    }
    onCancel(callback) {
      if (this.isCancelled()) {
        callback();
      } else {
        this._onCancel = callback;
      }
    }
    //private
    // notifyServer is false when the server already recorded the failure,
    // for example for upload writer errors
    fail(reason, notifyServer) {
      if (this._isErrored) {
        return;
      }
      this._isErrored = true;
      this._isDone = true;
      this.fileEl.removeEventListener(PHX_LIVE_FILE_UPDATED, this._onElUpdated);
      try {
        if (notifyServer) {
          this.view.pushFileProgress(this.fileEl, this.ref, { error: reason });
        }
        if (!this.isAutoUpload()) {
          LiveUploader.clearFiles(this.fileEl);
        }
      } finally {
        this._onDone();
      }
    }
    onDone(callback) {
      this._onDone = () => {
        this._onDone = function() {
        };
        this.fileEl.removeEventListener(PHX_LIVE_FILE_UPDATED, this._onElUpdated);
        callback();
      };
    }
    onElUpdated() {
      const activeRefs = this.fileEl.getAttribute(PHX_ACTIVE_ENTRY_REFS).split(",");
      if (activeRefs.indexOf(this.ref) === -1) {
        LiveUploader.untrackFile(this.fileEl, this.file);
        this.cancel();
      }
    }
    toPreflightPayload() {
      return {
        last_modified: this.file.lastModified,
        name: this.file.name,
        relative_path: this.file.webkitRelativePath,
        size: this.file.size,
        type: this.file.type,
        ref: this.ref,
        meta: typeof this.file.meta === "function" ? this.file.meta() : void 0
      };
    }
    uploader(uploaders) {
      if (this.meta.uploader) {
        const callback = uploaders[this.meta.uploader] || this.view.logError(
          "upload.missing-uploader",
          `no uploader configured for ${this.meta.uploader}`,
          { uploader: this.meta.uploader, uploaders }
        );
        return { name: this.meta.uploader, callback };
      } else {
        return { name: "channel", callback: channelUploader };
      }
    }
    zipPostFlight(resp) {
      this.meta = resp.entries[this.ref];
      if (!this.meta) {
        this.view.logError(
          "upload.missing-preflight-response",
          `no preflight upload response returned with ref ${this.ref}`,
          {
            ref: this.ref,
            input: this.fileEl,
            response: resp
          },
          { attribution: "internal" }
        );
      }
    }
  };

  // js/phoenix_live_view/live_uploader.js
  var liveUploaderFileRef = 0;
  var LiveUploader = class _LiveUploader {
    static genFileRef(file) {
      const ref = file._phxRef;
      if (ref !== void 0) {
        return ref;
      } else {
        file._phxRef = (liveUploaderFileRef++).toString();
        return file._phxRef;
      }
    }
    static getEntryDataURL(inputEl, ref) {
      const file = this.activeFiles(inputEl).find(
        (file2) => this.genFileRef(file2) === ref
      );
      if (!file)
        return null;
      return URL.createObjectURL(file);
    }
    static hasUploadsInProgress(formEl) {
      let active = 0;
      dom_default.findUploadInputs(formEl).forEach((input) => {
        if (input.getAttribute(PHX_PREFLIGHTED_REFS) !== input.getAttribute(PHX_DONE_REFS)) {
          active++;
        }
      });
      return active > 0;
    }
    static inputsWithUploadErrors(formEl) {
      return dom_default.findUploadInputs(formEl).filter(
        (input) => (input.getAttribute(PHX_ERROR_REFS) || "") !== ""
      );
    }
    static serializeUploads(inputEl) {
      const files = this.activeFiles(inputEl);
      const fileData = {};
      files.forEach((file) => {
        const entry = { path: inputEl.name };
        const uploadRef = inputEl.getAttribute(PHX_UPLOAD_REF);
        fileData[uploadRef] = fileData[uploadRef] || [];
        entry.ref = this.genFileRef(file);
        entry.last_modified = file.lastModified;
        entry.name = file.name || entry.ref;
        entry.relative_path = file.webkitRelativePath;
        entry.type = file.type;
        entry.size = file.size;
        if (typeof file.meta === "function") {
          entry.meta = file.meta();
        }
        fileData[uploadRef].push(entry);
      });
      return fileData;
    }
    static clearFiles(inputEl) {
      inputEl.value = null;
      inputEl.removeAttribute(PHX_UPLOAD_REF);
      dom_default.putPrivate(inputEl, "files", []);
    }
    static untrackFile(inputEl, file) {
      dom_default.putPrivate(
        inputEl,
        "files",
        dom_default.private(inputEl, "files").filter((f) => !Object.is(f, file))
      );
    }
    /**
     * @param {HTMLInputElement} inputEl
     * @param {Array<File|Blob>} files
     * @param {DataTransfer} [dataTransfer]
     */
    static trackFiles(inputEl, files, dataTransfer) {
      if (inputEl.getAttribute("multiple") !== null) {
        const newFiles = files.filter(
          (file) => !this.activeFiles(inputEl).find((f) => Object.is(f, file))
        );
        dom_default.updatePrivate(
          inputEl,
          "files",
          [],
          (existing) => existing.concat(newFiles)
        );
        inputEl.value = "";
      } else {
        if (dataTransfer && dataTransfer.files.length > 0) {
          inputEl.files = dataTransfer.files;
        }
        dom_default.putPrivate(inputEl, "files", files);
      }
    }
    static activeFileInputs(formEl) {
      return dom_default.findUploadInputs(formEl).filter(
        (el) => el.files && this.activeFiles(el).length > 0
      );
    }
    static activeFiles(input) {
      return (dom_default.private(input, "files") || []).filter(
        (f) => UploadEntry.isActive(input, f)
      );
    }
    static inputsAwaitingPreflight(formEl) {
      return dom_default.findUploadInputs(formEl).filter(
        (input) => this.filesAwaitingPreflight(input).length > 0
      );
    }
    static filesAwaitingPreflight(input) {
      return this.activeFiles(input).filter(
        (f) => !UploadEntry.isPreflighted(input, f) && !UploadEntry.isPreflightInProgress(f)
      );
    }
    static markPreflightInProgress(entries) {
      entries.forEach((entry) => UploadEntry.markPreflightInProgress(entry.file));
    }
    constructor(inputEl, view, onComplete) {
      this.autoUpload = dom_default.isAutoUpload(inputEl);
      this.view = view;
      this.onComplete = onComplete;
      this._entries = Array.from(
        _LiveUploader.filesAwaitingPreflight(inputEl) || []
      ).map((file) => new UploadEntry(inputEl, file, view, this.autoUpload));
      _LiveUploader.markPreflightInProgress(this._entries);
      this.numEntriesInProgress = this._entries.length;
    }
    isAutoUpload() {
      return this.autoUpload;
    }
    entries() {
      return this._entries;
    }
    cancel() {
      this._entries.filter((entry) => !entry.isDone()).forEach((entry) => entry.cancel());
    }
    initAdapterUpload(resp, onError, liveSocket) {
      this._entries = this._entries.map((entry) => {
        if (entry.isCancelled()) {
          this.numEntriesInProgress--;
          if (this.numEntriesInProgress === 0) {
            this.onComplete();
          }
        } else {
          entry.zipPostFlight(resp);
          entry.onDone(() => {
            this.numEntriesInProgress--;
            if (this.numEntriesInProgress === 0) {
              this.onComplete();
            }
          });
        }
        return entry;
      });
      const groupedEntries = this._entries.reduce((acc, entry) => {
        if (!entry.meta) {
          return acc;
        }
        const { name, callback } = entry.uploader(liveSocket.uploaders);
        acc[name] = acc[name] || { callback, entries: [] };
        acc[name].entries.push(entry);
        return acc;
      }, {});
      for (const name in groupedEntries) {
        const { callback, entries } = groupedEntries[name];
        callback(entries, onError, resp, liveSocket);
      }
    }
  };

  // js/phoenix_live_view/aria.ts
  var ARIA = {
    anyOf(instance, classes) {
      return classes.some((name) => instance instanceof name);
    },
    isFocusable(el, interactiveOnly = false) {
      return el instanceof HTMLAnchorElement && el.rel !== "ignore" || el instanceof HTMLAreaElement && el.href !== void 0 || !("disabled" in el && el.disabled) && this.anyOf(el, [
        HTMLInputElement,
        HTMLSelectElement,
        HTMLTextAreaElement,
        HTMLButtonElement
      ]) || el instanceof HTMLIFrameElement || el instanceof HTMLElement && el.tabIndex >= 0 && el.getAttribute("aria-hidden") !== "true" || !interactiveOnly && el.getAttribute("tabindex") !== null && el.getAttribute("aria-hidden") !== "true";
    },
    attemptFocus(el, interactiveOnly = false) {
      if (this.isFocusable(el, interactiveOnly)) {
        try {
          el.focus();
        } catch (e) {
        }
      }
      return !!document.activeElement && document.activeElement.isSameNode(el);
    },
    focusFirstInteractive(el) {
      let child = el.firstElementChild;
      while (child) {
        if (this.attemptFocus(child, true) || this.focusFirstInteractive(child)) {
          return true;
        }
        child = child.nextElementSibling;
      }
      return false;
    },
    focusFirst(el) {
      let child = el.firstElementChild;
      while (child) {
        if (this.attemptFocus(child) || this.focusFirst(child)) {
          return true;
        }
        child = child.nextElementSibling;
      }
      return false;
    },
    focusLast(el) {
      let child = el.lastElementChild;
      while (child) {
        if (this.attemptFocus(child) || this.focusLast(child)) {
          return true;
        }
        child = child.previousElementSibling;
      }
      return false;
    }
  };
  var aria_default = ARIA;

  // js/phoenix_live_view/hooks.ts
  var findScrollContainer = (el) => {
    if (["HTML", "BODY"].indexOf(el.nodeName.toUpperCase()) >= 0)
      return null;
    if (["scroll", "auto"].indexOf(getComputedStyle(el).overflowY) >= 0)
      return el;
    return findScrollContainer(el.parentElement);
  };
  var scrollTop = (scrollContainer) => {
    if (scrollContainer) {
      return scrollContainer.scrollTop;
    } else {
      return document.documentElement.scrollTop || document.body.scrollTop;
    }
  };
  var bottom = (scrollContainer) => {
    if (scrollContainer) {
      return scrollContainer.getBoundingClientRect().bottom;
    } else {
      return window.innerHeight || document.documentElement.clientHeight;
    }
  };
  var top = (scrollContainer) => {
    if (scrollContainer) {
      return scrollContainer.getBoundingClientRect().top;
    } else {
      return 0;
    }
  };
  var isAtViewportTop = (el, scrollContainer) => {
    const rect = el.getBoundingClientRect();
    return Math.ceil(rect.top) >= top(scrollContainer) && Math.floor(rect.top) <= bottom(scrollContainer);
  };
  var isAtViewportBottom = (el, scrollContainer) => {
    const rect = el.getBoundingClientRect();
    return Math.ceil(rect.bottom) >= top(scrollContainer) && Math.floor(rect.bottom) <= bottom(scrollContainer);
  };
  var isWithinViewport = (el, scrollContainer) => {
    const rect = el.getBoundingClientRect();
    return Math.ceil(rect.top) >= top(scrollContainer) && Math.floor(rect.top) <= bottom(scrollContainer);
  };
  var InfiniteScroll = {
    mounted() {
      this.scrollContainer = findScrollContainer(this.el);
      let scrollBefore = scrollTop(this.scrollContainer);
      let topOverran = false;
      const throttleInterval = 500;
      let pendingOp = null;
      const onTopOverrun = this.throttle(
        throttleInterval,
        (topEvent, firstChild) => {
          pendingOp = () => true;
          this.liveSocket.js().push(this.el, topEvent, {
            value: { id: firstChild.id, _overran: true },
            callback: () => {
              pendingOp = null;
            }
          });
        }
      );
      const onFirstChildAtTop = this.throttle(
        throttleInterval,
        (topEvent, firstChild) => {
          pendingOp = () => firstChild.scrollIntoView({ block: "start" });
          this.liveSocket.js().push(this.el, topEvent, {
            value: { id: firstChild.id },
            callback: () => {
              pendingOp = null;
              window.requestAnimationFrame(() => {
                if (!isWithinViewport(firstChild, this.scrollContainer)) {
                  firstChild.scrollIntoView({ block: "start" });
                }
              });
            }
          });
        }
      );
      const onLastChildAtBottom = this.throttle(
        throttleInterval,
        (bottomEvent, lastChild) => {
          pendingOp = () => lastChild.scrollIntoView({ block: "end" });
          this.liveSocket.js().push(this.el, bottomEvent, {
            value: { id: lastChild.id },
            callback: () => {
              pendingOp = null;
              window.requestAnimationFrame(() => {
                if (!isWithinViewport(lastChild, this.scrollContainer)) {
                  lastChild.scrollIntoView({ block: "end" });
                }
              });
            }
          });
        }
      );
      this.throttles = [onTopOverrun, onFirstChildAtTop, onLastChildAtBottom];
      this.onScroll = (_e) => {
        const scrollNow = scrollTop(this.scrollContainer);
        if (pendingOp) {
          scrollBefore = scrollNow;
          return pendingOp();
        }
        const rect = this.findOverrunTarget();
        const topEvent = this.el.getAttribute(
          this.liveSocket.binding("viewport-top")
        );
        const bottomEvent = this.el.getAttribute(
          this.liveSocket.binding("viewport-bottom")
        );
        const lastChild = this.el.lastElementChild;
        const firstChild = this.el.firstElementChild;
        const isScrollingUp = scrollNow < scrollBefore;
        const isScrollingDown = scrollNow > scrollBefore;
        if (isScrollingUp && topEvent && !topOverran && rect.top >= 0) {
          topOverran = true;
          onTopOverrun(topEvent, firstChild);
        } else if (isScrollingDown && topOverran && rect.top <= 0) {
          topOverran = false;
        }
        if (topEvent && isScrollingUp && firstChild && isAtViewportTop(firstChild, this.scrollContainer)) {
          onFirstChildAtTop(topEvent, firstChild);
        } else if (bottomEvent && isScrollingDown && lastChild && isAtViewportBottom(lastChild, this.scrollContainer)) {
          onLastChildAtBottom(bottomEvent, lastChild);
        }
        scrollBefore = scrollNow;
      };
      if (this.scrollContainer) {
        this.scrollContainer.addEventListener("scroll", this.onScroll);
      } else {
        window.addEventListener("scroll", this.onScroll);
      }
    },
    updated() {
      if (this.scrollContainer && !this.scrollContainer.isConnected) {
        this.destroyed();
        this.mounted();
      }
    },
    destroyed() {
      var _a;
      (_a = this.throttles) == null ? void 0 : _a.forEach((throttled) => throttled.cancel());
      this.throttles = null;
      if (this.scrollContainer) {
        this.scrollContainer.removeEventListener("scroll", this.onScroll);
      } else {
        window.removeEventListener("scroll", this.onScroll);
      }
    },
    throttle(interval, callback) {
      let lastCallAt = 0;
      let timer = null;
      const throttled = (...args) => {
        const now = Date.now();
        const remainingTime = interval - (now - lastCallAt);
        if (remainingTime <= 0 || remainingTime > interval) {
          if (timer !== null) {
            clearTimeout(timer);
            timer = null;
          }
          lastCallAt = now;
          callback(...args);
        } else if (timer === null) {
          timer = setTimeout(() => {
            lastCallAt = Date.now();
            timer = null;
            callback(...args);
          }, remainingTime);
        }
      };
      throttled.cancel = () => {
        if (timer !== null) {
          clearTimeout(timer);
          timer = null;
        }
      };
      return throttled;
    },
    findOverrunTarget() {
      let rect;
      const overrunTarget = this.el.getAttribute(
        this.liveSocket.binding(PHX_VIEWPORT_OVERRUN_TARGET)
      );
      if (overrunTarget) {
        const overrunEl = document.getElementById(overrunTarget);
        if (overrunEl) {
          rect = overrunEl.getBoundingClientRect();
        } else {
          throw new Error("did not find element with id " + overrunTarget);
        }
      } else {
        rect = this.el.getBoundingClientRect();
      }
      return rect;
    }
  };
  var LiveFileUpload = {
    activeRefs() {
      return this.el.getAttribute(PHX_ACTIVE_ENTRY_REFS);
    },
    preflightedRefs() {
      return this.el.getAttribute(PHX_PREFLIGHTED_REFS);
    },
    errorRefs() {
      return this.el.getAttribute(PHX_ERROR_REFS) || "";
    },
    hasSelectedFiles() {
      var _a;
      return (((_a = this.el.files) == null ? void 0 : _a.length) || 0) > 0 || LiveUploader.activeFiles(this.el).length > 0 || this.activeRefs() !== "" || this.errorRefs() !== "";
    },
    maybeRemoveRequired() {
      if (this.hasSelectedFiles()) {
        this.el.removeAttribute("required");
      }
    },
    maybeRemoveDisabled() {
      if (!this.el.hasAttribute("data-phx-user-disabled")) {
        this.el.disabled = false;
      }
    },
    mounted() {
      this.js().ignoreAttributes(this.el, ["value"]);
      this.preflightedWas = this.preflightedRefs();
      this.errorRefsWas = this.errorRefs();
      this.el.addEventListener("input", () => this.maybeRemoveRequired());
      if (this.activeRefs() === "") {
        this.el.value = "";
      }
      this.maybeRemoveRequired();
      this.maybeRemoveDisabled();
    },
    updated() {
      const newPreflights = this.preflightedRefs();
      const newErrorRefs = this.errorRefs();
      if (this.errorRefsWas !== newErrorRefs) {
        this.errorRefsWas = newErrorRefs;
        if (newErrorRefs !== "") {
          this.__view().cancelSubmit(this.el.form, {
            reason: "entry-errors",
            inputs: [this.el]
          });
        }
      }
      if (this.preflightedWas !== newPreflights) {
        this.preflightedWas = newPreflights;
        if (newPreflights === "") {
          this.__view().cancelSubmit(this.el.form, {
            reason: "entries-removed",
            inputs: [this.el]
          });
        }
      }
      if (this.activeRefs() === "") {
        this.el.value = "";
      }
      this.maybeRemoveRequired();
      this.maybeRemoveDisabled();
      this.el.dispatchEvent(new CustomEvent(PHX_LIVE_FILE_UPDATED));
    },
    disconnected() {
      this.el.disabled = true;
    },
    reconnected() {
      this.maybeRemoveDisabled();
    }
  };
  var LiveImgPreview = {
    mounted() {
      this.ref = this.el.getAttribute("data-phx-entry-ref");
      this.inputEl = document.getElementById(
        this.el.getAttribute(PHX_UPLOAD_REF)
      );
      this.url = LiveUploader.getEntryDataURL(this.inputEl, this.ref);
      this.el.src = this.url;
    },
    destroyed() {
      URL.revokeObjectURL(this.url);
    }
  };
  var Hooks = {
    LiveFileUpload,
    LiveImgPreview,
    FocusWrap: {
      mounted() {
        this.focusStart = this.el.firstElementChild;
        this.focusEnd = this.el.lastElementChild;
        this.focusStart.addEventListener("focus", (e) => {
          if (!e.relatedTarget || !this.el.contains(e.relatedTarget)) {
            const nextFocus = e.target.nextElementSibling;
            aria_default.attemptFocus(nextFocus) || aria_default.focusFirst(nextFocus);
          } else {
            aria_default.focusLast(this.el);
          }
        });
        this.focusEnd.addEventListener("focus", (e) => {
          if (!e.relatedTarget || !this.el.contains(e.relatedTarget)) {
            const nextFocus = e.target.previousElementSibling;
            aria_default.attemptFocus(nextFocus) || aria_default.focusLast(nextFocus);
          } else {
            aria_default.focusFirst(this.el);
          }
        });
        if (!this.el.contains(document.activeElement)) {
          this.el.addEventListener("phx:show-end", () => this.el.focus());
          if (window.getComputedStyle(this.el).display !== "none") {
            aria_default.focusFirst(this.el);
          }
        }
      }
    },
    InfiniteScroll
  };
  var hooks_default = Hooks;

  // js/phoenix_live_view/element_ref.ts
  var ElementRef = class _ElementRef {
    static onUnlock(el, callback) {
      const closestLock = el.closest(`[${PHX_REF_LOCK}]`);
      if (!closestLock) {
        return callback();
      }
      const ref = closestLock.getAttribute(PHX_REF_LOCK);
      const event = `phx:undo-lock:${ref}`;
      const onUnlock = (e) => {
        if (e.target !== closestLock)
          return;
        closestLock.removeEventListener(event, onUnlock);
        _ElementRef.onUnlock(el, callback);
      };
      closestLock.addEventListener(event, onUnlock);
    }
    constructor(el) {
      this.el = el;
      this.loadingRef = el.hasAttribute(PHX_REF_LOADING) ? parseInt(el.getAttribute(PHX_REF_LOADING), 10) : null;
      this.lockRef = el.hasAttribute(PHX_REF_LOCK) ? parseInt(el.getAttribute(PHX_REF_LOCK), 10) : null;
    }
    // public
    /** Restore the element before patching, while it still has the original refs. */
    release(ref) {
      if (!this.isWithin(ref))
        return;
      if (this.isLockUndoneBy(ref))
        this.el.removeAttribute(PHX_REF_LOCK);
      this.undoLoading(ref);
      if (this.isFullyResolvedBy(ref))
        this.el.removeAttribute(PHX_REF_SRC);
    }
    /** Notify listeners after patching. A hook may already have set new refs. */
    dispatchUndoEvents(ref, phxEvent) {
      if (!this.isWithin(ref)) {
        dom_default.updatePrivate(this.el, PHX_PENDING_REFS, [], (pendingRefs) => {
          pendingRefs.push(ref);
          return pendingRefs;
        });
        return;
      }
      if (this.isLockUndoneBy(ref))
        this.dispatchUndo("lock", this.lockRef, ref, phxEvent);
      if (this.isLoadingUndoneBy(ref) && this.canUndoLoading(ref))
        this.dispatchUndo("loading", this.loadingRef, ref, phxEvent);
      dom_default.updatePrivate(this.el, PHX_PENDING_REFS, [], (pendingRefs) => {
        return pendingRefs.filter((pendingRef) => {
          if (this.loadingRef && this.loadingRef > pendingRef) {
            this.dispatchUndo("loading", pendingRef, pendingRef, phxEvent);
          }
          if (this.lockRef && this.lockRef > pendingRef) {
            this.dispatchUndo("lock", pendingRef, pendingRef, phxEvent);
          }
          return pendingRef > ref;
        });
      });
    }
    dispatchUndo(kind, elRef, ref, phxEvent) {
      this.el.dispatchEvent(
        new CustomEvent(`phx:undo-${kind}:${elRef}`, {
          detail: { ref, event: phxEvent },
          bubbles: true,
          cancelable: false
        })
      );
    }
    // private
    isWithin(ref) {
      return !(this.loadingRef !== null && this.loadingRef > ref && this.lockRef !== null && this.lockRef > ref);
    }
    undoLoading(ref) {
      if (!this.isLoadingUndoneBy(ref)) {
        if (this.canUndoLoading(ref) && this.el.classList.contains("phx-submit-loading")) {
          this.el.classList.remove("phx-change-loading");
        }
        return;
      }
      if (this.canUndoLoading(ref)) {
        this.el.removeAttribute(PHX_REF_LOADING);
        const disabledVal = this.el.getAttribute(PHX_DISABLED);
        const readOnlyVal = this.el.getAttribute(PHX_READONLY);
        if (readOnlyVal !== null && "readOnly" in this.el) {
          this.el.readOnly = readOnlyVal === "true" ? true : false;
          this.el.removeAttribute(PHX_READONLY);
        }
        if (disabledVal !== null && "disabled" in this.el) {
          this.el.disabled = disabledVal === "true" ? true : false;
          this.el.removeAttribute(PHX_DISABLED);
        }
        const disableRestore = this.el.getAttribute(PHX_DISABLE_WITH_RESTORE);
        if (disableRestore !== null) {
          this.el.textContent = disableRestore;
          this.el.removeAttribute(PHX_DISABLE_WITH_RESTORE);
        }
      }
      PHX_EVENT_CLASSES.forEach((name) => {
        if (name !== "phx-submit-loading" || this.canUndoLoading(ref)) {
          dom_default.removeClass(this.el, name);
        }
      });
    }
    isLoadingUndoneBy(ref) {
      return this.loadingRef === null ? false : this.loadingRef <= ref;
    }
    isLockUndoneBy(ref) {
      return this.lockRef === null ? false : this.lockRef <= ref;
    }
    isFullyResolvedBy(ref) {
      return (this.loadingRef === null || this.loadingRef <= ref) && (this.lockRef === null || this.lockRef <= ref);
    }
    // only remove the phx-submit-loading class if we are not locked
    canUndoLoading(ref) {
      return this.lockRef === null || this.lockRef <= ref;
    }
  };

  // js/phoenix_live_view/dom_post_morph_restorer.ts
  var DOMPostMorphRestorer = class {
    constructor(containerBefore, containerAfter, updateType) {
      const idsBefore = /* @__PURE__ */ new Set();
      const idsAfter = new Set(
        [...containerAfter.children].map((child) => child.id)
      );
      const elementsToModify = [];
      Array.from(containerBefore.children).forEach((child) => {
        if (child.id) {
          idsBefore.add(child.id);
          if (idsAfter.has(child.id)) {
            const previousElementId = child.previousElementSibling && child.previousElementSibling.id;
            elementsToModify.push({
              elementId: child.id,
              previousElementId
            });
          }
        }
      });
      this.containerId = containerAfter.id;
      this.updateType = updateType;
      this.elementsToModify = elementsToModify;
      this.elementIdsToAdd = [...idsAfter].filter((id) => !idsBefore.has(id));
    }
    // We do the following to optimize append/prepend operations:
    //   1) Track ids of modified elements & of new elements
    //   2) All the modified elements are put back in the correct position in the DOM tree
    //      by storing the id of their previous sibling
    //   3) New elements are going to be put in the right place by morphdom during append.
    //      For prepend, we move them to the first position in the container
    perform(byId = (id) => document.getElementById(id)) {
      const container = byId(this.containerId);
      if (!container) {
        return;
      }
      this.elementsToModify.forEach((elementToModify) => {
        if (elementToModify.previousElementId) {
          maybe(byId(elementToModify.previousElementId), (previousElem) => {
            maybe(byId(elementToModify.elementId), (elem) => {
              const isInRightPlace = elem.previousElementSibling && elem.previousElementSibling.id == previousElem.id;
              if (!isInRightPlace) {
                previousElem.insertAdjacentElement("afterend", elem);
              }
            });
          });
        } else {
          maybe(byId(elementToModify.elementId), (elem) => {
            const isInRightPlace = elem.previousElementSibling == null;
            if (!isInRightPlace) {
              container.insertAdjacentElement("afterbegin", elem);
            }
          });
        }
      });
      if (this.updateType == "prepend") {
        this.elementIdsToAdd.reverse().forEach((elemId) => {
          maybe(
            byId(elemId),
            (elem) => container.insertAdjacentElement("afterbegin", elem)
          );
        });
      }
    }
  };

  // js/phoenix_live_view/stream.ts
  function allWithPortals(root, selector) {
    const matches = [];
    if (root instanceof Element && root.matches(selector)) {
      matches.push(root);
    }
    dom_default.all(root, selector, (el) => matches.push(el));
    dom_default.all(root, `template[${PHX_PORTAL}]`, (tpl) => {
      if (dom_default.isPortalTemplate(tpl)) {
        matches.push(...allWithPortals(tpl.content, selector));
      }
    });
    return matches;
  }
  function extractStreams(root, rawStreams, transformItem) {
    const byContainer = /* @__PURE__ */ new Map();
    if (rawStreams.size === 0)
      return { byContainer, unattached: [] };
    const rawByRef = /* @__PURE__ */ new Map();
    rawStreams.forEach((stream) => rawByRef.set(String(stream[0]), stream));
    const usedRefs = /* @__PURE__ */ new Set();
    const markers = allWithPortals(root, `[${PHX_STREAM_ID}]`);
    const seenByContainer = /* @__PURE__ */ new Map();
    for (const marker of markers) {
      const ref = decodeURIComponent(marker.getAttribute(PHX_STREAM_ID));
      const container = marker.parentElement;
      marker.remove();
      const raw = rawByRef.get(ref);
      if (!raw || !container || !container.id)
        continue;
      let seenRefs = seenByContainer.get(container);
      if (!seenRefs) {
        seenRefs = /* @__PURE__ */ new Set();
        seenByContainer.set(container, seenRefs);
      }
      if (seenRefs.has(ref))
        continue;
      seenRefs.add(ref);
      usedRefs.add(ref);
      const [_ref, rawInserts, rawDeletes, rawReset] = raw;
      const optsById = /* @__PURE__ */ new Map();
      for (const [id, at, limit, updateOnly] of rawInserts) {
        optsById.set(id, {
          id,
          at,
          limit: limit != null ? limit : null,
          updateOnly: !!updateOnly
        });
      }
      const inserts = [];
      const items = /* @__PURE__ */ new Map();
      for (const child of Array.from(container.children)) {
        const opt = child.id ? optsById.get(child.id) : void 0;
        if (opt) {
          inserts.push(opt);
          items.set(child.id, transformItem ? transformItem(child) : child);
          child.remove();
        }
      }
      const op = {
        ref,
        inserts,
        deleteIds: Array.from(rawDeletes),
        reset: rawReset !== void 0,
        items
      };
      const list = byContainer.get(container.id) || [];
      list.push(op);
      byContainer.set(container.id, list);
    }
    const unattached = [];
    rawStreams.forEach((stream) => {
      if (!usedRefs.has(String(stream[0])))
        unattached.push(stream);
    });
    return { byContainer, unattached };
  }
  function simulateStream(initialIds, ops, mergedItems, initialRefById) {
    let ids = initialIds.slice();
    const idSet = new Set(ids);
    const touched = /* @__PURE__ */ new Set();
    const refById = new Map(initialRefById || []);
    const items = new Map(mergedItems || []);
    let front = [];
    const flushFront = () => {
      if (front.length > 0) {
        front.reverse();
        ids = front.concat(ids);
        front = [];
      }
    };
    for (const op of ops) {
      let prevIds = null;
      if (op.reset) {
        flushFront();
        if (op.ref === "") {
          prevIds = new Set(ids);
          ids = [];
          idSet.clear();
          touched.clear();
          refById.clear();
        } else {
          prevIds = /* @__PURE__ */ new Set();
          const kept = [];
          for (const id of ids) {
            if (refById.get(id) === op.ref) {
              prevIds.add(id);
              idSet.delete(id);
              touched.delete(id);
              refById.delete(id);
            } else {
              kept.push(id);
            }
          }
          ids = kept;
        }
      }
      if (op.deleteIds.length > 0) {
        flushFront();
        const del = new Set(op.deleteIds);
        ids = ids.filter((id) => !del.has(id));
        del.forEach((id) => {
          idSet.delete(id);
          touched.delete(id);
          refById.delete(id);
        });
      }
      if (!mergedItems) {
        op.items.forEach((el, id) => items.set(id, el));
      }
      for (const { id, at, limit, updateOnly } of op.inserts) {
        if (idSet.has(id)) {
          touched.add(id);
          refById.set(id, op.ref);
        } else if (!updateOnly || (prevIds == null ? void 0 : prevIds.has(id))) {
          if (at === 0 && limit === null) {
            front.push(id);
          } else {
            flushFront();
            if (at === 0) {
              ids.unshift(id);
            } else if (at === -1 || at >= ids.length) {
              ids.push(id);
            } else {
              ids.splice(at, 0, id);
            }
          }
          idSet.add(id);
          touched.add(id);
          refById.set(id, op.ref);
          if (limit !== null) {
            if (limit < 0 && ids.length > -limit) {
              const evicted = ids.slice(0, ids.length + limit);
              ids = ids.slice(ids.length + limit);
              for (const evId of evicted) {
                idSet.delete(evId);
                touched.delete(evId);
                refById.delete(evId);
              }
            } else if (limit >= 0 && ids.length > limit) {
              const evicted = ids.slice(limit);
              ids = ids.slice(0, limit);
              for (const evId of evicted) {
                idSet.delete(evId);
                touched.delete(evId);
                refById.delete(evId);
              }
            }
          }
        }
      }
    }
    flushFront();
    return { ids, touched, refById, items };
  }

  // ../node_modules/morphdom/dist/morphdom-esm.js
  var DOCUMENT_FRAGMENT_NODE = 11;
  function morphAttrs(fromNode, toNode) {
    var toNodeAttrs = toNode.attributes;
    var attr;
    var attrName;
    var attrNamespaceURI;
    var attrValue;
    var fromValue;
    if (toNode.nodeType === DOCUMENT_FRAGMENT_NODE || fromNode.nodeType === DOCUMENT_FRAGMENT_NODE) {
      return;
    }
    for (var i = toNodeAttrs.length - 1; i >= 0; i--) {
      attr = toNodeAttrs[i];
      attrName = attr.name;
      attrNamespaceURI = attr.namespaceURI;
      attrValue = attr.value;
      if (attrNamespaceURI) {
        attrName = attr.localName || attrName;
        fromValue = fromNode.getAttributeNS(attrNamespaceURI, attrName);
        if (fromValue !== attrValue) {
          if (attr.prefix === "xmlns") {
            attrName = attr.name;
          }
          fromNode.setAttributeNS(attrNamespaceURI, attrName, attrValue);
        }
      } else {
        fromValue = fromNode.getAttribute(attrName);
        if (fromValue !== attrValue) {
          fromNode.setAttribute(attrName, attrValue);
        }
      }
    }
    var fromNodeAttrs = fromNode.attributes;
    for (var d = fromNodeAttrs.length - 1; d >= 0; d--) {
      attr = fromNodeAttrs[d];
      attrName = attr.name;
      attrNamespaceURI = attr.namespaceURI;
      if (attrNamespaceURI) {
        attrName = attr.localName || attrName;
        if (!toNode.hasAttributeNS(attrNamespaceURI, attrName)) {
          fromNode.removeAttributeNS(attrNamespaceURI, attrName);
        }
      } else {
        if (!toNode.hasAttribute(attrName)) {
          fromNode.removeAttribute(attrName);
        }
      }
    }
  }
  var range;
  var NS_XHTML = "http://www.w3.org/1999/xhtml";
  var doc = typeof document === "undefined" ? void 0 : document;
  var HAS_TEMPLATE_SUPPORT = !!doc && "content" in doc.createElement("template");
  var HAS_RANGE_SUPPORT = !!doc && doc.createRange && "createContextualFragment" in doc.createRange();
  function createFragmentFromTemplate(str) {
    var template = doc.createElement("template");
    template.innerHTML = str;
    return template.content.childNodes[0];
  }
  function createFragmentFromRange(str) {
    if (!range) {
      range = doc.createRange();
      range.selectNode(doc.body);
    }
    var fragment = range.createContextualFragment(str);
    return fragment.childNodes[0];
  }
  function createFragmentFromWrap(str) {
    var fragment = doc.createElement("body");
    fragment.innerHTML = str;
    return fragment.childNodes[0];
  }
  function toElement(str) {
    str = str.trim();
    if (HAS_TEMPLATE_SUPPORT) {
      return createFragmentFromTemplate(str);
    } else if (HAS_RANGE_SUPPORT) {
      return createFragmentFromRange(str);
    }
    return createFragmentFromWrap(str);
  }
  function compareNodeNames(fromEl, toEl) {
    var fromNodeName = fromEl.nodeName;
    var toNodeName = toEl.nodeName;
    var fromCodeStart, toCodeStart;
    if (fromNodeName === toNodeName) {
      return true;
    }
    fromCodeStart = fromNodeName.charCodeAt(0);
    toCodeStart = toNodeName.charCodeAt(0);
    if (fromCodeStart <= 90 && toCodeStart >= 97) {
      return fromNodeName === toNodeName.toUpperCase();
    } else if (toCodeStart <= 90 && fromCodeStart >= 97) {
      return toNodeName === fromNodeName.toUpperCase();
    } else {
      return false;
    }
  }
  function createElementNS(name, namespaceURI) {
    return !namespaceURI || namespaceURI === NS_XHTML ? doc.createElement(name) : doc.createElementNS(namespaceURI, name);
  }
  function moveChildren(fromEl, toEl) {
    var curChild = fromEl.firstChild;
    while (curChild) {
      var nextChild = curChild.nextSibling;
      toEl.appendChild(curChild);
      curChild = nextChild;
    }
    return toEl;
  }
  function syncBooleanAttrProp(fromEl, toEl, name) {
    if (fromEl[name] !== toEl[name]) {
      fromEl[name] = toEl[name];
      if (fromEl[name]) {
        fromEl.setAttribute(name, "");
      } else {
        fromEl.removeAttribute(name);
      }
    }
  }
  var specialElHandlers_default = {
    OPTION: function(fromEl, toEl) {
      var parentNode = fromEl.parentNode;
      if (parentNode) {
        var parentName = parentNode.nodeName.toUpperCase();
        if (parentName === "OPTGROUP") {
          parentNode = parentNode.parentNode;
          parentName = parentNode && parentNode.nodeName.toUpperCase();
        }
        if (parentName === "SELECT" && !parentNode.hasAttribute("multiple")) {
          if (fromEl.hasAttribute("selected") && !toEl.selected) {
            fromEl.setAttribute("selected", "selected");
            fromEl.removeAttribute("selected");
          }
          parentNode.selectedIndex = -1;
        }
      }
      syncBooleanAttrProp(fromEl, toEl, "selected");
    },
    /**
     * The "value" attribute is special for the <input> element since it sets
     * the initial value. Changing the "value" attribute without changing the
     * "value" property will have no effect since it is only used to the set the
     * initial value.  Similar for the "checked" attribute, and "disabled".
     */
    INPUT: function(fromEl, toEl) {
      syncBooleanAttrProp(fromEl, toEl, "checked");
      syncBooleanAttrProp(fromEl, toEl, "disabled");
      if (fromEl.value !== toEl.value) {
        fromEl.value = toEl.value;
      }
      if (!toEl.hasAttribute("value")) {
        fromEl.removeAttribute("value");
      }
    },
    TEXTAREA: function(fromEl, toEl) {
      var newValue = toEl.value;
      if (fromEl.value !== newValue) {
        fromEl.value = newValue;
      }
      var firstChild = fromEl.firstChild;
      if (firstChild) {
        var oldValue = firstChild.nodeValue;
        if (oldValue == newValue || !newValue && oldValue == fromEl.placeholder) {
          return;
        }
        firstChild.nodeValue = newValue;
      }
    },
    SELECT: function(fromEl, toEl) {
      if (!toEl.hasAttribute("multiple")) {
        var selectedIndex = -1;
        var i = 0;
        var curChild = fromEl.firstChild;
        var optgroup;
        var nodeName;
        while (curChild) {
          nodeName = curChild.nodeName && curChild.nodeName.toUpperCase();
          if (nodeName === "OPTGROUP") {
            optgroup = curChild;
            curChild = optgroup.firstChild;
            if (!curChild) {
              curChild = optgroup.nextSibling;
              optgroup = null;
            }
          } else {
            if (nodeName === "OPTION") {
              if (curChild.hasAttribute("selected")) {
                selectedIndex = i;
                break;
              }
              i++;
            }
            curChild = curChild.nextSibling;
            if (!curChild && optgroup) {
              curChild = optgroup.nextSibling;
              optgroup = null;
            }
          }
        }
        fromEl.selectedIndex = selectedIndex;
      }
    }
  };
  var ELEMENT_NODE = 1;
  var DOCUMENT_FRAGMENT_NODE2 = 11;
  var TEXT_NODE = 3;
  var COMMENT_NODE = 8;
  function noop() {
  }
  function defaultGetNodeKey(node) {
    if (node) {
      return node.getAttribute && node.getAttribute("id") || node.id;
    }
  }
  function morphdomFactory(morphAttrs2) {
    return function morphdom2(fromNode, toNode, options) {
      if (!options) {
        options = {};
      }
      if (typeof toNode === "string") {
        if (fromNode.nodeName === "#document" || fromNode.nodeName === "HTML") {
          var toNodeHtml = toNode;
          toNode = doc.createElement("html");
          toNode.innerHTML = toNodeHtml;
        } else if (fromNode.nodeName === "BODY") {
          var toNodeBody = toNode;
          toNode = doc.createElement("html");
          toNode.innerHTML = toNodeBody;
          var bodyElement = toNode.querySelector("body");
          if (bodyElement) {
            toNode = bodyElement;
          }
        } else {
          toNode = toElement(toNode);
        }
      } else if (toNode.nodeType === DOCUMENT_FRAGMENT_NODE2) {
        toNode = toNode.firstElementChild;
      }
      var getNodeKey = options.getNodeKey || defaultGetNodeKey;
      var onBeforeNodeAdded = options.onBeforeNodeAdded || noop;
      var onNodeAdded = options.onNodeAdded || noop;
      var onBeforeElUpdated = options.onBeforeElUpdated || noop;
      var onElUpdated = options.onElUpdated || noop;
      var onBeforeNodeDiscarded = options.onBeforeNodeDiscarded || noop;
      var onNodeDiscarded = options.onNodeDiscarded || noop;
      var onBeforeElChildrenUpdated = options.onBeforeElChildrenUpdated || noop;
      var skipFromChildren = options.skipFromChildren || noop;
      var addChild = options.addChild || function(parent, child) {
        return parent.appendChild(child);
      };
      var childrenOnly = options.childrenOnly === true;
      var keyedRoot = options.keyedRoot === true;
      var fromNodesLookup = /* @__PURE__ */ Object.create(null);
      var keyedRemovalList = [];
      function addKeyedRemoval(key) {
        keyedRemovalList.push(key);
      }
      function walkDiscardedChildNodes(node, skipKeyedNodes) {
        if (node.nodeType === ELEMENT_NODE) {
          var curChild = node.firstChild;
          while (curChild) {
            var key = void 0;
            if (skipKeyedNodes && (key = getNodeKey(curChild))) {
              addKeyedRemoval(key);
            } else {
              onNodeDiscarded(curChild);
              if (curChild.firstChild) {
                walkDiscardedChildNodes(curChild, skipKeyedNodes);
              }
            }
            curChild = curChild.nextSibling;
          }
        }
      }
      function removeNode(node, parentNode, skipKeyedNodes) {
        if (onBeforeNodeDiscarded(node) === false) {
          return;
        }
        if (parentNode) {
          parentNode.removeChild(node);
        }
        onNodeDiscarded(node);
        walkDiscardedChildNodes(node, skipKeyedNodes);
      }
      function indexTree(node) {
        if (node.nodeType === ELEMENT_NODE || node.nodeType === DOCUMENT_FRAGMENT_NODE2) {
          var curChild = node.firstChild;
          while (curChild) {
            var key = getNodeKey(curChild);
            if (key) {
              fromNodesLookup[key] = curChild;
            }
            indexTree(curChild);
            curChild = curChild.nextSibling;
          }
        }
      }
      indexTree(fromNode);
      function handleNodeAdded(el) {
        onNodeAdded(el);
        var curChild = el.firstChild;
        while (curChild) {
          var nextSibling = curChild.nextSibling;
          var key = getNodeKey(curChild);
          if (key) {
            var unmatchedFromEl = fromNodesLookup[key];
            if (unmatchedFromEl && compareNodeNames(curChild, unmatchedFromEl)) {
              curChild.parentNode.replaceChild(unmatchedFromEl, curChild);
              morphEl(unmatchedFromEl, curChild);
            } else {
              handleNodeAdded(curChild);
            }
          } else {
            handleNodeAdded(curChild);
          }
          curChild = nextSibling;
        }
      }
      function cleanupFromEl(fromEl, curFromNodeChild, curFromNodeKey) {
        while (curFromNodeChild) {
          var fromNextSibling = curFromNodeChild.nextSibling;
          if (curFromNodeKey = getNodeKey(curFromNodeChild)) {
            addKeyedRemoval(curFromNodeKey);
          } else {
            removeNode(
              curFromNodeChild,
              fromEl,
              true
              /* skip keyed nodes */
            );
          }
          curFromNodeChild = fromNextSibling;
        }
      }
      function morphEl(fromEl, toEl, childrenOnly2) {
        var toElKey = getNodeKey(toEl);
        if (toElKey) {
          delete fromNodesLookup[toElKey];
        }
        if (!childrenOnly2) {
          var beforeUpdateResult = onBeforeElUpdated(fromEl, toEl);
          if (beforeUpdateResult === false) {
            return;
          } else if (beforeUpdateResult instanceof Element) {
            fromEl = beforeUpdateResult;
            indexTree(fromEl);
          }
          morphAttrs2(fromEl, toEl);
          onElUpdated(fromEl);
          if (onBeforeElChildrenUpdated(fromEl, toEl) === false) {
            return;
          }
        }
        if (fromEl.nodeName !== "TEXTAREA") {
          morphChildren(fromEl, toEl);
        } else {
          specialElHandlers_default.TEXTAREA(fromEl, toEl);
        }
      }
      function morphChildren(fromEl, toEl) {
        var skipFrom = skipFromChildren(fromEl, toEl);
        var curToNodeChild = toEl.firstChild;
        var curFromNodeChild = fromEl.firstChild;
        var curToNodeKey;
        var curFromNodeKey;
        var fromNextSibling;
        var visitedFromNodeChild;
        var toNextSibling;
        var matchingFromEl;
        outer:
          while (curToNodeChild) {
            toNextSibling = curToNodeChild.nextSibling;
            curToNodeKey = getNodeKey(curToNodeChild);
            while (!skipFrom && curFromNodeChild) {
              fromNextSibling = curFromNodeChild.nextSibling;
              visitedFromNodeChild = curFromNodeChild;
              if (curToNodeChild.isSameNode && curToNodeChild.isSameNode(curFromNodeChild)) {
                curToNodeChild = toNextSibling;
                curFromNodeChild = fromNextSibling;
                continue outer;
              }
              curFromNodeKey = getNodeKey(curFromNodeChild);
              var curFromNodeType = curFromNodeChild.nodeType;
              var isCompatible = void 0;
              if (curFromNodeType === curToNodeChild.nodeType) {
                if (curFromNodeType === ELEMENT_NODE) {
                  if (curToNodeKey) {
                    if (curToNodeKey !== curFromNodeKey) {
                      if (matchingFromEl = fromNodesLookup[curToNodeKey]) {
                        if (fromNextSibling === matchingFromEl) {
                          isCompatible = false;
                        } else {
                          fromEl.insertBefore(matchingFromEl, curFromNodeChild);
                          if (curFromNodeKey) {
                            addKeyedRemoval(curFromNodeKey);
                          } else {
                            removeNode(
                              curFromNodeChild,
                              fromEl,
                              true
                              /* skip keyed nodes */
                            );
                          }
                          curFromNodeChild = matchingFromEl;
                          curFromNodeKey = getNodeKey(curFromNodeChild);
                        }
                      } else {
                        isCompatible = false;
                      }
                    }
                  } else if (curFromNodeKey) {
                    isCompatible = false;
                  }
                  isCompatible = isCompatible !== false && compareNodeNames(curFromNodeChild, curToNodeChild);
                  if (isCompatible) {
                    morphEl(curFromNodeChild, curToNodeChild);
                    if (fromNextSibling && fromNextSibling.parentNode !== fromEl) {
                      fromNextSibling = (visitedFromNodeChild.parentNode === fromEl ? visitedFromNodeChild : curFromNodeChild).nextSibling;
                    }
                  }
                } else if (curFromNodeType === TEXT_NODE || curFromNodeType == COMMENT_NODE) {
                  isCompatible = true;
                  if (curFromNodeChild.nodeValue !== curToNodeChild.nodeValue) {
                    curFromNodeChild.nodeValue = curToNodeChild.nodeValue;
                  }
                }
              }
              if (isCompatible) {
                curToNodeChild = toNextSibling;
                curFromNodeChild = fromNextSibling;
                continue outer;
              }
              if (curFromNodeKey) {
                addKeyedRemoval(curFromNodeKey);
              } else {
                removeNode(
                  curFromNodeChild,
                  fromEl,
                  true
                  /* skip keyed nodes */
                );
              }
              curFromNodeChild = fromNextSibling;
            }
            if (curToNodeKey && (matchingFromEl = fromNodesLookup[curToNodeKey]) && compareNodeNames(matchingFromEl, curToNodeChild)) {
              if (!skipFrom) {
                addChild(fromEl, matchingFromEl);
              }
              morphEl(matchingFromEl, curToNodeChild);
            } else {
              var onBeforeNodeAddedResult = onBeforeNodeAdded(curToNodeChild);
              if (onBeforeNodeAddedResult !== false) {
                if (onBeforeNodeAddedResult) {
                  curToNodeChild = onBeforeNodeAddedResult;
                }
                if (curToNodeChild.actualize) {
                  curToNodeChild = curToNodeChild.actualize(fromEl.ownerDocument || doc);
                }
                addChild(fromEl, curToNodeChild);
                handleNodeAdded(curToNodeChild);
              }
            }
            curToNodeChild = toNextSibling;
            curFromNodeChild = fromNextSibling;
          }
        cleanupFromEl(fromEl, curFromNodeChild, curFromNodeKey);
        var specialElHandler = specialElHandlers_default[fromEl.nodeName];
        if (specialElHandler) {
          specialElHandler(fromEl, toEl);
        }
      }
      function cleanupKeyedNodes() {
        for (var i = 0, len = keyedRemovalList.length; i < len; i++) {
          var elToRemove = fromNodesLookup[keyedRemovalList[i]];
          if (elToRemove) {
            removeNode(elToRemove, elToRemove.parentNode, false);
          }
        }
      }
      if (keyedRoot && !childrenOnly) {
        var fromNodeKey = getNodeKey(fromNode);
        var toNodeKey = getNodeKey(toNode);
        if ((fromNodeKey || toNodeKey) && fromNodeKey !== toNodeKey) {
          if (toNode.actualize) {
            toNode = toNode.actualize(fromNode.ownerDocument || doc);
          }
          onNodeDiscarded(fromNode);
          if (fromNode.parentNode) {
            fromNode.parentNode.replaceChild(toNode, fromNode);
          }
          handleNodeAdded(toNode);
          walkDiscardedChildNodes(fromNode, false);
          cleanupKeyedNodes();
          return toNode;
        }
      }
      var morphedNode = fromNode;
      var morphedNodeType = morphedNode.nodeType;
      var toNodeType = toNode.nodeType;
      if (!childrenOnly) {
        if (morphedNodeType === ELEMENT_NODE) {
          if (toNodeType === ELEMENT_NODE) {
            if (!compareNodeNames(fromNode, toNode)) {
              onNodeDiscarded(fromNode);
              morphedNode = moveChildren(fromNode, createElementNS(toNode.nodeName, toNode.namespaceURI));
            }
          } else {
            morphedNode = toNode;
          }
        } else if (morphedNodeType === TEXT_NODE || morphedNodeType === COMMENT_NODE) {
          if (toNodeType === morphedNodeType) {
            if (morphedNode.nodeValue !== toNode.nodeValue) {
              morphedNode.nodeValue = toNode.nodeValue;
            }
            return morphedNode;
          } else {
            morphedNode = toNode;
          }
        }
      }
      if (morphedNode === toNode) {
        onNodeDiscarded(fromNode);
      } else {
        if (toNode.isSameNode && toNode.isSameNode(morphedNode)) {
          return;
        }
        morphEl(morphedNode, toNode, childrenOnly);
        cleanupKeyedNodes();
      }
      if (!childrenOnly && morphedNode !== fromNode && fromNode.parentNode) {
        if (morphedNode.actualize) {
          morphedNode = morphedNode.actualize(fromNode.ownerDocument || doc);
        }
        fromNode.parentNode.replaceChild(morphedNode, fromNode);
      }
      return morphedNode;
    };
  }
  var morphdom = morphdomFactory(morphAttrs);
  var index_default = morphdom;

  // js/phoenix_live_view/clone_patch.ts
  var FORM_FIELDS = ["input", "select", "textarea"];
  var syncAttributes = (el, target) => {
    for (const { namespaceURI, name, localName, value } of target.attributes) {
      if (el.getAttributeNS(namespaceURI, localName) === value)
        continue;
      if (namespaceURI)
        el.setAttributeNS(namespaceURI, name, value);
      else
        el.setAttribute(name, value);
    }
    for (const { namespaceURI, localName } of Array.from(el.attributes)) {
      if (!target.hasAttributeNS(namespaceURI, localName))
        el.removeAttributeNS(namespaceURI, localName);
    }
  };
  var ClonePatch = class {
    constructor(view, clone2, callbacks, hasUpdateCallback) {
      this.view = view;
      this.clone = clone2;
      this.callbacks = callbacks;
      this.hasUpdateCallback = hasUpdateCallback;
      // Changed nodes and everything around them
      this.changes = /* @__PURE__ */ new Set();
      // What an element on the page should look like. Callbacks can change it.
      this.targets = /* @__PURE__ */ new Map();
      // The nodes of the copy that the children of a target were made from
      this.sources = /* @__PURE__ */ new Map();
      this.withChildren = /* @__PURE__ */ new Set();
      this.added = [];
      this.returning = [];
      this.unused = [];
      this.portals = [];
    }
    perform() {
      const { clone: clone2, view } = this;
      this.collectChanges();
      if (clone2.visited.delete(clone2.el)) {
        this.patchChildren(clone2.el, view.el, clone2.el);
      } else {
        this.patchInside(clone2.el);
      }
      this.notifyAdded();
      for (const [template, onPage] of this.portals) {
        this.patchPortal(template, onPage);
        this.notifyAdded();
      }
      this.unused.forEach(([node, parent]) => {
        if (node.parentNode === parent)
          this.discard(node);
      });
    }
    collectChanges() {
      const templates = /* @__PURE__ */ new Map();
      this.clone.all("template").forEach((el) => {
        if (dom_default.isPortalTemplate(el))
          templates.set(el.content, el);
      });
      this.clone.visited.forEach((visited) => {
        let node = visited;
        while (node && !this.changes.has(node)) {
          this.changes.add(node);
          node = node.parentNode || templates.get(node);
        }
      });
    }
    /** Updates a node on the page unless it is locked. The change waits in this case. */
    patch(node, onPage) {
      if (!(node instanceof Element)) {
        if (onPage.nodeValue !== node.nodeValue)
          onPage.nodeValue = node.nodeValue;
        return;
      }
      const el = onPage;
      if (!this.changes.has(node) || dom_default.isLocked(el))
        return;
      const isVisited = this.clone.visited.delete(node);
      if (dom_default.isPortalTemplate(node)) {
        this.portals.push([node, el]);
      } else if (FORM_FIELDS.includes(node.localName)) {
        this.patchField(node, el);
      } else if (!isVisited) {
        this.patchInside(node);
      } else {
        const target = this.targetOf(node, !!this.view.getHook(el));
        if (this.callbacks.onBeforeElUpdated(el, target) !== false) {
          syncAttributes(el, target);
          this.callbacks.onElUpdated(el);
          this.patchChildren(node, el, target);
        } else if (dom_default.isIgnored(el, this.view.binding("update"))) {
          this.patchInside(node);
        }
      }
    }
    patchField(node, el) {
      const target = this.targetOf(node, true);
      if (node.localName !== "select") {
        index_default(el, target, this.callbacks);
        return;
      }
      dom_default.all(node, "*", (child) => this.clone.visited.delete(child));
      index_default(el, target, __spreadProps(__spreadValues({}, this.callbacks), {
        onBeforeElUpdated: (from, to) => {
          if (dom_default.isLocked(from)) {
            this.clone.markVisited(node);
            return false;
          }
          return this.callbacks.onBeforeElUpdated(from, to);
        }
      }));
    }
    // Nothing was added, moved or removed here.
    patchInside(node) {
      node.childNodes.forEach((child) => {
        const onPage = this.changes.has(child) && this.clone.onPage(child);
        if (onPage)
          this.patch(child, onPage);
      });
    }
    patchChildren(node, onPage, target) {
      const children = this.placeChildren(node, target);
      if (dom_default.isPhxUpdate(onPage, this.view.binding("update"), [PHX_STREAM]))
        return this.patchStream(onPage, children);
      const isUsed = new Set(children);
      const nextUsed = (node2) => {
        while (node2 && !isUsed.has(node2))
          node2 = node2.nextSibling;
        return node2;
      };
      let next = nextUsed(onPage.firstChild);
      for (const child of children) {
        if (child === next || child === nextUsed(next && next.nextSibling)) {
          next = nextUsed(child.nextSibling);
        } else {
          if (child.contains(onPage))
            onPage.remove();
          onPage.insertBefore(child, next);
        }
      }
      onPage.childNodes.forEach((child) => {
        if (!isUsed.has(child))
          this.unused.push([child, onPage]);
      });
    }
    // Like a regular patch, only place the items that the server inserted or moved, and only
    // remove what it deleted. Client code can reorder the other items and add elements.
    patchStream(onPage, children) {
      var _a;
      const isUsed = new Set(children);
      const others = `:scope > :not([${PHX_STREAM_REF}])`;
      let next = null;
      for (const child of children.reverse()) {
        const source = this.clone.inCopy(child);
        const isMoved = this.clone.moved.delete(source);
        if (child.parentNode !== onPage || isMoved) {
          if (child.contains(onPage))
            onPage.remove();
          const isItem = (_a = child.hasAttribute) == null ? void 0 : _a.call(child, PHX_STREAM_REF);
          dom_default.moveOrInsertBefore(
            onPage,
            child,
            next || (isItem ? onPage.querySelector(others) : null)
          );
        }
        next = child;
      }
      onPage.childNodes.forEach((child) => {
        if (!isUsed.has(child) && this.clone.inCopy(child))
          this.unused.push([child, onPage]);
      });
    }
    // A callback can add or remove children of a target that has them.
    placeChildren(node, target) {
      if (!this.withChildren.has(target))
        return Array.from(node.childNodes, (child) => this.place(child));
      return Array.from(target.childNodes, (child) => {
        const source = this.sources.get(child);
        if (source)
          return this.place(source);
        this.added.push(child);
        return child;
      });
    }
    /** Returns the up-to-date node for the page. */
    place(node) {
      const existing = this.clone.onPage(node) || this.clone.adopt(node);
      if (existing) {
        if (this.clone.visited.has(node))
          this.changes.add(node);
        if (existing.isConnected)
          this.patch(node, existing);
        else
          this.returning.push([node, existing]);
        return existing;
      }
      return node instanceof Element ? this.create(node) : this.add(node, node.cloneNode());
    }
    create(node) {
      const el = this.targetOf(node, false);
      this.clone.visited.delete(node);
      this.add(node, el);
      dom_default.maintainPrivateHooks(
        el,
        el,
        this.view.binding("viewport-top"),
        this.view.binding("viewport-bottom")
      );
      if (dom_default.isPortalTemplate(node)) {
        this.portals.push([node, el]);
      } else if (node instanceof HTMLTemplateElement) {
        el.content.replaceChildren(
          node.content.cloneNode(true)
        );
      }
      el.replaceChildren(...this.placeChildren(node, el));
      return el;
    }
    add(node, onPage) {
      this.clone.link(node, onPage);
      this.added.push(onPage);
      return onPage;
    }
    notifyAdded() {
      for (const [node, el] of this.returning)
        this.patch(node, el);
      this.returning = [];
      const added = this.added;
      this.added = [];
      added.forEach((node) => this.callbacks.onNodeAdded(node));
    }
    discard(node) {
      if (this.callbacks.onBeforeNodeDiscarded(node) === false)
        return;
      node.remove();
      this.notifyDiscarded(node);
    }
    notifyDiscarded(node) {
      this.callbacks.onNodeDiscarded(node);
      node.childNodes.forEach((child) => this.notifyDiscarded(child));
    }
    patchPortal(template, onPage) {
      onPage.content.replaceChildren(
        template.content.cloneNode(true)
      );
      const content = template.content.firstElementChild;
      const selector = template.getAttribute(PHX_PORTAL);
      const container = document.querySelector(selector);
      if (!container) {
        throw new Error("portal target with selector " + selector + " not found");
      }
      if (!(content == null ? void 0 : content.id)) {
        throw new Error(
          "phx-portal template must have a single root element with ID!"
        );
      }
      const target = this.targetOf(
        content,
        FORM_FIELDS.includes(content.localName)
      );
      target.setAttribute(PHX_TELEPORTED_REF, this.view.id);
      target.setAttribute(PHX_TELEPORTED_SRC, template.id);
      const previous = document.getElementById(content.id);
      const el = this.place(content);
      if (previous && previous !== el && previous.getAttribute(PHX_TELEPORTED_SRC) === template.id) {
        previous.replaceWith(el);
        this.notifyDiscarded(previous);
      }
      if (!container.contains(el))
        container.appendChild(el);
      this.view.pushPortalElementId(el.id);
    }
    // A hook or callback can look at the children, too.
    targetOf(node, withChildren) {
      const existing = this.targets.get(node);
      if (existing)
        return existing;
      const isDeep = withChildren || this.hasUpdateCallback;
      const target = node.cloneNode(isDeep);
      const add = (node2, target2) => {
        this.targets.set(node2, target2);
        if (!isDeep)
          return;
        this.withChildren.add(target2);
        const children = target2.childNodes;
        node2.childNodes.forEach((child, i) => {
          this.sources.set(children[i], child);
          add(child, children[i]);
        });
      };
      add(node, target);
      return target;
    }
  };

  // js/phoenix_live_view/dom_patch.ts
  var DOMPatch = class {
    constructor(view, container, html, streams, targetCID, opts = {}) {
      var _a, _b;
      this.view = view;
      this.liveSocket = view.liveSocket;
      this.container = container;
      this.rootID = view.root.id;
      this.html = html;
      this.streams = streams;
      this.streamInserts = {};
      this.targetCID = targetCID;
      this.pendingRemoves = [];
      this.phxRemove = this.liveSocket.binding("remove");
      this.clone = (_a = opts.clone) != null ? _a : null;
      this.places = (_b = opts.places) != null ? _b : null;
      this.isFromClone = opts.isFromClone || false;
      if (targetCID) {
        this.targetContainer = this.clone ? this.clone.findComponent(targetCID) : dom_default.getComponent(this.view.id, targetCID);
      } else {
        this.targetContainer = container;
      }
      this.beforeUpdatedCallbacks = [];
      this.afterAddedCallbacks = [];
      this.afterUpdatedCallbacks = [];
      this.afterPhxChildAddedCallbacks = [];
      this.afterDiscardedCallbacks = [];
      this.afterTransitionsDiscardedCallbacks = [];
      this.withChildren = opts.withChildren || false;
    }
    beforeUpdated(callback) {
      this.beforeUpdatedCallbacks.push(callback);
    }
    afterAdded(callback) {
      this.afterAddedCallbacks.push(callback);
    }
    afterUpdated(callback) {
      this.afterUpdatedCallbacks.push(callback);
    }
    afterPhxChildAdded(callback) {
      this.afterPhxChildAddedCallbacks.push(callback);
    }
    afterDiscarded(callback) {
      this.afterDiscardedCallbacks.push(callback);
    }
    afterTransitionsDiscarded(callback) {
      this.afterTransitionsDiscardedCallbacks.push(callback);
    }
    markPrunableContentForRemoval() {
      const phxUpdate = this.liveSocket.binding(PHX_UPDATE);
      dom_default.all(
        this.container,
        `[${phxUpdate}=append] > *, [${phxUpdate}=prepend] > *`,
        (el) => {
          el.setAttribute(PHX_PRUNE, "");
        }
      );
    }
    perform(isJoinPatch) {
      const { view, liveSocket, html, container, clone: clone2, isFromClone, targetCID } = this;
      const reportError = (code, message, metadata, context) => view.logError(code, message, metadata, context);
      const { targetContainer } = this;
      const detached = clone2 && !targetContainer.isConnected && clone2.pendingRemoval.get(view.componentID(targetContainer)) === targetContainer;
      const findScopedById = (id) => {
        if (detached) {
          if (targetContainer.id === id)
            return targetContainer;
          return targetContainer.querySelector(`#${CSS.escape(id)}`);
        }
        if (clone2)
          return clone2.byId(id);
        const byId = document.getElementById(id);
        return byId && view.ownsElement(byId) ? byId : null;
      };
      const focused = clone2 ? null : liveSocket.getActiveElement();
      const { selectionStart, selectionEnd } = focused && dom_default.hasSelectionRange(focused) ? focused : {};
      const phxUpdate = liveSocket.binding(PHX_UPDATE);
      const phxViewportTop = liveSocket.binding(PHX_VIEWPORT_TOP);
      const phxViewportBottom = liveSocket.binding(PHX_VIEWPORT_BOTTOM);
      const phxTriggerExternal = liveSocket.binding(PHX_TRIGGER_ACTION);
      const phxPatchFocused = liveSocket.binding(PHX_PATCH_FOCUSED);
      const added = [];
      const updates = [];
      const appendPrependUpdates = [];
      const reused = /* @__PURE__ */ new Map();
      const afterMorph = [];
      const restoredNodes = /* @__PURE__ */ new WeakSet();
      const streamRestorables = /* @__PURE__ */ new Map();
      const deferredStreamDiscards = [];
      let portalCallbacks = [];
      let externalFormTriggered = null;
      const indexStreamRestorable = (root) => {
        const indexEl = (el) => {
          if (el.id)
            streamRestorables.set(el.id, el);
          const magic = el.getAttribute(PHX_MAGIC_ID);
          if (magic)
            streamRestorables.set(magic, el);
        };
        indexEl(root);
        if (root.firstElementChild) {
          dom_default.all(root, `[id], [${PHX_MAGIC_ID}]`, indexEl);
        }
      };
      const takeStreamRestorable = (el, containerEl) => {
        var _a, _b;
        const fromPlaces = (_b = (_a = this.places) == null ? void 0 : _a.take(el, containerEl)) != null ? _b : null;
        if (fromPlaces)
          return fromPlaces;
        const magic = el.getAttribute(PHX_MAGIC_ID);
        if (streamRestorables.size > 0) {
          const staged = el.id && streamRestorables.get(el.id) || magic && streamRestorables.get(magic) || null;
          if (staged && !staged.parentElement) {
            if (staged.id)
              streamRestorables.delete(staged.id);
            const stagedMagic = staged.getAttribute(PHX_MAGIC_ID);
            if (stagedMagic)
              streamRestorables.delete(stagedMagic);
            return staged;
          }
        }
        if (el.id) {
          const existing = findScopedById(el.id);
          if (existing && !containerEl.contains(existing))
            return existing;
        }
        const cid = el.getAttribute(PHX_COMPONENT);
        if (cid && el.getAttribute(PHX_VIEW_REF) === view.id) {
          const existing = detached ? dom_default.findComponent(view.id, parseInt(cid, 10), targetContainer) : clone2 ? clone2.findComponent(parseInt(cid, 10)) : dom_default.findComponent(view.id, parseInt(cid, 10));
          if (existing && !containerEl.contains(existing))
            return existing;
        }
        return null;
      };
      const notifyAddedEl = (el) => {
        var _a;
        if (restoredNodes.has(el))
          return;
        if (!(el instanceof Element)) {
          if (!clone2)
            added.push(el);
          return;
        }
        this.keepStreamRef(el, el);
        if (dom_default.isPortalTemplate(el) && !isFromClone) {
          portalCallbacks.push(
            () => clone2 ? this.patchPortal(el, el, morph) : this.teleport(el, morph)
          );
        }
        if (clone2)
          return;
        if (el instanceof HTMLImageElement && el.srcset) {
          el.srcset = el.srcset;
        } else if (el instanceof HTMLVideoElement && el.autoplay) {
          el.play();
        }
        if (dom_default.isNowTriggerFormExternal(el, phxTriggerExternal)) {
          externalFormTriggered = el;
        }
        if (dom_default.isPhxChild(el) && view.ownsElement(el) || dom_default.isPhxSticky(el) && view.ownsElement(el.parentNode)) {
          this.trackAfterPhxChildAdded(el);
        }
        if (el.nodeName === "SCRIPT" && el.hasAttribute(PHX_RUNTIME_HOOK)) {
          const script = this.handleRuntimeHook(el, html);
          (_a = view.clone) == null ? void 0 : _a.replaceLink(el, script);
          el = script;
        }
        added.push(el);
      };
      const notifyAddedTree = (root) => {
        if (restoredNodes.has(root))
          return;
        notifyAddedEl(root);
        let child = root.firstChild;
        while (child) {
          const next = child.nextSibling;
          notifyAddedTree(child);
          child = next;
        }
      };
      const restoreStreamDescendants = (el, containerEl, doMorph) => {
        const hasStaged = streamRestorables.size > 0;
        let child = el.firstElementChild;
        while (child) {
          const current = child;
          const next = current.nextElementSibling;
          if (hasStaged || current.id || current.hasAttribute(PHX_COMPONENT)) {
            const restored = takeStreamRestorable(current, containerEl);
            if (restored && restored.nodeName === current.nodeName) {
              current.replaceWith(restored);
              restoredNodes.add(restored);
              afterMorph.push(() => doMorph(restored, current, true));
              child = next;
              continue;
            }
          }
          if (current.firstElementChild) {
            restoreStreamDescendants(current, containerEl, doMorph);
          }
          child = next;
        }
      };
      const callbacksFor = (targetContainer2, withChildren) => {
        const findExisting = (el) => {
          var _a, _b;
          return (_b = (_a = this.places) == null ? void 0 : _a.take(el, targetContainer2)) != null ? _b : null;
        };
        const reusedSubtrees = /* @__PURE__ */ new WeakSet();
        const morphCallbacks = {
          // normally, we are running with childrenOnly, as the patch HTML for a LV
          // does not include the LV attrs (data-phx-session, etc.)
          // when we are patching a live component, we do want to patch the root element as well
          childrenOnly: targetContainer2.getAttribute(PHX_COMPONENT) === null && !withChildren,
          keyedRoot: targetContainer2.getAttribute(PHX_COMPONENT) != null,
          getNodeKey: (node) => {
            var _a;
            if (!(node instanceof Element))
              return null;
            if (dom_default.isPhxDestroyed(node)) {
              return null;
            }
            if (isJoinPatch) {
              return node.id;
            }
            if (dom_default.private((_a = clone2 == null ? void 0 : clone2.onPage(node)) != null ? _a : node, "clientsideIdAttribute")) {
              return node.getAttribute(PHX_MAGIC_ID);
            }
            return node.id || node.getAttribute(PHX_MAGIC_ID);
          },
          // skip indexing from children when container is stream
          skipFromChildren: (from) => {
            return from.getAttribute(phxUpdate) === PHX_STREAM;
          },
          onBeforeElChildrenUpdated: (fromEl, toEl) => {
            if (!isFromClone && fromEl.getAttribute(phxUpdate) === PHX_STREAM && toEl.children.length === 0) {
              return false;
            }
            return true;
          },
          onBeforeNodeAdded: (el) => {
            if (!(el instanceof Element)) {
              return el;
            }
            if (el.hasAttribute(PHX_STREAM_ID)) {
              return false;
            }
            dom_default.maintainPrivateHooks(el, el, phxViewportTop, phxViewportBottom);
            const existing = findExisting(el);
            if (existing) {
              reused.set(existing, [[existing, el]]);
              return existing;
            }
            const inside = [];
            dom_default.all(el, `[id], [${PHX_MAGIC_ID}]`, (child) => {
              const existing2 = el.contains(child) && findExisting(child);
              if (!existing2)
                return;
              child.replaceWith(existing2);
              inside.push([existing2, child]);
            });
            if (inside.length > 0)
              reused.set(el, inside);
            return el;
          },
          onNodeAdded: (el) => {
            if (el.parentNode && reusedSubtrees.has(el.parentNode)) {
              reusedSubtrees.add(el);
              return;
            }
            if (!(el instanceof Element)) {
              if (!clone2)
                added.push(el);
              return;
            }
            const waiting = reused.get(el);
            if (waiting) {
              reused.delete(el);
              waiting.forEach(([existing, to]) => {
                morph(existing, to, true);
                reusedSubtrees.add(existing);
              });
            }
            notifyAddedEl(el);
          },
          onNodeDiscarded: (el) => this.onNodeDiscarded(el),
          onBeforeNodeDiscarded: (el) => {
            var _a, _b;
            if (!(el instanceof Element)) {
              return true;
            }
            if (el.getAttribute(PHX_PRUNE) !== null) {
              return true;
            }
            if (!isFromClone && el.parentElement !== null && el.id && dom_default.isPhxUpdate(el.parentElement, phxUpdate, [
              PHX_STREAM,
              "append",
              "prepend"
            ])) {
              return false;
            }
            if (el.getAttribute(PHX_TELEPORTED_REF)) {
              return false;
            }
            if (isFromClone && this.view.clone.park(el)) {
              el.remove();
              return false;
            }
            if (this.maybePendingRemove(el)) {
              return false;
            }
            if (this.skipCIDSibling(el)) {
              return false;
            }
            if ((_a = this.places) == null ? void 0 : _a.detach(el)) {
              return false;
            }
            if (dom_default.isPortalTemplate(el) && !clone2) {
              const teleportedEl = document.getElementById(
                ((_b = el.content.firstElementChild) == null ? void 0 : _b.id) || ""
              );
              if (teleportedEl) {
                teleportedEl.remove();
                morphCallbacks.onNodeDiscarded(teleportedEl);
                this.view.dropPortalElementId(teleportedEl.id);
              }
            }
            return true;
          },
          onElUpdated: (el) => {
            if (dom_default.isNowTriggerFormExternal(el, phxTriggerExternal)) {
              externalFormTriggered = el;
            }
            updates.push(el);
          },
          onBeforeElUpdated: (fromEl, toEl) => {
            if (fromEl === toEl)
              return false;
            this.keepStreamRef(fromEl, toEl);
            dom_default.syncPendingAttrs(fromEl, toEl);
            dom_default.maintainPrivateHooks(
              fromEl,
              toEl,
              phxViewportTop,
              phxViewportBottom
            );
            dom_default.cleanChildNodes(toEl, phxUpdate, reportError);
            const isFocusedFormEl = focused && fromEl.isSameNode(focused) && dom_default.isEditableInput(fromEl);
            const focusedSelectChanged = isFocusedFormEl && this.isChangedSelect(fromEl, toEl);
            if (this.skipCIDSibling(toEl)) {
              return false;
            }
            clone2 == null ? void 0 : clone2.markVisited(fromEl);
            if (dom_default.isPhxSticky(fromEl)) {
              [PHX_SESSION, PHX_STATIC, PHX_ROOT_ID].map((attr) => [
                attr,
                fromEl.getAttribute(attr),
                toEl.getAttribute(attr)
              ]).forEach(([attr, fromVal, toVal]) => {
                if (toVal && fromVal !== toVal) {
                  fromEl.setAttribute(attr, toVal);
                }
              });
              return false;
            }
            if (dom_default.isIgnored(fromEl, phxUpdate) || fromEl.form && fromEl.form.isSameNode(externalFormTriggered)) {
              this.trackBeforeUpdated(fromEl, toEl);
              dom_default.mergeAttrs(fromEl, toEl, {
                isIgnored: dom_default.isIgnored(fromEl, phxUpdate)
              });
              updates.push(fromEl);
              dom_default.applyStickyOperations(fromEl);
              return false;
            }
            if (fromEl.type === "number" && fromEl.validity && fromEl.validity.badInput) {
              return false;
            }
            if (dom_default.isPhxChild(toEl)) {
              const prevSession = fromEl.getAttribute(PHX_SESSION);
              dom_default.mergeAttrs(fromEl, toEl, { exclude: [PHX_STATIC] });
              if (prevSession !== "") {
                fromEl.setAttribute(PHX_SESSION, prevSession);
              }
              fromEl.setAttribute(PHX_ROOT_ID, this.rootID);
              dom_default.applyStickyOperations(fromEl);
              return false;
            }
            dom_default.copyPrivates(toEl, fromEl);
            if (dom_default.isPortalTemplate(toEl)) {
              if (clone2) {
                dom_default.mergeAttrs(fromEl, toEl);
                portalCallbacks.push(() => this.patchPortal(fromEl, toEl, morph));
                return false;
              }
              portalCallbacks.push(() => this.teleport(toEl, morph));
              fromEl.content.replaceChildren(toEl.content.cloneNode(true));
              return false;
            }
            if (isFocusedFormEl && fromEl.type !== "hidden" && !focusedSelectChanged && !toEl.hasAttribute(phxPatchFocused)) {
              this.trackBeforeUpdated(fromEl, toEl);
              dom_default.mergeFocusedInput(fromEl, toEl);
              dom_default.syncAttrsToProps(fromEl);
              updates.push(fromEl);
              dom_default.applyStickyOperations(fromEl);
              return false;
            } else {
              if (focusedSelectChanged) {
                fromEl.blur();
              }
              if (!isFromClone && dom_default.isPhxUpdate(toEl, phxUpdate, ["append", "prepend"])) {
                appendPrependUpdates.push(
                  new DOMPostMorphRestorer(
                    fromEl,
                    toEl,
                    toEl.getAttribute(phxUpdate)
                  )
                );
              }
              dom_default.syncAttrsToProps(toEl);
              dom_default.applyStickyOperations(toEl);
              this.trackBeforeUpdated(fromEl, toEl);
              return fromEl;
            }
          }
        };
        return morphCallbacks;
      };
      const morph = (targetContainer2, source, withChildren = this.withChildren) => index_default(
        targetContainer2,
        source,
        callbacksFor(targetContainer2, withChildren)
      );
      const applyStream = (liveContainer, ops) => {
        var _a, _b;
        const liveMap = /* @__PURE__ */ new Map();
        const initialIds = [];
        const initialRefById = /* @__PURE__ */ new Map();
        let nonStreamAnchor = null;
        for (let child = liveContainer.firstElementChild; child; child = child.nextElementSibling) {
          const ref = child.getAttribute(PHX_STREAM_REF);
          if (ref !== null) {
            initialIds.push(child.id);
            liveMap.set(child.id, child);
            initialRefById.set(child.id, ref);
          } else if (!nonStreamAnchor) {
            nonStreamAnchor = child;
          }
        }
        const { ids, touched, refById, items } = simulateStream(
          initialIds,
          ops,
          void 0,
          initialRefById
        );
        const finalSet = new Set(ids);
        const hasReset = ops.some((op) => op.reset);
        let containerChanged = false;
        for (const [id, child] of liveMap) {
          if (!finalSet.has(id)) {
            containerChanged = true;
            if (!this.maybePendingRemove(child)) {
              const detachedSelf = (_b = (_a = this.places) == null ? void 0 : _a.detach(child)) != null ? _b : false;
              if (!detachedSelf) {
                child.remove();
                indexStreamRestorable(child);
                deferredStreamDiscards.push(child);
              }
            }
          }
        }
        for (const [id, itemEl] of items) {
          if (!finalSet.has(id)) {
            if (this.places) {
              const compSelector = `[${PHX_VIEW_REF}="${view.id}"][${PHX_COMPONENT}]`;
              const liveChild = liveMap.get(id);
              const liveCids = /* @__PURE__ */ new Set();
              if (liveChild) {
                if (liveChild.matches(compSelector)) {
                  liveCids.add(liveChild.getAttribute(PHX_COMPONENT));
                }
                dom_default.all(liveChild, compSelector, (el) => {
                  liveCids.add(el.getAttribute(PHX_COMPONENT));
                });
              }
              const itemComps = [
                ...itemEl.matches(compSelector) ? [itemEl] : [],
                ...dom_default.all(itemEl, compSelector)
              ];
              for (const comp of itemComps) {
                if (!liveCids.has(comp.getAttribute(PHX_COMPONENT))) {
                  this.places.detach(comp);
                }
              }
            } else {
              this.trackAfterDiscarded(itemEl);
            }
          }
        }
        let anchor = nonStreamAnchor;
        let frag = null;
        let fragAdded = [];
        const flushFrag = () => {
          if (!frag)
            return;
          const firstInserted = frag.firstElementChild;
          liveContainer.insertBefore(frag, anchor);
          for (let j = fragAdded.length - 1; j >= 0; j--) {
            notifyAddedTree(fragAdded[j]);
          }
          if (firstInserted)
            anchor = firstInserted;
          frag = null;
          fragAdded = [];
        };
        for (let i = ids.length - 1; i >= 0; i--) {
          const id = ids[i];
          const existing = liveMap.get(id);
          const itemEl = items.get(id);
          let node = existing;
          let isNewDetached = false;
          if (existing) {
            if (touched.has(id) && itemEl) {
              const ref = refById.get(id);
              if (ref)
                this.setStreamRef(existing, ref);
              morph(existing, itemEl, true);
            }
          } else if (itemEl) {
            containerChanged = true;
            const ref = refById.get(id);
            if (ref)
              this.setStreamRef(itemEl, ref);
            const restorable = takeStreamRestorable(itemEl, liveContainer);
            if (restorable && restorable.nodeName === itemEl.nodeName) {
              if (ref)
                this.setStreamRef(restorable, ref);
              clone2 == null ? void 0 : clone2.moved.add(restorable);
              afterMorph.push(() => morph(restorable, itemEl, true));
              node = restorable;
            } else {
              dom_default.maintainPrivateHooks(
                itemEl,
                itemEl,
                phxViewportTop,
                phxViewportBottom
              );
              restoreStreamDescendants(itemEl, liveContainer, morph);
              clone2 == null ? void 0 : clone2.moved.add(itemEl);
              node = itemEl;
              isNewDetached = true;
            }
          }
          if (node) {
            if (isNewDetached) {
              if (!frag)
                frag = liveContainer.ownerDocument.createDocumentFragment();
              frag.insertBefore(node, frag.firstChild);
              fragAdded.push(node);
            } else {
              flushFrag();
              if (node.parentElement !== liveContainer || node.nextElementSibling !== anchor) {
                if (hasReset || !existing || touched.has(id)) {
                  clone2 == null ? void 0 : clone2.moved.add(node);
                  containerChanged = true;
                }
                dom_default.moveOrInsertBefore(liveContainer, node, anchor);
              }
              anchor = node;
            }
          }
        }
        flushFrag();
        if (containerChanged) {
          clone2 == null ? void 0 : clone2.markVisited(liveContainer);
        }
      };
      this.trackBeforeUpdated(container, container);
      liveSocket.time("morphdom", () => {
        if (isFromClone) {
          new ClonePatch(
            view,
            view.clone,
            callbacksFor(targetContainer, true),
            liveSocket.hasUpdateCallback()
          ).perform();
          return;
        }
        const source = typeof html === "string" ? this.parse(html) : html;
        if (this.places && source instanceof Element) {
          this.places.prepare(source);
        }
        const { byContainer: incomingStreams } = source instanceof Element ? extractStreams(source, this.streams) : { byContainer: /* @__PURE__ */ new Map() };
        incomingStreams.forEach((ops) => {
          ops.forEach((op) => {
            op.inserts.forEach((ins) => {
              this.streamInserts[ins.id] = ins;
            });
          });
        });
        if (isJoinPatch) {
          const nonStreamIds = /* @__PURE__ */ new Set();
          if (source instanceof Element) {
            dom_default.all(source, `[${phxUpdate}="${PHX_STREAM}"]`, (s) => {
              for (let c = s.firstElementChild; c; c = c.nextElementSibling) {
                if (c.id)
                  nonStreamIds.add(c.id);
              }
            });
          }
          dom_default.all(this.container, `[${phxUpdate}=${PHX_STREAM}]`).filter((el) => this.view.ownsElement(el)).forEach((el) => {
            Array.from(el.children).forEach((child) => {
              if (child.id && nonStreamIds.has(child.id))
                return;
              if (child.id && this.streamInserts[child.id]) {
                child.remove();
                indexStreamRestorable(child);
                deferredStreamDiscards.push(child);
              } else if (!this.maybePendingRemove(child)) {
                child.remove();
                this.onNodeDiscarded(child);
              }
            });
          });
        }
        if (targetCID === null)
          clone2 == null ? void 0 : clone2.markVisited(targetContainer);
        const parent = targetContainer.parentNode;
        morph(targetContainer, source);
        if (parent && targetContainer.parentNode !== parent)
          clone2 == null ? void 0 : clone2.markVisited(parent);
        let pass = 0;
        let progressed = true;
        while (progressed && pass < 8) {
          progressed = false;
          pass++;
          while (portalCallbacks.length > 0) {
            const copy = portalCallbacks.slice();
            portalCallbacks = [];
            copy.forEach((callback) => callback());
            progressed = true;
          }
          for (const [containerId, ops] of Array.from(incomingStreams)) {
            const liveContainer = findScopedById(containerId);
            if (!liveContainer)
              continue;
            incomingStreams.delete(containerId);
            applyStream(liveContainer, ops);
            progressed = true;
          }
          if (afterMorph.length > 0) {
            const pendingAfter = afterMorph.splice(0);
            pendingAfter.forEach((fn) => fn());
            progressed = true;
          }
        }
        for (const el of deferredStreamDiscards) {
          if (!el.parentElement) {
            this.onNodeDiscarded(el);
          }
        }
      });
      if (liveSocket.isDebugEnabled() && !clone2) {
        detectDuplicateIds(reportError);
        detectInvalidStreamInserts(this.streamInserts, reportError);
        Array.from(document.querySelectorAll("input[name=id]")).forEach(
          (node) => {
            if (node instanceof HTMLInputElement && node.form) {
              reportError(
                "dom.form-input-name-id",
                'Detected an input with name="id" inside a form! This will cause problems when patching the DOM.\n',
                { el: node },
                { attribution: "app" }
              );
            }
          }
        );
      }
      if (appendPrependUpdates.length > 0) {
        liveSocket.time("post-morph append/prepend restoration", () => {
          appendPrependUpdates.forEach(
            (update) => update.perform(clone2 ? (id) => clone2.byId(id) : void 0)
          );
        });
      }
      if (clone2)
        return true;
      liveSocket.silenceEvents(
        () => dom_default.restoreFocus(focused, selectionStart, selectionEnd)
      );
      dom_default.dispatchEvent(document, "phx:update");
      added.forEach((el) => this.trackAfterAdded(el));
      updates.forEach((el) => this.trackAfterUpdated(el));
      this.transitionPendingRemoves();
      if (externalFormTriggered) {
        liveSocket.unload();
        const submitter = dom_default.private(externalFormTriggered, "submitter");
        if (submitter && submitter.name && targetContainer.contains(submitter)) {
          const input = document.createElement("input");
          input.type = "hidden";
          const formId = submitter.getAttribute("form");
          if (formId) {
            input.setAttribute("form", formId);
          }
          input.name = submitter.name;
          input.value = submitter.value;
          submitter.parentElement.insertBefore(input, submitter);
        }
        Object.getPrototypeOf(externalFormTriggered).submit.call(
          externalFormTriggered
        );
      }
      return true;
    }
    parse(html) {
      const template = document.createElement("template");
      template.innerHTML = html;
      return template.content.firstElementChild;
    }
    trackBeforeUpdated(fromEl, toEl) {
      this.beforeUpdatedCallbacks.forEach((cb) => cb(fromEl, toEl));
    }
    trackAfterAdded(el) {
      this.afterAddedCallbacks.forEach((cb) => cb(el));
    }
    trackAfterUpdated(el) {
      this.afterUpdatedCallbacks.forEach((cb) => cb(el));
    }
    trackAfterPhxChildAdded(el) {
      this.afterPhxChildAddedCallbacks.forEach((cb) => cb(el));
    }
    trackAfterDiscarded(el) {
      this.afterDiscardedCallbacks.forEach((cb) => cb(el));
    }
    trackAfterTransitionsDiscarded(els) {
      this.afterTransitionsDiscardedCallbacks.forEach((cb) => cb(els));
    }
    onNodeDiscarded(el) {
      if (!this.clone && (dom_default.isPhxChild(el) || dom_default.isPhxSticky(el))) {
        this.liveSocket.destroyViewByEl(el);
      }
      this.trackAfterDiscarded(el);
    }
    maybePendingRemove(node) {
      if (!this.clone && node.getAttribute && node.getAttribute(this.phxRemove) !== null) {
        if (dom_default.private(node, "removing") !== this.view.id) {
          dom_default.putPrivate(node, "removing", this.view.id);
          this.pendingRemoves.push(node);
        }
        return true;
      } else {
        return false;
      }
    }
    setStreamRef(el, ref) {
      dom_default.putSticky(
        el,
        PHX_STREAM_REF,
        (el2) => el2.setAttribute(PHX_STREAM_REF, ref)
      );
    }
    transitionPendingRemoves() {
      const { pendingRemoves, liveSocket } = this;
      if (pendingRemoves.length > 0) {
        liveSocket.transitionRemoves(pendingRemoves, this.view, () => {
          pendingRemoves.forEach((el) => {
            const child = dom_default.firstPhxChild(el);
            if (child) {
              liveSocket.destroyViewByEl(child);
            }
            el.remove();
          });
          this.trackAfterTransitionsDiscarded(pendingRemoves);
        });
      }
    }
    isChangedSelect(fromEl, toEl) {
      if (!(fromEl instanceof HTMLSelectElement) || fromEl.multiple) {
        return false;
      }
      if (fromEl.options.length !== toEl.options.length) {
        return true;
      }
      toEl.value = fromEl.value;
      return !fromEl.isEqualNode(toEl);
    }
    skipCIDSibling(el) {
      return el.nodeType === Node.ELEMENT_NODE && el.hasAttribute(PHX_SKIP);
    }
    // A patch from the copy has no stream operations, only the items with their ref.
    keepStreamRef(el, toEl) {
      const ref = this.isFromClone && toEl.getAttribute(PHX_STREAM_REF);
      if (ref)
        this.setStreamRef(el, ref);
    }
    // In the copy, the content of a portal stays in its template.
    patchPortal(template, toTemplate, morph) {
      const source = toTemplate.content.firstElementChild;
      if (!source || this.skipCIDSibling(source))
        return;
      let target = template === toTemplate ? null : template.content.firstElementChild;
      if (!target || target.localName !== source.localName || target.id !== source.id) {
        const previous = target;
        target = template.ownerDocument.createElementNS(
          source.namespaceURI,
          source.localName
        );
        if ((previous == null ? void 0 : previous.id) === source.id)
          target.append(...previous.childNodes);
        template.content.replaceChildren(target);
      }
      morph(target, source, true);
    }
    teleport(el, morph) {
      const targetSelector = el.getAttribute(PHX_PORTAL);
      const portalContainer = document.querySelector(targetSelector);
      if (!portalContainer) {
        throw new Error(
          "portal target with selector " + targetSelector + " not found"
        );
      }
      const toTeleport = el.content.firstElementChild;
      if (this.skipCIDSibling(toTeleport)) {
        return;
      }
      if (!(toTeleport == null ? void 0 : toTeleport.id)) {
        throw new Error(
          "phx-portal template must have a single root element with ID!"
        );
      }
      const existing = document.getElementById(toTeleport.id);
      let portalTarget;
      if (existing) {
        if (!portalContainer.contains(existing)) {
          portalContainer.appendChild(existing);
        }
        portalTarget = existing;
      } else {
        portalTarget = document.createElementNS(
          toTeleport.namespaceURI,
          toTeleport.localName
        );
        portalContainer.appendChild(portalTarget);
      }
      toTeleport.setAttribute(PHX_TELEPORTED_REF, this.view.id);
      toTeleport.setAttribute(PHX_TELEPORTED_SRC, el.id);
      morph(portalTarget, toTeleport.cloneNode(true), true);
      toTeleport.removeAttribute(PHX_TELEPORTED_REF);
      toTeleport.removeAttribute(PHX_TELEPORTED_SRC);
      this.view.pushPortalElementId(toTeleport.id);
    }
    handleRuntimeHook(el, source) {
      var _a, _b;
      const name = el.getAttribute(PHX_RUNTIME_HOOK);
      let nonce = el.hasAttribute("nonce") ? el.getAttribute("nonce") : null;
      if (el.hasAttribute("nonce") && typeof source === "string") {
        const template = document.createElement("template");
        template.innerHTML = source;
        nonce = (_b = (_a = template.content.querySelector(`script[${PHX_RUNTIME_HOOK}="${CSS.escape(name)}"]`)) == null ? void 0 : _a.getAttribute("nonce")) != null ? _b : null;
      }
      const script = document.createElement("script");
      script.textContent = el.textContent;
      dom_default.mergeAttrs(script, el, { isIgnored: false });
      if (nonce) {
        script.nonce = nonce;
      }
      el.replaceWith(script);
      return script;
    }
  };

  // js/phoenix_live_view/view_clone.ts
  var ViewClone = class _ViewClone {
    constructor(view) {
      this.view = view;
      /** Whether the page must be patched after a diff or a released lock. */
      this.needsPatch = false;
      /** Elements that moved into a locked element. They are not on the page for now. */
      this.parked = /* @__PURE__ */ new Map();
      // Elements that a patch visited and that the page did not receive yet. The server sent
      // nothing for the other ones, so the page keeps its own version of them.
      this.visited = /* @__PURE__ */ new Set();
      /** Stream items that a patch put at a new position in the copy. */
      this.moved = /* @__PURE__ */ new Set();
      // The nodes on the page that belong to the nodes of the copy, and the other way around
      this.links = /* @__PURE__ */ new WeakMap();
      this.origins = /* @__PURE__ */ new WeakMap();
      this.keys = null;
      // Inert counterparts of components waiting for a destruction reply.
      this.pendingRemoval = /* @__PURE__ */ new Map();
      const doc2 = document.implementation.createHTMLDocument("");
      this.el = doc2.importNode(view.el, true);
      this.linkAll(this.el, view.el);
      const waiting = new Set(view.pendingRemoval.values());
      waiting.forEach((el) => {
        for (let up = el.parentElement; up; up = up.parentElement) {
          if (waiting.has(up))
            return;
        }
        const copy = doc2.importNode(el, true);
        this.linkAll(copy, el);
        const tree = doc2.createDocumentFragment();
        tree.append(copy);
        this.clean(tree);
        copy.remove();
        view.indexComponents([copy], this.pendingRemoval);
      });
      doc2.body.appendChild(this.el);
      dom_default.findPhxChildren(this.el, view.id).forEach((el) => el.replaceChildren());
      dom_default.findPhxSticky(this.el).forEach((el) => el.replaceChildren());
      this.copyPortals();
      this.roots().forEach((root) => this.clean(root));
    }
    /** Must be called for each element that a patch updates in the copy. */
    markVisited(el) {
      this.visited.add(el);
    }
    link(node, onPage) {
      this.links.set(node, onPage);
      this.origins.set(onPage, node);
    }
    linkAll(node, onPage) {
      this.link(node, onPage);
      const children = onPage.childNodes;
      node.childNodes.forEach((child, i) => this.linkAll(child, children[i]));
    }
    onPage(node) {
      return this.links.get(node);
    }
    inCopy(onPage) {
      return this.origins.get(onPage);
    }
    /** A node on the page was replaced with another one. */
    replaceLink(old, onPage) {
      const node = this.inCopy(old);
      if (node)
        this.link(node, onPage);
    }
    /**
     * An element can be removed from the copy and added again while its old version is still
     * on the page, for example in a locked element.
     */
    adopt(node) {
      var _a;
      if (!(node instanceof Element))
        return null;
      const existing = this.findExisting(node);
      if (!existing)
        return null;
      const root = (_a = this.inCopy(existing)) == null ? void 0 : _a.getRootNode();
      if (root && (root === this.el.ownerDocument || root instanceof DocumentFragment))
        return null;
      this.link(node, existing);
      this.markVisited(node);
      return existing;
    }
    startUpdate() {
      this.needsPatch = true;
      this.keys = null;
    }
    /** The copy and the content of its portals. */
    roots() {
      return dom_default.portalRoots(this.el);
    }
    all(selector) {
      return this.roots().flatMap((root) => dom_default.all(root, selector));
    }
    byId(id) {
      return this.all(`[id="${CSS.escape(id)}"]`)[0] || null;
    }
    findComponent(cid) {
      const selector = `[${PHX_VIEW_REF}="${this.view.id}"][${PHX_COMPONENT}="${cid}"]`;
      return this.all(selector)[0] || null;
    }
    static keyOf(el) {
      return el.id || el.getAttribute(PHX_MAGIC_ID);
    }
    has(el) {
      var _a;
      (_a = this.keys) != null ? _a : this.keys = new Set(
        this.all(`[id], [${PHX_MAGIC_ID}]`).map((el2) => _ViewClone.keyOf(el2))
      );
      const key = _ViewClone.keyOf(el);
      return key !== null && this.keys.has(key);
    }
    // Reuse a live element if its copy is awaiting a possible reinsertion.
    holdRemoved(el) {
      const cid = this.view.componentID(el);
      if (cid === null || el.getAttribute(PHX_VIEW_REF) !== this.view.id || !this.pendingRemoval.has(cid))
        return false;
      const expire = (node) => dom_default.putPrivate(node, "expiredLock", node.getAttribute(PHX_REF_LOCK));
      if (dom_default.isLocked(el))
        expire(el);
      dom_default.all(el, `[${PHX_REF_LOCK}]`, expire);
      this.view.pendingRemoval.set(cid, el);
      dom_default.all(
        el,
        `[${PHX_VIEW_REF}="${this.view.id}"][${PHX_COMPONENT}]`,
        (child) => {
          const nested = this.view.componentID(child);
          if (this.pendingRemoval.has(nested))
            this.view.pendingRemoval.set(nested, child);
        }
      );
      return true;
    }
    /**
     * Keep all parts of a removed element that are still in the copy. Only the removed
     * element itself runs phx-remove. It keeps the rest of its content while it fades.
     */
    park(el, isInside = false) {
      if (this.has(el)) {
        this.parked.set(_ViewClone.keyOf(el), el);
        return true;
      }
      const isFading = !isInside && el.hasAttribute(this.view.binding("remove"));
      if (!isFading && this.holdRemoved(el))
        return true;
      dom_default.all(el, `[id], [${PHX_MAGIC_ID}]`, (child) => {
        if (el.contains(child) && this.view.ownsElement(child) && (!isFading || this.has(child)) && this.park(child, true))
          child.remove();
      });
      return false;
    }
    // A parked column and one of its cards can be removed independently.
    // Separate them before collecting a subtree if only one is still needed.
    separateParkedComponents() {
      const selector = `[${PHX_VIEW_REF}="${this.view.id}"][${PHX_COMPONENT}]`;
      for (const el of [...this.parked.values()]) {
        if (el.parentElement)
          continue;
        for (const child of dom_default.all(el, selector)) {
          const root = child.getRootNode();
          if (!(root instanceof Element) || this.has(root) === this.has(child))
            continue;
          const lock = child.parentElement.closest(`[${PHX_REF_LOCK}]`);
          if (this.has(child) || !lock || !dom_default.isLocked(lock)) {
            child.remove();
            this.parked.set(_ViewClone.keyOf(child), child);
          }
        }
      }
    }
    /** Returns the existing element that belongs to an added element. */
    findExisting(el) {
      const key = _ViewClone.keyOf(el);
      if (key === null)
        return null;
      const attr = el.id ? "id" : PHX_MAGIC_ID;
      const selector = `[${attr}="${CSS.escape(key)}"]`;
      const existing = this.parked.get(key) || [...this.parked.values(), document].map((root) => root.querySelector(selector)).find((el2) => el2);
      if (!existing || existing.localName !== el.localName || existing.isConnected && !this.view.ownsElement(existing)) {
        return null;
      }
      this.parked.delete(key);
      return existing;
    }
    // In the copy, the content of a portal stays in its template.
    copyPortals() {
      this.all(`[${PHX_TELEPORTED_REF}]`).forEach((el) => el.remove());
      this.copyPortalsIn(this.el);
    }
    copyPortalsIn(root) {
      dom_default.all(root, "template").forEach((template) => {
        var _a;
        if (!dom_default.isPortalTemplate(template))
          return;
        const id = (_a = template.content.firstElementChild) == null ? void 0 : _a.id;
        const teleported = id ? document.getElementById(id) : null;
        if (teleported == null ? void 0 : teleported.hasAttribute(PHX_TELEPORTED_REF)) {
          const copy = this.el.ownerDocument.importNode(teleported, true);
          this.linkAll(copy, teleported);
          copy.removeAttribute(PHX_TELEPORTED_REF);
          copy.removeAttribute(PHX_TELEPORTED_SRC);
          dom_default.findPhxChildren(copy, this.view.id).forEach(
            (el) => el.replaceChildren()
          );
          template.content.replaceChildren(copy);
        }
        this.copyPortalsIn(template.content);
      });
    }
    clean(root) {
      const pending = [PHX_REF_SRC, PHX_DISABLED, PHX_READONLY];
      dom_default.all(root, pending.map((attr) => `[${attr}]`).join(), (el) => {
        PHX_PENDING_ATTRS.forEach((attr) => el.removeAttribute(attr));
        PHX_EVENT_CLASSES.forEach((name) => dom_default.removeClass(el, name));
        for (const [attr, name] of [
          [PHX_DISABLED, "disabled"],
          [PHX_READONLY, "readonly"]
        ]) {
          if (!el.hasAttribute(attr))
            continue;
          el.toggleAttribute(name, el.getAttribute(attr) === "true");
          el.removeAttribute(attr);
        }
        if (el.hasAttribute(PHX_DISABLE_WITH_RESTORE)) {
          el.textContent = el.getAttribute(PHX_DISABLE_WITH_RESTORE);
          el.removeAttribute(PHX_DISABLE_WITH_RESTORE);
        }
      });
      dom_default.all(root, `[${PHX_STREAM_REF}]`, (el) => {
        const ref = el.getAttribute(PHX_STREAM_REF);
        dom_default.putSticky(
          el,
          PHX_STREAM_REF,
          (el2) => el2.setAttribute(PHX_STREAM_REF, ref)
        );
      });
    }
  };

  // js/phoenix_live_view/component_places.ts
  var ComponentPlaces = class {
    constructor(view, clone2, changedCIDs) {
      this.view = view;
      this.clone = clone2;
      this.changedCIDs = changedCIDs;
      this.detached = /* @__PURE__ */ new Map();
      this.index = null;
    }
    get pending() {
      return (this.clone || this.view).pendingRemoval;
    }
    existing(cid) {
      if (!this.index) {
        this.index = /* @__PURE__ */ new Map();
        const components = this.clone ? this.clone.all(this.selector) : dom_default.all(document, this.selector);
        for (const el of components) {
          const id = this.cidOf(el);
          if (!this.index.has(id))
            this.index.set(id, el);
        }
      }
      return this.detached.get(cid) || this.index.get(cid) || this.pending.get(cid);
    }
    prepare(source) {
      dom_default.portalRoots(source).forEach(
        (root) => dom_default.all(root, this.selector, (el) => {
          if (!this.hasChanged(el) && this.isComplete(el))
            el.setAttribute(PHX_SKIP, "");
        })
      );
    }
    take(el, target) {
      const cid = this.cidOf(el);
      if (cid === null)
        return null;
      const existing = this.existing(cid);
      if (!existing || target.contains(existing) || existing === el || existing.localName !== el.localName)
        return null;
      this.detached.delete(cid);
      if (this.pending.has(cid)) {
        this.view.reclaimComponent(this.pending, cid);
        for (const child of dom_default.all(existing, this.selector)) {
          this.view.reclaimComponent(this.pending, this.cidOf(child));
        }
      }
      return existing;
    }
    /**
     * Must be called before an element is removed. Keeps the components in it until the
     * update ends. Returns whether the element itself is a component.
     */
    detach(el) {
      if (this.cidOf(el) !== null) {
        this.view.indexComponents([el], this.detached);
        el.remove();
        return true;
      }
      this.outermost(el).forEach((child) => this.detach(child));
      return false;
    }
    finish() {
      return [...this.detached.values()].filter(
        (el) => !el.parentElement && !el.isConnected
      );
    }
    get selector() {
      return `[${PHX_VIEW_REF}="${this.view.id}"][${PHX_COMPONENT}]`;
    }
    cidOf(el) {
      return el.getAttribute(PHX_VIEW_REF) === this.view.id ? this.view.componentID(el) : null;
    }
    // A component can be taken out of a removed one. If the removed one returns without
    // changes, the server still expects it to contain the component.
    isComplete(el) {
      const cid = this.cidOf(el);
      const existing = this.existing(cid);
      if (!existing || !this.pending.has(cid))
        return !!existing;
      const cids = dom_default.all(existing, this.selector).map((el2) => this.cidOf(el2));
      return dom_default.all(el, this.selector).every(
        (child) => cids.includes(this.cidOf(child))
      );
    }
    hasChanged(el) {
      return [el, ...dom_default.all(el, this.selector)].some(
        (el2) => this.changedCIDs.has(this.cidOf(el2))
      );
    }
    outermost(el) {
      return dom_default.all(el, this.selector).filter((child) => {
        const parent = child.parentElement.closest(this.selector);
        return !parent || !el.contains(parent) || parent === el;
      });
    }
  };

  // js/phoenix_live_view/rendered/modify_root.ts
  var VOID_TAGS = /* @__PURE__ */ new Set([
    "area",
    "base",
    "br",
    "col",
    "command",
    "embed",
    "hr",
    "img",
    "input",
    "keygen",
    "link",
    "meta",
    "param",
    "source",
    "track",
    "wbr"
  ]);
  var quoteChars = /* @__PURE__ */ new Set(["'", '"']);
  var modifyRoot = (html, attrs, clearInnerHTML) => {
    let i;
    let insideComment;
    let beforeTag, afterTag, tag, tagNameEndsAt, id, newHTML;
    const lookahead = html.match(/^(\s*(?:<!--.*?-->\s*)*)<([^\s\/>]+)/);
    if (lookahead === null) {
      throw new Error(`malformed html ${html}`);
    }
    i = lookahead[0].length;
    beforeTag = lookahead[1];
    tag = lookahead[2];
    tagNameEndsAt = i;
    for (i; i < html.length; i++) {
      if (html.charAt(i) === ">") {
        break;
      }
      if (html.charAt(i) === "=") {
        const isId = html.slice(i - 3, i) === " id";
        i++;
        const char = html.charAt(i);
        if (quoteChars.has(char)) {
          const attrStartsAt = i;
          i++;
          for (i; i < html.length; i++) {
            if (html.charAt(i) === char) {
              break;
            }
          }
          if (isId) {
            id = html.slice(attrStartsAt + 1, i);
            break;
          }
        }
      }
    }
    let closeAt = html.length - 1;
    insideComment = false;
    while (closeAt >= beforeTag.length + tag.length) {
      const char = html.charAt(closeAt);
      if (insideComment) {
        if (char === "-" && html.slice(closeAt - 3, closeAt) === "<!-") {
          insideComment = false;
          closeAt -= 4;
        } else {
          closeAt -= 1;
        }
      } else if (char === ">" && html.slice(closeAt - 2, closeAt) === "--") {
        insideComment = true;
        closeAt -= 3;
      } else if (char === ">") {
        break;
      } else {
        closeAt -= 1;
      }
    }
    afterTag = html.slice(closeAt + 1, html.length);
    const attrsStr = Object.keys(attrs).map((attr) => attrs[attr] === true ? attr : `${attr}="${attrs[attr]}"`).join(" ");
    if (clearInnerHTML) {
      const idAttrStr = id ? ` id="${id}"` : "";
      if (VOID_TAGS.has(tag)) {
        newHTML = `<${tag}${idAttrStr}${attrsStr === "" ? "" : " "}${attrsStr}/>`;
      } else {
        newHTML = `<${tag}${idAttrStr}${attrsStr === "" ? "" : " "}${attrsStr}></${tag}>`;
      }
    } else {
      const rest = html.slice(tagNameEndsAt, closeAt + 1);
      newHTML = `<${tag}${attrsStr === "" ? "" : " "}${attrsStr}${rest}`;
    }
    return [newHTML, beforeTag, afterTag];
  };

  // js/phoenix_live_view/rendered/buffer.ts
  var RenderingBuffer = class {
    constructor(_preMerge, _cid) {
      this.html = "";
      this.pending = [];
    }
    /**
     * Characters written so far, counting what an open root was split off from.
     * A buffer that records positions brackets spans with this.
     *
     * Summed on read rather than tracked on write: only a buffer that records
     * positions ever asks, and tracking it charged every render that never does.
     * Roots nest shallowly, so the walk is short.
     */
    get length() {
      let total = this.html.length;
      for (let i = 0; i < this.pending.length; i++) {
        total += this.pending[i].length;
      }
      return total;
    }
    write(str) {
      this.html += str;
    }
    toString() {
      return this.html;
    }
    /**
     * Brackets a root element: everything written in between is a single
     * element, `attrs` are added to its start tag, and `clearInnerHTML`
     * additionally discards its contents (LiveView skips re-rendering a root
     * that did not change and reuses what is already in the DOM).
     *
     * The default isolates the element so it can rewrite it without touching
     * what came before. A buffer that records positions overrides both, keeping
     * it continuous and applying its edits at the end instead; `length` stays
     * continuous across the pair either way.
     */
    beginRoot() {
      this.pending.push(this.html);
      this.html = "";
    }
    endRoot(attrs, clearInnerHTML) {
      const [root, before, after] = modifyRoot(this.html, attrs, clearInnerHTML);
      this.html = this.pending.pop() + before + root + after;
    }
    /**
     * Brackets the dynamic at `statics[index]` of `node`. Called around every
     * dynamic of every render, so the default has to be cheap; see
     * {@link ReportingBuffer} for what a buffer can do with it.
     */
    enter(_node, _index, _statics) {
    }
    exit() {
    }
    /**
     * Brackets one entry of a keyed comprehension. Entries hold dynamics without
     * being one themselves, so they are opened separately from `enter`.
     */
    beginKeyedEntry(_index) {
    }
    endKeyedEntry() {
    }
  };
  var ALL_CHANGED = Symbol("all changed");
  var ReportingBuffer = class extends RenderingBuffer {
    constructor(preMerge, cid) {
      super(preMerge, cid);
      this.frames = [];
      // Cursors for the dynamics and comprehension entries currently open, so the
      // renderer only has to say when one begins and ends. Kept apart from
      // `frames`: entries carry a cursor without being a dynamic themselves, and
      // reporting a change for one would mean reporting it twice.
      this.cursors = [];
      this.diff = this.cursorFor(preMerge, cid);
    }
    // Cloning is not optional: the merge adopts diff subtrees into the rendered
    // tree and then mutates them. The copy is shared by every buffer of the
    // render that follows, so nothing here may consume it.
    static preMerge(diff) {
      return deepClone(diff);
    }
    cursorFor(preMerge, cid) {
      if (!preMerge) {
        return void 0;
      } else if (cid === null) {
        return preMerge;
      } else {
        return preMerge[COMPONENTS] && preMerge[COMPONENTS][cid];
      }
    }
    /**
     * Called around every dynamic in the tree. A change is reported at every
     * level, so a dynamic containing a changed one is itself reported as
     * changed; a buffer that wants to attribute a change to the innermost thing
     * that changed applies that policy itself, walking `frames`.
     */
    onEnter(_frame) {
    }
    onExit(_frame) {
    }
    /** Where in the diff the renderer currently is. */
    currentDiff() {
      return this.cursors.length > 0 ? this.cursors[this.cursors.length - 1] : this.diff;
    }
    enter(node, index, statics) {
      const diff = this.diffFor(this.currentDiff(), index);
      const frame = {
        node,
        index,
        statics,
        changed: diff !== void 0
      };
      this.cursors.push(diff);
      this.frames.push(frame);
      this.onEnter(frame);
    }
    exit() {
      this.cursors.pop();
      this.onExit(this.frames.pop());
    }
    beginKeyedEntry(index) {
      this.cursors.push(this.keyedEntry(this.currentDiff(), index));
    }
    endKeyedEntry() {
      this.cursors.pop();
    }
    keyedEntry(diffNode, index) {
      const keyed = this.diffFor(diffNode, KEYED);
      if (keyed === ALL_CHANGED || keyed === void 0) {
        return keyed;
      }
      const entry = keyed[index];
      if (Array.isArray(entry)) {
        return entry[1];
      } else if (typeof entry === "number") {
        return void 0;
      } else {
        return entry;
      }
    }
    diffFor(diffNode, key) {
      if (diffNode === void 0 || diffNode === null) {
        return void 0;
      } else if (diffNode === ALL_CHANGED || diffNode[STATIC] !== void 0) {
        return ALL_CHANGED;
      } else {
        return diffNode[key];
      }
    }
  };

  // js/phoenix_live_view/rendered.js
  var Rendered = class {
    static extract(diff) {
      const { [REPLY]: reply, [EVENTS]: events, [TITLE]: title } = diff;
      delete diff[REPLY];
      delete diff[EVENTS];
      delete diff[TITLE];
      return { diff, title, reply: reply || null, events: events || [] };
    }
    // The buffer class is read afresh on every merge and every render rather
    // than held, so one installed after this tree mounted still takes effect —
    // for the parts of the page the next patch renders, and no sooner.
    constructor(viewId, rendered, bufferClass = () => RenderingBuffer) {
      this.viewId = viewId;
      this.rendered = {};
      this.magicId = 0;
      this.bufferClass = bufferClass;
      this.initialMerge = true;
      this.mergeDiff(rendered);
      this.initialMerge = false;
    }
    parentViewId() {
      return this.viewId;
    }
    toString(onlyCids) {
      const { buffer: str, streams } = this.recursiveToString(
        this.rendered,
        this.rendered[COMPONENTS],
        onlyCids,
        true,
        {},
        null
      );
      return { buffer: str, streams };
    }
    // cid identifies the subtree being rendered to the buffer: null for the root
    // tree, a component id otherwise.
    recursiveToString(rendered, components = rendered[COMPONENTS], onlyCids, changeTracking, rootAttrs, cid) {
      onlyCids = onlyCids ? new Set(onlyCids) : null;
      const bufferClass = this.bufferClass();
      const [mergedBy, preMerge] = this.bufferPreMerge;
      const buffer = new bufferClass(
        mergedBy === bufferClass ? preMerge : void 0,
        cid
      );
      const output = {
        buffer,
        components,
        onlyCids,
        streams: /* @__PURE__ */ new Set()
      };
      this.toOutputBuffer(rendered, null, output, changeTracking, rootAttrs);
      return { buffer: buffer.toString(), streams: output.streams };
    }
    componentCIDs(diff) {
      return Object.keys(diff[COMPONENTS] || {}).map((i) => parseInt(i));
    }
    isComponentOnlyDiff(diff) {
      if (!diff[COMPONENTS]) {
        return false;
      }
      return Object.keys(diff).length === 1;
    }
    getComponent(diff, cid) {
      return diff[COMPONENTS][cid];
    }
    resetRender(cid) {
      if (this.rendered[COMPONENTS][cid]) {
        this.rendered[COMPONENTS][cid].reset = true;
      }
    }
    mergeDiff(diff) {
      const bufferClass = this.bufferClass();
      this.bufferPreMerge = [
        bufferClass,
        !this.initialMerge && bufferClass.preMerge ? bufferClass.preMerge(diff) : void 0
      ];
      const newc = diff[COMPONENTS];
      const cache = {};
      delete diff[COMPONENTS];
      this.rendered = this.mutableMerge(this.rendered, diff);
      this.rendered[COMPONENTS] = this.rendered[COMPONENTS] || {};
      if (newc) {
        const oldc = this.rendered[COMPONENTS];
        for (const cid in newc) {
          newc[cid] = this.cachedFindComponent(cid, newc[cid], oldc, newc, cache);
        }
        for (const cid in newc) {
          oldc[cid] = newc[cid];
        }
        diff[COMPONENTS] = newc;
      }
    }
    cachedFindComponent(cid, cdiff, oldc, newc, cache) {
      if (cache[cid]) {
        return cache[cid];
      } else {
        let ndiff, stat, scid = cdiff[STATIC];
        if (isCid(scid)) {
          let tdiff;
          if (scid > 0) {
            tdiff = this.cachedFindComponent(scid, newc[scid], oldc, newc, cache);
          } else {
            tdiff = oldc[-scid];
          }
          stat = tdiff[STATIC];
          ndiff = this.cloneMerge(tdiff, cdiff, true);
          ndiff[STATIC] = stat;
        } else {
          ndiff = cdiff[STATIC] !== void 0 || oldc[cid] === void 0 ? cdiff : this.cloneMerge(oldc[cid], cdiff, false);
        }
        cache[cid] = ndiff;
        return ndiff;
      }
    }
    mutableMerge(target, source) {
      if (source[STATIC] !== void 0) {
        return source;
      } else {
        this.doMutableMerge(target, source);
        return target;
      }
    }
    doMutableMerge(target, source) {
      if (source[KEYED]) {
        this.mergeKeyed(target, source);
      } else {
        for (const key in source) {
          const val = source[key];
          const targetVal = target[key];
          const isObjVal = isObject(val);
          if (isObjVal && val[STATIC] === void 0 && isObject(targetVal)) {
            this.doMutableMerge(targetVal, val);
          } else {
            target[key] = val;
          }
        }
      }
      if (target[ROOT]) {
        target.newRender = true;
      }
    }
    clone(diff) {
      return deepClone(diff);
    }
    // keyed comprehensions
    mergeKeyed(target, source) {
      const clonedTarget = source[KEYED][KEYED_MOVED] && this.clone(target);
      Object.entries(source[KEYED]).forEach(([i, entry]) => {
        if (i === KEYED_COUNT || i === KEYED_MOVED) {
          return;
        }
        if (Array.isArray(entry)) {
          const [old_idx, diff] = entry;
          target[KEYED][i] = clonedTarget[KEYED][old_idx];
          this.doMutableMerge(target[KEYED][i], diff);
        } else if (typeof entry === "number") {
          const old_idx = entry;
          target[KEYED][i] = clonedTarget[KEYED][old_idx];
        } else if (typeof entry === "object") {
          if (!target[KEYED][i]) {
            target[KEYED][i] = {};
          }
          this.doMutableMerge(target[KEYED][i], entry);
        }
      });
      if (source[KEYED][KEYED_COUNT] < target[KEYED][KEYED_COUNT]) {
        for (let i = source[KEYED][KEYED_COUNT]; i < target[KEYED][KEYED_COUNT]; i++) {
          delete target[KEYED][i];
        }
      }
      target[KEYED][KEYED_COUNT] = source[KEYED][KEYED_COUNT];
      if (source[STREAM]) {
        target[STREAM] = source[STREAM];
      }
      if (source[TEMPLATES]) {
        target[TEMPLATES] = source[TEMPLATES];
      }
    }
    // Merges cid trees together, copying statics from source tree.
    //
    // The `pruneMagicId` is passed to control pruning the magicId of the
    // target. We must always prune the magicId when we are sharing statics
    // from another component. If not pruning, we replicate the logic from
    // mutableMerge, where we set newRender to true if there is a root
    // (effectively forcing the new version to be rendered instead of skipped)
    //
    cloneMerge(target, source, pruneMagicId) {
      let merged;
      if (source[KEYED]) {
        merged = this.clone(target);
        this.mergeKeyed(merged, source);
        if (pruneMagicId) {
          this.pruneInternalIds(merged);
        }
      } else {
        merged = __spreadValues(__spreadValues({}, target), source);
        for (const key in merged) {
          const val = source[key];
          const targetVal = target[key];
          if (isObject(val) && val[STATIC] === void 0 && isObject(targetVal)) {
            merged[key] = this.cloneMerge(targetVal, val, pruneMagicId);
          } else if (val === void 0 && isObject(targetVal)) {
            merged[key] = this.cloneMerge(targetVal, {}, pruneMagicId);
          }
        }
      }
      if (pruneMagicId) {
        this.deleteInternalIds(merged);
      } else if (target[ROOT]) {
        merged.newRender = true;
      }
      return merged;
    }
    // A component sharing statics with another cid is cloned from that cid's
    // tree, which would otherwise carry that cid's magic IDs along. They identify
    // the node they came from, so a duplicate would be wrong for as long as the
    // clone lives.
    pruneInternalIds(rendered) {
      for (const key in rendered) {
        if (isObject(rendered[key])) {
          this.pruneInternalIds(rendered[key]);
        }
      }
      this.deleteInternalIds(rendered);
    }
    deleteInternalIds(rendered) {
      delete rendered.magicId;
      delete rendered.newRender;
    }
    componentToString(cid) {
      const { buffer: str, streams } = this.recursiveCIDToString(
        this.rendered[COMPONENTS],
        cid,
        null
      );
      const [strippedHTML, _before, _after] = modifyRoot(str, {});
      return { buffer: strippedHTML, streams };
    }
    pruneCIDs(cids) {
      cids.forEach((cid) => delete this.rendered[COMPONENTS][cid]);
    }
    // private
    get() {
      return this.rendered;
    }
    isNewFingerprint(diff = {}) {
      return !!diff[STATIC];
    }
    templateStatic(part, templates) {
      if (typeof part === "number") {
        return templates[part];
      } else {
        return part;
      }
    }
    nextMagicID() {
      this.magicId++;
      return `m${this.magicId}-${this.parentViewId()}`;
    }
    // Converts rendered tree to output buffer.
    //
    // changeTracking controls if we can apply the PHX_SKIP optimization.
    toOutputBuffer(rendered, templates, output, changeTracking, rootAttrs = {}) {
      if (rendered[KEYED]) {
        return this.comprehensionToBuffer(
          rendered,
          templates,
          output,
          changeTracking
        );
      }
      if (rendered[TEMPLATES]) {
        templates = rendered[TEMPLATES];
        delete rendered[TEMPLATES];
      }
      let { [STATIC]: statics } = rendered;
      statics = this.templateStatic(statics, templates);
      rendered[STATIC] = statics;
      const isRoot = rendered[ROOT];
      if (isRoot) {
        output.buffer.beginRoot();
      }
      if (changeTracking && isRoot && !rendered.magicId) {
        rendered.newRender = true;
        rendered.magicId = this.nextMagicID();
      }
      this.dynamicsToBuffer(rendered, statics, templates, output, changeTracking);
      if (isRoot) {
        let skip = false;
        let attrs;
        if (changeTracking || rendered.magicId) {
          skip = changeTracking && !rendered.newRender;
          attrs = __spreadValues({ [PHX_MAGIC_ID]: rendered.magicId }, rootAttrs);
        } else {
          attrs = rootAttrs;
        }
        if (skip) {
          attrs[PHX_SKIP] = true;
        }
        output.buffer.endRoot(attrs, skip);
        rendered.newRender = false;
      }
    }
    // Emits `statics` interleaved with the dynamics held on `node`, which is
    // either a rendered struct or a single entry of a keyed comprehension.
    //
    // Every dynamic is opened and closed on the buffer, whether or not the buffer
    // does anything with it. Skipping that for buffers that do not care was worth
    // ~4-6% of render on component-heavy trees and nothing on any other shape,
    // which is under 1% of a patch once the DOM work around it is counted — not
    // worth a capability flag a buffer can forget to set.
    dynamicsToBuffer(node, statics, templates, output, changeTracking) {
      const buffer = output.buffer;
      for (let i = 0; i < statics.length - 1; i++) {
        buffer.write(statics[i]);
        buffer.enter(node, i, statics);
        this.dynamicToBuffer(node[i], templates, output, changeTracking);
        buffer.exit();
      }
      buffer.write(statics[statics.length - 1]);
    }
    comprehensionToBuffer(rendered, templates, output, changeTracking) {
      const keyedTemplates = templates || rendered[TEMPLATES];
      const statics = this.templateStatic(rendered[STATIC], templates);
      rendered[STATIC] = statics;
      delete rendered[TEMPLATES];
      for (let i = 0; i < rendered[KEYED][KEYED_COUNT]; i++) {
        output.buffer.beginKeyedEntry(i);
        this.dynamicsToBuffer(
          rendered[KEYED][i],
          statics,
          keyedTemplates,
          output,
          changeTracking
        );
        output.buffer.endKeyedEntry();
      }
      if (rendered[STREAM]) {
        const stream = rendered[STREAM];
        const [ref, _inserts, deleteIds, reset] = stream;
        if (rendered[KEYED][KEYED_COUNT] > 0 || deleteIds.length > 0 || reset) {
          output.buffer.write(
            `<template ${PHX_STREAM_ID}="${encodeURIComponent(ref)}"></template>`
          );
          delete rendered[STREAM];
          rendered[KEYED] = {
            [KEYED_COUNT]: 0
          };
          output.streams.add(stream);
        }
      }
    }
    dynamicToBuffer(rendered, templates, output, changeTracking) {
      if (typeof rendered === "number") {
        const { buffer: str, streams } = this.recursiveCIDToString(
          output.components,
          rendered,
          output.onlyCids
        );
        output.buffer.write(str);
        for (const s of streams) {
          output.streams.add(s);
        }
      } else if (isObject(rendered)) {
        this.toOutputBuffer(rendered, templates, output, changeTracking, {});
      } else {
        output.buffer.write(rendered);
      }
    }
    recursiveCIDToString(components, cid, onlyCids) {
      if (components[cid]) {
        const component = components[cid];
        const attrs = { [PHX_COMPONENT]: cid, [PHX_VIEW_REF]: this.viewId };
        const skip = onlyCids && !onlyCids.has(cid);
        component.newRender = !skip;
        component.magicId = `c${cid}-${this.parentViewId()}`;
        const changeTracking = !component.reset;
        const { buffer: html, streams } = this.recursiveToString(
          component,
          components,
          onlyCids,
          changeTracking,
          attrs,
          cid
        );
        delete component.reset;
        return { buffer: html, streams };
      } else {
        logError(
          "render.missing-component",
          `no component for CID ${cid}`,
          {
            cid,
            components
          },
          { viewId: this.viewId, attribution: "internal" }
        );
        throw new Error(
          "Cannot continue render due to missing component: " + cid
        );
      }
    }
  };

  // js/phoenix_live_view/js.js
  var focusStack = [];
  var default_transition_time = 200;
  var JS = {
    // private
    exec(e, eventType, phxEvent, view, sourceEl, defaults) {
      const [defaultKind, defaultArgs] = defaults || [
        null,
        { callback: defaults && defaults.callback }
      ];
      const commands = Array.isArray(phxEvent) ? phxEvent : typeof phxEvent === "string" && phxEvent.startsWith("[") ? JSON.parse(phxEvent) : [[defaultKind, defaultArgs]];
      commands.forEach(([kind, args]) => {
        if (kind === defaultKind) {
          args = __spreadValues(__spreadValues({}, defaultArgs), args);
          args.callback = args.callback || defaultArgs.callback;
        }
        this.filterToEls(view.liveSocket, sourceEl, args).forEach((el) => {
          this[`exec_${kind}`](e, eventType, phxEvent, view, sourceEl, el, args);
        });
      });
    },
    isVisible(el) {
      return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length > 0);
    },
    // returns true if any part of the element is inside the viewport
    isInViewport(el) {
      const rect = el.getBoundingClientRect();
      const windowHeight = window.innerHeight || document.documentElement.clientHeight;
      const windowWidth = window.innerWidth || document.documentElement.clientWidth;
      return rect.right > 0 && rect.bottom > 0 && rect.left < windowWidth && rect.top < windowHeight;
    },
    // private
    // commands
    exec_exec(e, eventType, phxEvent, view, sourceEl, el, { attr, to }) {
      const encodedJS = el.getAttribute(attr);
      if (!encodedJS) {
        throw new Error(`expected ${attr} to contain JS command on "${to}"`);
      }
      view.liveSocket.execJS(el, encodedJS, eventType);
    },
    exec_dispatch(e, eventType, phxEvent, view, sourceEl, el, { event, detail, bubbles, blocking }) {
      detail = detail || {};
      detail.dispatcher = sourceEl;
      if (blocking) {
        const promise = new Promise((resolve, _reject) => {
          detail.done = resolve;
        });
        view.liveSocket.asyncTransition(promise);
      }
      dom_default.dispatchEvent(el, event, { detail, bubbles });
    },
    exec_push(e, eventType, phxEvent, view, sourceEl, el, args) {
      const {
        event,
        data,
        target,
        page_loading,
        loading,
        value,
        dispatcher,
        callback
      } = args;
      const pushOpts = {
        loading,
        value,
        target,
        page_loading: !!page_loading,
        originalEvent: e
      };
      const targetSrc = eventType === "change" && dispatcher ? dispatcher : sourceEl;
      const phxTarget = target || targetSrc.getAttribute(view.binding("target")) || targetSrc;
      const handler = (targetView, targetCtx) => {
        if (!targetView.isConnected()) {
          return;
        }
        if (eventType === "change") {
          let { newCid, _target } = args;
          _target = _target || (dom_default.isFormAssociated(sourceEl) ? sourceEl.name : void 0);
          if (_target) {
            pushOpts._target = _target;
          }
          targetView.pushInput(
            sourceEl,
            targetCtx,
            newCid,
            event || phxEvent,
            pushOpts,
            callback
          );
        } else if (eventType === "submit") {
          const { submitter } = args;
          targetView.submitForm(
            sourceEl,
            targetCtx,
            event || phxEvent,
            submitter,
            pushOpts,
            callback
          );
        } else {
          targetView.pushEvent(
            eventType,
            sourceEl,
            targetCtx,
            event || phxEvent,
            data,
            pushOpts,
            callback
          );
        }
      };
      if (args.targetView && args.targetCtx) {
        handler(args.targetView, args.targetCtx);
      } else {
        view.withinTargets(phxTarget, handler);
      }
    },
    exec_navigate(e, eventType, phxEvent, view, sourceEl, el, { href, replace }) {
      view.liveSocket.historyRedirect(
        e,
        href,
        replace ? "replace" : "push",
        null,
        sourceEl
      );
    },
    exec_patch(e, eventType, phxEvent, view, sourceEl, el, { href, replace }) {
      view.liveSocket.pushHistoryPatch(
        e,
        href,
        replace ? "replace" : "push",
        sourceEl
      );
    },
    exec_focus(e, eventType, phxEvent, view, sourceEl, el) {
      this.focusWithRetry(() => aria_default.attemptFocus(el));
    },
    exec_focus_first(e, eventType, phxEvent, view, sourceEl, el) {
      this.focusWithRetry(
        () => aria_default.focusFirstInteractive(el) || aria_default.focusFirst(el)
      );
    },
    exec_push_focus(e, eventType, phxEvent, view, sourceEl, el) {
      if (view.isDestroyed()) {
        return;
      }
      focusStack.push({ el: el || sourceEl, view });
    },
    exec_pop_focus(_e, _eventType, _phxEvent, view, _sourceEl, _el) {
      if (view.isDestroyed()) {
        return;
      }
      const focusEntry = focusStack.pop();
      if (focusEntry) {
        const { el } = focusEntry;
        this.focusWithRetry(() => el.focus());
      }
    },
    focusWithRetry(callback) {
      callback();
      const activeElement = document.activeElement;
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          if (document.activeElement === activeElement) {
            callback();
          }
        });
      });
    },
    dropFocus(view) {
      let dropped = 0;
      for (let i = focusStack.length - 1; i >= 0; i--) {
        if (focusStack[i].view === view) {
          focusStack.splice(i, 1);
          dropped++;
        }
      }
      return dropped;
    },
    exec_add_class(e, eventType, phxEvent, view, sourceEl, el, { names, transition, time, blocking }) {
      this.addOrRemoveClasses(el, names, [], transition, time, view, blocking);
    },
    exec_remove_class(e, eventType, phxEvent, view, sourceEl, el, { names, transition, time, blocking }) {
      this.addOrRemoveClasses(el, [], names, transition, time, view, blocking);
    },
    exec_toggle_class(e, eventType, phxEvent, view, sourceEl, el, { names, transition, time, blocking }) {
      this.toggleClasses(el, names, transition, time, view, blocking);
    },
    exec_toggle_attr(e, eventType, phxEvent, view, sourceEl, el, { attr: [attr, val1, val2] }) {
      this.toggleAttr(el, attr, val1, val2);
    },
    exec_ignore_attrs(e, eventType, phxEvent, view, sourceEl, el, { attrs }) {
      this.ignoreAttrs(el, attrs);
    },
    exec_transition(e, eventType, phxEvent, view, sourceEl, el, { time, transition, blocking }) {
      this.addOrRemoveClasses(el, [], [], transition, time, view, blocking);
    },
    exec_toggle(e, eventType, phxEvent, view, sourceEl, el, { display, ins, outs, time, blocking }) {
      this.toggle(eventType, view, el, display, ins, outs, time, blocking);
    },
    exec_show(e, eventType, phxEvent, view, sourceEl, el, { display, transition, time, blocking }) {
      this.show(eventType, view, el, display, transition, time, blocking);
    },
    exec_hide(e, eventType, phxEvent, view, sourceEl, el, { display, transition, time, blocking }) {
      this.hide(eventType, view, el, display, transition, time, blocking);
    },
    exec_set_attr(e, eventType, phxEvent, view, sourceEl, el, { attr: [attr, val] }) {
      this.setOrRemoveAttrs(el, [[attr, val]], []);
    },
    exec_remove_attr(e, eventType, phxEvent, view, sourceEl, el, { attr }) {
      this.setOrRemoveAttrs(el, [], [attr]);
    },
    ignoreAttrs(el, attrs) {
      dom_default.putPrivate(el, "JS:ignore_attrs", {
        apply: (fromEl, toEl) => {
          let fromAttributes = Array.from(fromEl.attributes);
          let fromAttributeNames = fromAttributes.map((attr) => attr.name);
          Array.from(toEl.attributes).filter((attr) => {
            return !fromAttributeNames.includes(attr.name);
          }).forEach((attr) => {
            if (dom_default.attributeIgnored(attr, attrs)) {
              toEl.removeAttribute(attr.name);
            }
          });
          fromAttributes.forEach((attr) => {
            if (dom_default.attributeIgnored(attr, attrs)) {
              toEl.setAttribute(attr.name, attr.value);
            }
          });
        }
      });
    },
    onBeforeElUpdated(fromEl, toEl) {
      const ignoreAttrs = dom_default.private(fromEl, "JS:ignore_attrs");
      if (ignoreAttrs) {
        ignoreAttrs.apply(fromEl, toEl);
      }
    },
    // utils for commands
    show(eventType, view, el, display, transition, time, blocking) {
      if (!this.isVisible(el)) {
        this.toggle(
          eventType,
          view,
          el,
          display,
          transition,
          null,
          time,
          blocking
        );
      }
    },
    hide(eventType, view, el, display, transition, time, blocking) {
      if (this.isVisible(el)) {
        this.toggle(
          eventType,
          view,
          el,
          display,
          null,
          transition,
          time,
          blocking
        );
      }
    },
    toggle(eventType, view, el, display, ins, outs, time, blocking) {
      time = time == null ? default_transition_time : time;
      const [inClasses, inStartClasses, inEndClasses] = ins || [[], [], []];
      const [outClasses, outStartClasses, outEndClasses] = outs || [[], [], []];
      if (inClasses.length > 0 || outClasses.length > 0) {
        if (this.isVisible(el)) {
          const onStart = () => {
            this.addOrRemoveClasses(
              el,
              outStartClasses,
              inClasses.concat(inStartClasses).concat(inEndClasses)
            );
            window.requestAnimationFrame(() => {
              this.addOrRemoveClasses(el, outClasses, []);
              window.requestAnimationFrame(
                () => this.addOrRemoveClasses(el, outEndClasses, outStartClasses)
              );
            });
          };
          const onEnd = () => {
            this.addOrRemoveClasses(el, [], outClasses.concat(outEndClasses));
            dom_default.putSticky(
              el,
              "toggle",
              (currentEl) => currentEl.style.display = "none"
            );
            el.dispatchEvent(new Event("phx:hide-end"));
          };
          el.dispatchEvent(new Event("phx:hide-start"));
          if (blocking === false) {
            onStart();
            setTimeout(onEnd, time);
          } else {
            view.transition(time, onStart, onEnd);
          }
        } else {
          if (eventType === "remove") {
            return;
          }
          const onStart = () => {
            this.addOrRemoveClasses(
              el,
              inStartClasses,
              outClasses.concat(outStartClasses).concat(outEndClasses)
            );
            const stickyDisplay = display || this.defaultDisplay(el);
            window.requestAnimationFrame(() => {
              this.addOrRemoveClasses(el, inClasses, []);
              window.requestAnimationFrame(() => {
                dom_default.putSticky(
                  el,
                  "toggle",
                  (currentEl) => currentEl.style.display = stickyDisplay
                );
                this.addOrRemoveClasses(el, inEndClasses, inStartClasses);
              });
            });
          };
          const onEnd = () => {
            this.addOrRemoveClasses(el, [], inClasses.concat(inEndClasses));
            el.dispatchEvent(new Event("phx:show-end"));
          };
          el.dispatchEvent(new Event("phx:show-start"));
          if (blocking === false) {
            onStart();
            setTimeout(onEnd, time);
          } else {
            view.transition(time, onStart, onEnd);
          }
        }
      } else {
        if (this.isVisible(el)) {
          window.requestAnimationFrame(() => {
            el.dispatchEvent(new Event("phx:hide-start"));
            dom_default.putSticky(
              el,
              "toggle",
              (currentEl) => currentEl.style.display = "none"
            );
            el.dispatchEvent(new Event("phx:hide-end"));
          });
        } else {
          window.requestAnimationFrame(() => {
            el.dispatchEvent(new Event("phx:show-start"));
            const stickyDisplay = display || this.defaultDisplay(el);
            dom_default.putSticky(
              el,
              "toggle",
              (currentEl) => currentEl.style.display = stickyDisplay
            );
            el.dispatchEvent(new Event("phx:show-end"));
          });
        }
      }
    },
    toggleClasses(el, classes, transition, time, view, blocking) {
      window.requestAnimationFrame(() => {
        const [prevAdds, prevRemoves] = dom_default.getSticky(el, "classes", [[], []]);
        const newAdds = classes.filter(
          (name) => prevAdds.indexOf(name) < 0 && !el.classList.contains(name)
        );
        const newRemoves = classes.filter(
          (name) => prevRemoves.indexOf(name) < 0 && el.classList.contains(name)
        );
        this.addOrRemoveClasses(
          el,
          newAdds,
          newRemoves,
          transition,
          time,
          view,
          blocking
        );
      });
    },
    toggleAttr(el, attr, val1, val2) {
      if (el.hasAttribute(attr)) {
        if (val2 !== void 0) {
          if (el.getAttribute(attr) === val1) {
            this.setOrRemoveAttrs(el, [[attr, val2]], []);
          } else {
            this.setOrRemoveAttrs(el, [[attr, val1]], []);
          }
        } else {
          this.setOrRemoveAttrs(el, [], [attr]);
        }
      } else {
        this.setOrRemoveAttrs(el, [[attr, val1]], []);
      }
    },
    addOrRemoveClasses(el, adds, removes, transition, time, view, blocking) {
      time = time == null ? default_transition_time : time;
      const [transitionRun, transitionStart, transitionEnd] = transition || [
        [],
        [],
        []
      ];
      if (transitionRun.length > 0) {
        const onStart = () => {
          this.addOrRemoveClasses(
            el,
            transitionStart,
            [].concat(transitionRun).concat(transitionEnd)
          );
          window.requestAnimationFrame(() => {
            this.addOrRemoveClasses(el, transitionRun, []);
            window.requestAnimationFrame(
              () => this.addOrRemoveClasses(el, transitionEnd, transitionStart)
            );
          });
        };
        const onDone = () => this.addOrRemoveClasses(
          el,
          adds.concat(transitionEnd),
          removes.concat(transitionRun).concat(transitionStart)
        );
        if (blocking === false) {
          onStart();
          setTimeout(onDone, time);
        } else {
          view.transition(time, onStart, onDone);
        }
        return;
      }
      window.requestAnimationFrame(() => {
        const [prevAdds, prevRemoves] = dom_default.getSticky(el, "classes", [[], []]);
        const keepAdds = adds.filter(
          (name) => prevAdds.indexOf(name) < 0 && !el.classList.contains(name)
        );
        const keepRemoves = removes.filter(
          (name) => prevRemoves.indexOf(name) < 0 && el.classList.contains(name)
        );
        const newAdds = prevAdds.filter((name) => removes.indexOf(name) < 0).concat(keepAdds);
        const newRemoves = prevRemoves.filter((name) => adds.indexOf(name) < 0).concat(keepRemoves);
        dom_default.putSticky(el, "classes", (currentEl) => {
          currentEl.classList.remove(...newRemoves);
          currentEl.classList.add(...newAdds);
          return [newAdds, newRemoves];
        });
      });
    },
    setOrRemoveAttrs(el, sets, removes) {
      const [prevSets, prevRemoves] = dom_default.getSticky(el, "attrs", [[], []]);
      const alteredAttrs = sets.map(([attr, _val]) => attr).concat(removes);
      const newSets = prevSets.filter(([attr, _val]) => !alteredAttrs.includes(attr)).concat(sets);
      const newRemoves = prevRemoves.filter((attr) => !alteredAttrs.includes(attr)).concat(removes);
      if (sets.some(([attr, val]) => attr === "id" && el.getAttribute("id") !== val)) {
        dom_default.putPrivate(el, "clientsideIdAttribute", true);
      }
      dom_default.putSticky(el, "attrs", (currentEl) => {
        newRemoves.forEach((attr) => currentEl.removeAttribute(attr));
        newSets.forEach(([attr, val]) => currentEl.setAttribute(attr, val));
        return [newSets, newRemoves];
      });
    },
    hasAllClasses(el, classes) {
      return classes.every((name) => el.classList.contains(name));
    },
    isToggledOut(el, outClasses) {
      return !this.isVisible(el) || this.hasAllClasses(el, outClasses);
    },
    filterToEls(liveSocket, sourceEl, { to }) {
      const defaultQuery = () => {
        if (typeof to === "string") {
          return document.querySelectorAll(to);
        } else if (to.closest) {
          const toEl = sourceEl.closest(to.closest);
          return toEl ? [toEl] : [];
        } else if (to.inner) {
          return sourceEl.querySelectorAll(to.inner);
        }
      };
      return to ? liveSocket.jsQuerySelectorAll(sourceEl, to, defaultQuery) : [sourceEl];
    },
    defaultDisplay(el) {
      return { tr: "table-row", td: "table-cell" }[el.tagName.toLowerCase()] || "block";
    },
    transitionClasses(val) {
      if (!val) {
        return null;
      }
      let [trans, tStart, tEnd] = Array.isArray(val) ? val : [val.split(" "), [], []];
      trans = Array.isArray(trans) ? trans : trans.split(" ");
      tStart = Array.isArray(tStart) ? tStart : tStart.split(" ");
      tEnd = Array.isArray(tEnd) ? tEnd : tEnd.split(" ");
      return [trans, tStart, tEnd];
    }
  };
  var js_default = JS;

  // js/phoenix_live_view/js_commands.ts
  var js_commands_default = (liveSocket, eventType) => {
    return {
      exec(el, encodedJS) {
        liveSocket.execJS(el, encodedJS, eventType);
      },
      show(el, opts = {}) {
        const owner = liveSocket.owner(el);
        js_default.show(
          eventType,
          owner,
          el,
          opts.display,
          js_default.transitionClasses(opts.transition),
          opts.time,
          opts.blocking
        );
      },
      hide(el, opts = {}) {
        const owner = liveSocket.owner(el);
        js_default.hide(
          eventType,
          owner,
          el,
          null,
          js_default.transitionClasses(opts.transition),
          opts.time,
          opts.blocking
        );
      },
      toggle(el, opts = {}) {
        const owner = liveSocket.owner(el);
        const inTransition = js_default.transitionClasses(opts.in);
        const outTransition = js_default.transitionClasses(opts.out);
        js_default.toggle(
          eventType,
          owner,
          el,
          opts.display,
          inTransition,
          outTransition,
          opts.time,
          opts.blocking
        );
      },
      addClass(el, names, opts = {}) {
        const classNames = Array.isArray(names) ? names : names.split(" ");
        const owner = liveSocket.owner(el);
        js_default.addOrRemoveClasses(
          el,
          classNames,
          [],
          js_default.transitionClasses(opts.transition),
          opts.time,
          owner,
          opts.blocking
        );
      },
      removeClass(el, names, opts = {}) {
        const classNames = Array.isArray(names) ? names : names.split(" ");
        const owner = liveSocket.owner(el);
        js_default.addOrRemoveClasses(
          el,
          [],
          classNames,
          js_default.transitionClasses(opts.transition),
          opts.time,
          owner,
          opts.blocking
        );
      },
      toggleClass(el, names, opts = {}) {
        const classNames = Array.isArray(names) ? names : names.split(" ");
        const owner = liveSocket.owner(el);
        js_default.toggleClasses(
          el,
          classNames,
          js_default.transitionClasses(opts.transition),
          opts.time,
          owner,
          opts.blocking
        );
      },
      transition(el, transition, opts = {}) {
        const owner = liveSocket.owner(el);
        js_default.addOrRemoveClasses(
          el,
          [],
          [],
          js_default.transitionClasses(transition),
          opts.time,
          owner,
          opts.blocking
        );
      },
      setAttribute(el, attr, val) {
        js_default.setOrRemoveAttrs(el, [[attr, val]], []);
      },
      removeAttribute(el, attr) {
        js_default.setOrRemoveAttrs(el, [], [attr]);
      },
      toggleAttribute(el, attr, val1, val2) {
        js_default.toggleAttr(el, attr, val1, val2);
      },
      push(el, type, opts = {}) {
        liveSocket.withinOwners(el, (view) => {
          const _a = opts, { value } = _a, rest = __objRest(_a, ["value"]);
          const data = value || {};
          let e = new CustomEvent("phx:exec", { detail: { sourceElement: el } });
          js_default.exec(e, eventType, type, view, el, ["push", __spreadValues({ data }, rest)]);
        });
      },
      navigate(href, opts = {}) {
        ensureSameOrigin(href, "navigate");
        const customEvent = new CustomEvent("phx:exec");
        liveSocket.historyRedirect(
          customEvent,
          href,
          opts.replace ? "replace" : "push",
          null,
          null
        );
      },
      patch(href, opts = {}) {
        ensureSameOrigin(href, "patch");
        const customEvent = new CustomEvent("phx:exec");
        liveSocket.pushHistoryPatch(
          customEvent,
          href,
          opts.replace ? "replace" : "push",
          null
        );
      },
      ignoreAttributes(el, attrs) {
        js_default.ignoreAttrs(el, Array.isArray(attrs) ? attrs : [attrs]);
      }
    };
  };

  // js/phoenix_live_view/view_hook.ts
  var HOOK_ID = "hookId";
  var DEAD_HOOK = "deadHook";
  var viewHookID = 1;
  var ViewHook = class _ViewHook {
    get liveSocket() {
      return this.__liveSocket();
    }
    /** @internal */
    static makeID() {
      return viewHookID++;
    }
    /** @internal */
    static elementID(el) {
      return dom_default.private(el, HOOK_ID);
    }
    /** @internal */
    static deadHook(el) {
      return dom_default.private(el, DEAD_HOOK) === true;
    }
    /** @internal */
    constructor(view, el, callbacks) {
      this.el = el;
      this.__attachView(view);
      this.__listeners = /* @__PURE__ */ new Set();
      this.__isDisconnected = false;
      dom_default.putPrivate(this.el, HOOK_ID, _ViewHook.makeID());
      if (view && view.isDead) {
        dom_default.putPrivate(this.el, DEAD_HOOK, true);
      }
      if (callbacks) {
        const protectedProps = /* @__PURE__ */ new Set([
          "el",
          "liveSocket",
          "__view",
          "__listeners",
          "__isDisconnected",
          "constructor",
          // Standard object properties
          // Core ViewHook API methods
          "js",
          "pushEvent",
          "pushEventTo",
          "handleEvent",
          "removeHandleEvent",
          "upload",
          "uploadTo",
          // Internal lifecycle callers
          "__mounted",
          "__updated",
          "__beforeUpdate",
          "__destroyed",
          "__reconnected",
          "__disconnected",
          "__cleanup__"
        ]);
        for (const key in callbacks) {
          if (Object.prototype.hasOwnProperty.call(callbacks, key)) {
            this[key] = callbacks[key];
            if (protectedProps.has(key)) {
              console.warn(
                `Hook object for element #${el.id} overwrites core property '${key}'!`
              );
            }
          }
        }
        const lifecycleMethods = [
          "mounted",
          "beforeUpdate",
          "updated",
          "destroyed",
          "disconnected",
          "reconnected"
        ];
        lifecycleMethods.forEach((methodName) => {
          if (callbacks[methodName] && typeof callbacks[methodName] === "function") {
            this[methodName] = callbacks[methodName];
          }
        });
      }
    }
    /** @internal */
    __attachView(view) {
      if (view) {
        this.__view = () => view;
        this.__liveSocket = () => view.liveSocket;
      } else {
        this.__view = () => {
          throw new Error(
            `hook not yet attached to a live view: ${this.el.outerHTML}`
          );
        };
        this.__liveSocket = () => {
          throw new Error(
            `hook not yet attached to a live view: ${this.el.outerHTML}`
          );
        };
      }
    }
    // Default lifecycle methods
    mounted() {
    }
    beforeUpdate(_toEl) {
    }
    updated() {
    }
    destroyed() {
    }
    disconnected() {
    }
    reconnected() {
    }
    // Internal lifecycle callers - called by the View
    /** @internal */
    __mounted() {
      this.mounted();
    }
    /** @internal */
    __updated() {
      this.updated();
    }
    /** @internal */
    __beforeUpdate(toEl) {
      this.beforeUpdate(toEl);
    }
    /** @internal */
    __destroyed() {
      this.destroyed();
      dom_default.deletePrivate(this.el, HOOK_ID);
    }
    /** @internal */
    __reconnected() {
      if (this.__isDisconnected) {
        this.__isDisconnected = false;
        this.reconnected();
      }
    }
    /** @internal */
    __disconnected() {
      if (!this.__isDisconnected) {
        this.__isDisconnected = true;
        this.disconnected();
      }
    }
    js() {
      return __spreadProps(__spreadValues({}, js_commands_default(this.__view().liveSocket, "hook")), {
        exec: (encodedJS) => {
          this.__view().liveSocket.execJS(this.el, encodedJS, "hook");
        }
      });
    }
    pushEvent(event, payload, onReply) {
      const promise = this.__view().pushHookEvent(
        this.el,
        null,
        event,
        payload || {}
      );
      if (onReply === void 0) {
        return promise.then(({ reply }) => reply);
      }
      promise.then(
        ({ reply, ref }) => onReply(reply, ref),
        () => {
        }
      );
    }
    pushEventTo(selectorOrTarget, event, payload, onReply) {
      if (onReply === void 0) {
        const targetPair = [];
        this.__view().withinTargets(
          selectorOrTarget,
          (view, targetCtx) => {
            targetPair.push({ view, targetCtx });
          }
        );
        const promises = targetPair.map(({ view, targetCtx }) => {
          return view.pushHookEvent(
            this.el,
            targetCtx,
            event,
            payload || {}
          );
        });
        return Promise.allSettled(promises);
      }
      this.__view().withinTargets(
        selectorOrTarget,
        (view, targetCtx) => {
          view.pushHookEvent(this.el, targetCtx, event, payload || {}).then(
            ({ reply, ref }) => onReply(reply, ref),
            () => {
            }
          );
        }
      );
    }
    handleEvent(event, callback) {
      const callbackRef = {
        event,
        callback: (customEvent) => callback(customEvent.detail)
      };
      window.addEventListener(
        `phx:${event}`,
        callbackRef.callback
      );
      this.__listeners.add(callbackRef);
      return callbackRef;
    }
    removeHandleEvent(ref) {
      window.removeEventListener(
        `phx:${ref.event}`,
        ref.callback
      );
      this.__listeners.delete(ref);
    }
    upload(name, files) {
      return this.__view().dispatchUploads(null, name, files);
    }
    uploadTo(selectorOrTarget, name, files) {
      return this.__view().withinTargets(
        selectorOrTarget,
        (view, targetCtx) => {
          view.dispatchUploads(targetCtx, name, files);
        }
      );
    }
    /** @internal */
    __cleanup__() {
      this.__listeners.forEach(
        (callbackRef) => this.removeHandleEvent(callbackRef)
      );
    }
  };

  // js/phoenix_live_view/view.ts
  var prependFormDataKey = (key, prefix) => {
    const isArray = key.endsWith("[]");
    let baseKey = isArray ? key.slice(0, -2) : key;
    baseKey = baseKey.replace(/([^\[\]]+)(\]?$)/, `${prefix}$1$2`);
    if (isArray) {
      baseKey += "[]";
    }
    return baseKey;
  };
  var View = class _View {
    constructor(el, liveSocket, parentView, flash = null, liveReferer = null) {
      /** Live components removed by a diff, until cids_will_destroy replies. */
      this.pendingRemoval = /* @__PURE__ */ new Map();
      this.rendered = null;
      this.isDead = false;
      this.liveSocket = liveSocket;
      this.flash = flash;
      this.parent = parentView;
      this.root = parentView ? parentView.root : this;
      this.el = el;
      const boundView = dom_default.private(this.el, "view");
      if (boundView !== void 0 && boundView.isDead !== true) {
        this.logError(
          "view.duplicate-binding",
          `The DOM element for this view has already been bound to a view.

        An element can only ever be associated with a single view!
        Please ensure that you are not trying to initialize multiple LiveSockets on the same page.
        This could happen if you're accidentally trying to render your root layout more than once.
        Ensure that the template set on the LiveView is different than the root layout.
      `,
          { view: boundView },
          { attribution: "app" }
        );
        throw new Error("Cannot bind multiple views to the same DOM element.");
      }
      dom_default.putPrivate(this.el, "view", this);
      this.id = this.el.id;
      this.el.setAttribute(PHX_ROOT_ID, this.root.id);
      this.ref = 0;
      this.lastAckRef = null;
      this.childJoins = 0;
      this.loaderTimer = null;
      this.disconnectedTimer = null;
      this.pendingDiffs = [];
      this.pendingForms = /* @__PURE__ */ new Set();
      this.activeUploaders = /* @__PURE__ */ new Set();
      this.destroyReports = /* @__PURE__ */ new Map();
      this.redirect = false;
      this.href = null;
      this.joinCount = this.parent ? this.parent.joinCount - 1 : 0;
      this.joinAttempts = 0;
      this.joinPending = true;
      this.destroyed = false;
      this.joinCallback = function(onDone) {
        onDone && onDone();
      };
      this.stopCallback = function() {
      };
      this.pendingJoinOps = [];
      this.viewHooks = {};
      this.formSubmits = [];
      this.children = this.parent ? null : {};
      this.root.children[this.id] = {};
      this.formsForRecovery = {};
      this.channel = this.liveSocket.channel(`lv:${this.id}`, () => {
        var _a;
        const url = this.href && resolveURL(this.href);
        return {
          redirect: this.redirect ? url : void 0,
          url: this.redirect ? void 0 : url || void 0,
          params: this.connectParams(liveReferer),
          session: this.getSession(),
          static: this.getStatic(),
          flash: (_a = this.flash) != null ? _a : void 0
        };
      });
      this.portalElementIds = /* @__PURE__ */ new Set();
      this.clone = null;
    }
    static closestView(el) {
      const liveViewEl = el.closest(PHX_VIEW_SELECTOR);
      return liveViewEl ? dom_default.private(liveViewEl, "view") : null;
    }
    setHref(href) {
      this.href = href;
    }
    setRedirect(href) {
      this.redirect = true;
      this.href = href;
    }
    isMain() {
      return this.el.hasAttribute(PHX_MAIN);
    }
    connectParams(liveReferer) {
      const params = this.liveSocket.params(this.el);
      const manifest = dom_default.all(document, `[${this.binding(PHX_TRACK_STATIC)}]`).map(
        (node) => "src" in node && node.src || "href" in node && node.href
      ).filter((url) => typeof url === "string");
      if (manifest.length > 0) {
        params["_track_static"] = manifest;
      }
      params["_mounts"] = this.joinCount;
      params["_mount_attempts"] = this.joinAttempts;
      params["_live_referer"] = liveReferer != null ? liveReferer : void 0;
      this.joinAttempts++;
      return params;
    }
    isConnected() {
      return this.channel.canPush();
    }
    getSession() {
      return this.el.getAttribute(PHX_SESSION);
    }
    getStatic() {
      const val = this.el.getAttribute(PHX_STATIC);
      return val === "" ? null : val;
    }
    destroy(callback = function() {
    }) {
      this.clearPendingRemovals();
      js_default.dropFocus(this);
      this.destroyAllChildren();
      this.destroyPortalElements();
      this.destroyed = true;
      this.activeUploaders.forEach((uploader) => uploader.cancel());
      this.activeUploaders.clear();
      dom_default.deletePrivate(this.el, "view");
      delete this.root.children[this.id];
      if (this.parent) {
        delete this.root.children[this.parent.id][this.id];
      }
      this.loaderTimer != null && clearTimeout(this.loaderTimer);
      const onFinished = () => {
        callback();
        for (const id in this.viewHooks) {
          this.destroyHook(this.viewHooks[id]);
        }
      };
      dom_default.markPhxChildDestroyed(this.el);
      this.log(
        "destroyed",
        () => ["the child has been removed from the parent"],
        {
          code: "view.child-destroyed"
        }
      );
      this.channel.leave().receive("ok", onFinished).receive("error", onFinished).receive("timeout", onFinished);
    }
    setContainerClasses(...classes) {
      this.el.classList.remove(
        PHX_CONNECTED_CLASS,
        PHX_LOADING_CLASS,
        PHX_ERROR_CLASS,
        PHX_CLIENT_ERROR_CLASS,
        PHX_SERVER_ERROR_CLASS
      );
      this.el.classList.add(...classes);
    }
    showLoader(timeout) {
      this.loaderTimer != null && clearTimeout(this.loaderTimer);
      if (timeout) {
        this.loaderTimer = setTimeout(() => this.showLoader(), timeout);
      } else {
        for (const id in this.viewHooks) {
          this.viewHooks[id].__disconnected();
        }
        this.setContainerClasses(PHX_LOADING_CLASS);
      }
    }
    execAll(binding) {
      dom_default.all(
        this.el,
        `[${binding}]`,
        (el) => this.liveSocket.execJS(el, el.getAttribute(binding))
      );
    }
    hideLoader() {
      this.loaderTimer != null && clearTimeout(this.loaderTimer);
      this.disconnectedTimer != null && clearTimeout(this.disconnectedTimer);
      this.disconnectedTimer = null;
      this.setContainerClasses(PHX_CONNECTED_CLASS);
      this.execAll(this.binding("connected"));
    }
    triggerReconnected() {
      for (const id in this.viewHooks) {
        this.viewHooks[id].__reconnected();
      }
    }
    log(kind, msgCallback, diagnostic) {
      this.liveSocket.log(this, kind, msgCallback, diagnostic);
    }
    logError(code, message, metadata, context = { attribution: "unknown" }) {
      var _a;
      logError(code, message, metadata, __spreadValues({
        viewId: (_a = this.id) != null ? _a : this.el.id
      }, context));
    }
    transition(time, onStart, onDone = function() {
    }) {
      this.liveSocket.transition(time, onStart, onDone);
    }
    // calls the callback with the view and target element for the given phxTarget
    // targets can be:
    //  * an element itself, then it is simply passed to liveSocket.owner;
    //  * a CID (Component ID), then we first search the component's element in the DOM
    //  * a selector, then we search the selector in the DOM and call the callback
    //    for each element found with the corresponding owner view
    withinTargets(phxTarget, callback, dom = document) {
      if (phxTarget instanceof HTMLElement || phxTarget instanceof SVGElement) {
        return this.liveSocket.owner(
          phxTarget,
          (view) => callback(view, phxTarget)
        );
      }
      if (isCid(phxTarget)) {
        const target = dom_default.findComponent(this.id, phxTarget, dom);
        if (!target) {
          this.logError(
            "event.missing-component-target",
            `no component found matching phx-target of ${phxTarget}`,
            { target: phxTarget }
          );
        } else {
          callback(
            this,
            typeof phxTarget === "number" ? phxTarget : parseInt(phxTarget)
          );
        }
      } else {
        const targets = Array.from(dom.querySelectorAll(phxTarget));
        if (targets.length === 0) {
          this.logError(
            "event.missing-selector-target",
            `nothing found matching the phx-target selector "${phxTarget}"`,
            { target: phxTarget },
            { attribution: "app" }
          );
        }
        targets.forEach(
          (target) => this.liveSocket.owner(target, (view) => callback(view, target))
        );
      }
    }
    applyDiff(type, rawDiff, callback) {
      const clonedDiff = clone(rawDiff);
      this.log(type, () => ["received diff", clonedDiff], {
        code: `view.diff-${type}`,
        metadata: () => ({ diff: clonedDiff })
      });
      const { diff, reply, events, title } = Rendered.extract(rawDiff);
      const ev = events.reduce(
        (acc, args) => {
          if (args.length === 3 && args[2] == true) {
            acc.pre.push(args.slice(0, -1));
          } else {
            acc.post.push(args);
          }
          return acc;
        },
        { pre: [], post: [] }
      );
      this.liveSocket.dispatchEvents(ev.pre);
      const update = () => {
        callback({ diff, reply, events: ev.post });
        if (typeof title === "string" || type == "mount" && this.isMain()) {
          window.requestAnimationFrame(() => dom_default.putTitle(title));
        }
      };
      if ("onDocumentPatch" in this.liveSocket.domCallbacks) {
        this.liveSocket.triggerDOM("onDocumentPatch", [update]);
      } else {
        update();
      }
    }
    onJoin(resp) {
      const { rendered, container, liveview_version, pid } = resp;
      if (container) {
        const [tag, attrs] = container;
        this.el = dom_default.replaceRootContainer(this.el, tag, attrs);
        dom_default.putPrivate(this.el, "view", this);
      }
      this.childJoins = 0;
      this.joinPending = true;
      this.flash = null;
      if (this.root === this) {
        this.formsForRecovery = this.getFormsForRecovery();
      }
      if (this.isMain()) {
        if (window.history.state === null) {
          browser_default.pushState("replace", {
            type: "patch",
            id: this.id,
            position: this.liveSocket.currentHistoryPosition
          });
        } else {
          browser_default.updateCurrentState((state) => __spreadProps(__spreadValues({}, state), { id: this.id }));
        }
      }
      if (liveview_version !== this.liveSocket.version()) {
        console.warn(
          `LiveView asset version mismatch. JavaScript version ${this.liveSocket.version()} vs. server ${liveview_version}. To avoid issues, please ensure that your assets use the same version as the server.`
        );
      }
      if (pid) {
        this.el.setAttribute(PHX_LV_PID, pid);
      }
      browser_default.dropLocal(
        this.liveSocket.localStorage,
        window.location.pathname,
        CONSECUTIVE_RELOADS
      );
      this.applyDiff("mount", rendered, ({ diff, events }) => {
        this.rendered = new Rendered(
          this.id,
          diff,
          () => this.liveSocket.RenderingBuffer
        );
        const [html, streams] = this.renderContainer(null, "join");
        this.dropPendingRefs();
        this.joinCount++;
        this.joinAttempts = 0;
        this.maybeRecoverForms(html, () => {
          this.onJoinComplete(resp, html, streams, events);
        });
      });
    }
    dropPendingRefs() {
      var _a;
      this.clearPendingRemovals();
      const parked = Array.from(((_a = this.clone) == null ? void 0 : _a.parked.values()) || []);
      this.clone = null;
      this.destroyElements(parked, false);
      dom_default.all(document, `[${PHX_REF_SRC}="${this.refSrc()}"]`, (el) => {
        el.removeAttribute(PHX_REF_LOADING);
        el.removeAttribute(PHX_REF_SRC);
        el.removeAttribute(PHX_REF_LOCK);
      });
    }
    onJoinComplete({ live_patch }, html, streams, events) {
      if (this.joinCount > 1 || this.parent && !this.parent.isJoinPending()) {
        return this.applyJoinPatch(live_patch, html, streams, events);
      }
      const newChildren = dom_default.findPhxChildrenInFragment(html, this.id).filter(
        (toEl) => {
          const fromEl = toEl.id && this.el.querySelector(`[id="${toEl.id}"]`);
          const phxStatic = fromEl && fromEl.getAttribute(PHX_STATIC);
          if (phxStatic) {
            toEl.setAttribute(PHX_STATIC, phxStatic);
          }
          if (fromEl) {
            fromEl.setAttribute(PHX_ROOT_ID, this.root.id);
          }
          return this.joinChild(toEl);
        }
      );
      if (newChildren.length === 0) {
        if (this.parent) {
          this.root.pendingJoinOps.push([
            this,
            () => this.applyJoinPatch(live_patch, html, streams, events)
          ]);
          this.parent.ackJoin(this);
        } else {
          this.onAllChildJoinsComplete();
          this.applyJoinPatch(live_patch, html, streams, events);
        }
      } else {
        this.root.pendingJoinOps.push([
          this,
          () => this.applyJoinPatch(live_patch, html, streams, events)
        ]);
      }
    }
    attachTrueDocEl() {
      const el = dom_default.byId(this.id);
      if (!el) {
        throw new Error("unable to find root element for view");
      }
      this.el = el;
      dom_default.putPrivate(this.el, "view", this);
      this.el.setAttribute(PHX_ROOT_ID, this.root.id);
    }
    // this is invoked for dead and live views, so we must filter by
    // by owner to ensure we aren't duplicating hooks across disconnect
    // and connected states. This also handles cases where hooks exist
    // in a root layout with a LV in the body
    execNewMounted(parent = document) {
      let phxViewportTop = this.binding(PHX_VIEWPORT_TOP);
      let phxViewportBottom = this.binding(PHX_VIEWPORT_BOTTOM);
      this.all(
        parent,
        `[${phxViewportTop}], [${phxViewportBottom}]`,
        (hookEl) => {
          dom_default.maintainPrivateHooks(
            hookEl,
            hookEl,
            phxViewportTop,
            phxViewportBottom
          );
          this.maybeAddNewHook(hookEl);
        }
      );
      this.all(
        parent,
        `[${this.binding(PHX_HOOK)}], [data-phx-${PHX_HOOK}]`,
        (hookEl) => {
          this.maybeAddNewHook(hookEl);
        }
      );
      this.all(parent, `[${this.binding(PHX_MOUNTED)}]`, (el) => {
        this.maybeMounted(el);
      });
    }
    all(parent, selector, callback) {
      dom_default.all(parent, selector, (el) => {
        if (this.ownsElement(el)) {
          callback(el);
        }
      });
    }
    applyJoinPatch(live_patch, html, streams, events) {
      if (this.joinCount > 1) {
        if (this.pendingJoinOps.length) {
          this.pendingJoinOps.forEach((cb) => typeof cb === "function" && cb());
          this.pendingJoinOps = [];
        }
      }
      this.attachTrueDocEl();
      const patch = new DOMPatch(this, this.el, html, streams, null);
      patch.markPrunableContentForRemoval();
      this.performPatch(patch, false, true);
      this.removeUnusedPortals(false);
      this.joinNewChildren();
      this.execNewMounted();
      this.joinPending = false;
      this.liveSocket.dispatchEvents(events);
      this.applyPendingUpdates();
      if (live_patch) {
        const { kind, to } = live_patch;
        this.liveSocket.historyPatch(to, kind);
      }
      this.hideLoader();
      if (this.joinCount > 1) {
        this.triggerReconnected();
      }
      this.stopCallback();
    }
    triggerBeforeUpdateHook(fromEl, toEl) {
      this.liveSocket.triggerDOM("onBeforeElUpdated", [fromEl, toEl]);
      const hook = this.getHook(fromEl);
      const isIgnored = hook && dom_default.isIgnored(fromEl, this.binding(PHX_UPDATE));
      if (hook && !fromEl.isEqualNode(toEl) && !(isIgnored && isEqualObj(fromEl.dataset, toEl.dataset))) {
        hook.__beforeUpdate(toEl);
        return hook;
      }
    }
    maybeMounted(el) {
      const phxMounted = el.getAttribute(this.binding(PHX_MOUNTED));
      const hasBeenInvoked = phxMounted && dom_default.private(el, "mounted");
      if (phxMounted && !hasBeenInvoked) {
        this.liveSocket.execJS(el, phxMounted);
        dom_default.putPrivate(el, "mounted", true);
      }
    }
    maybeAddNewHook(el) {
      const newHook = this.addHook(el);
      if (newHook) {
        newHook.__mounted();
      }
    }
    performPatch(patch, pruneCids, isJoinPatch = false) {
      const removedEls = [];
      let phxChildrenAdded = false;
      const updatedHookIds = /* @__PURE__ */ new Set();
      const newHookIds = /* @__PURE__ */ new Set();
      this.liveSocket.triggerDOM("onPatchStart", [patch.targetContainer]);
      patch.afterAdded((el) => {
        this.liveSocket.triggerDOM("onNodeAdded", [el]);
        const phxViewportTop = this.binding(PHX_VIEWPORT_TOP);
        const phxViewportBottom = this.binding(PHX_VIEWPORT_BOTTOM);
        dom_default.maintainPrivateHooks(el, el, phxViewportTop, phxViewportBottom);
        this.maybeAddNewHook(el);
        if (el.getAttribute) {
          this.maybeMounted(el);
        }
      });
      patch.afterPhxChildAdded((el) => {
        if (dom_default.isPhxSticky(el)) {
          this.liveSocket.joinRootViews();
        } else {
          phxChildrenAdded = true;
        }
      });
      const hookAttr = this.binding(PHX_HOOK);
      const privateHookAttr = `data-phx-${PHX_HOOK}`;
      patch.beforeUpdated((fromEl, toEl) => {
        const hook = this.triggerBeforeUpdateHook(fromEl, toEl);
        if (hook) {
          if (fromEl.hasAttribute(hookAttr) && fromEl.getAttribute(hookAttr) !== toEl.getAttribute(hookAttr)) {
            this.destroyHook(hook);
            if (toEl.getAttribute(hookAttr)) {
              newHookIds.add(toEl.id);
            }
          } else {
            updatedHookIds.add(fromEl.id);
          }
        } else if (toEl.id && toEl.getAttribute && !this.getHook(fromEl)) {
          if (toEl.getAttribute(hookAttr) || toEl.getAttribute(privateHookAttr)) {
            newHookIds.add(toEl.id);
          }
        }
        js_default.onBeforeElUpdated(fromEl, toEl);
      });
      patch.afterUpdated((el) => {
        if (updatedHookIds.has(el.id)) {
          const hook = this.getHook(el);
          hook && hook.__updated();
        } else if (newHookIds.has(el.id)) {
          this.maybeAddNewHook(el);
        }
      });
      patch.afterDiscarded((el) => {
        if (el.nodeType === Node.ELEMENT_NODE) {
          removedEls.push(el);
        }
      });
      patch.afterTransitionsDiscarded(
        (els) => this.afterElementsRemoved(els, pruneCids)
      );
      patch.perform(isJoinPatch);
      this.afterElementsRemoved(removedEls, pruneCids);
      this.liveSocket.triggerDOM("onPatchEnd", [patch.targetContainer]);
      return phxChildrenAdded;
    }
    afterElementsRemoved(elements, pruneCids) {
      const destroyedCIDs = [];
      elements.forEach((parent) => {
        const components = dom_default.all(
          parent,
          `[${PHX_VIEW_REF}="${this.id}"][${PHX_COMPONENT}]`
        );
        const hooks = dom_default.all(
          parent,
          `[${this.binding(PHX_HOOK)}], [data-phx-hook]`
        );
        components.concat(parent).forEach((el) => {
          const cid = this.componentID(el);
          if (isCid(cid) && destroyedCIDs.indexOf(cid) === -1 && el.getAttribute(PHX_VIEW_REF) === this.id) {
            destroyedCIDs.push(cid);
          }
        });
        hooks.concat(parent).forEach((hookEl) => {
          const hook = this.getHook(hookEl);
          hook && this.destroyHook(hook);
        });
      });
      if (pruneCids) {
        this.maybePushComponentsDestroyed(destroyedCIDs);
      }
    }
    joinNewChildren() {
      dom_default.findPhxChildren(document, this.id).forEach((el) => this.joinChild(el));
    }
    maybeRecoverForms(html, callback) {
      var _a;
      const phxChange = this.binding("change");
      const oldForms = this.root.formsForRecovery;
      if (Object.keys(oldForms).length === 0) {
        return callback();
      }
      const template = document.createElement("template");
      template.innerHTML = html;
      if (!template.content.firstElementChild) {
        return callback();
      }
      dom_default.all(template.content, `[${PHX_PORTAL}]`).forEach((portalTemplate) => {
        var _a2;
        if (!(portalTemplate instanceof HTMLTemplateElement)) {
          return;
        }
        (_a2 = template.content.firstElementChild) == null ? void 0 : _a2.appendChild(
          portalTemplate.content.firstElementChild
        );
      });
      const rootEl = template.content.firstElementChild;
      rootEl.id = this.id;
      rootEl.setAttribute(PHX_ROOT_ID, this.root.id);
      rootEl.setAttribute(PHX_SESSION, this.getSession());
      rootEl.setAttribute(PHX_STATIC, (_a = this.getStatic()) != null ? _a : "");
      this.parent && rootEl.setAttribute(PHX_PARENT_ID, this.parent.id);
      dom_default.putPrivate(rootEl, "view", this);
      const formsToRecover = (
        // we go over all forms in the new DOM; because this is only the HTML for the current
        // view, we can be sure that all forms are owned by this view:
        dom_default.all(template.content, "form").filter((newForm) => newForm.id && oldForms[newForm.id]).filter((newForm) => !this.pendingForms.has(newForm.id)).filter(
          (newForm) => oldForms[newForm.id].getAttribute(phxChange) === newForm.getAttribute(phxChange)
        ).map((newForm) => {
          return [oldForms[newForm.id], newForm];
        })
      );
      if (formsToRecover.length === 0) {
        return callback();
      }
      let formsRecovered = 0;
      formsToRecover.forEach(([oldForm, newForm]) => {
        this.pendingForms.add(newForm.id);
        this.pushFormRecovery(
          oldForm,
          newForm,
          template.content.firstElementChild,
          () => {
            this.pendingForms.delete(newForm.id);
            formsRecovered++;
            if (formsRecovered === formsToRecover.length) {
              callback();
            }
          }
        );
      });
    }
    getChildById(id) {
      return this.root.children[this.id][id];
    }
    getDescendentByEl(el) {
      var _a;
      if (el.id === this.id) {
        return this;
      } else {
        return this.children && ((_a = this.children[el.getAttribute(PHX_PARENT_ID)]) == null ? void 0 : _a[el.id]);
      }
    }
    destroyDescendent(id) {
      for (const parentId in this.root.children) {
        for (const childId in this.root.children[parentId]) {
          if (childId === id) {
            return this.root.children[parentId][childId].destroy();
          }
        }
      }
    }
    joinChild(el) {
      const child = this.getChildById(el.id);
      if (!child) {
        const view = new _View(el, this.liveSocket, this);
        this.root.children[this.id][view.id] = view;
        view.join();
        this.childJoins++;
        return true;
      }
    }
    isJoinPending() {
      return this.joinPending;
    }
    ackJoin(_child) {
      this.childJoins--;
      if (this.childJoins === 0) {
        if (this.parent) {
          this.parent.ackJoin(this);
        } else {
          this.onAllChildJoinsComplete();
        }
      }
    }
    onAllChildJoinsComplete() {
      this.pendingForms.clear();
      this.formsForRecovery = {};
      this.joinCallback(() => {
        this.pendingJoinOps.forEach(([view, op]) => {
          if (!view.isDestroyed()) {
            op();
          }
        });
        this.pendingJoinOps = [];
      });
    }
    update(diff, events, { isPending = false, deferEvents = false } = {}) {
      if (this.isJoinPending() || this.liveSocket.hasPendingLink() && this.root.isMain()) {
        if (!isPending) {
          this.pendingDiffs.push({ diff, events, joinCount: this.joinCount });
        }
        return false;
      }
      this.rendered.mergeDiff(diff);
      let phxChildrenAdded = false;
      if (!this.clone && (this.hasLocks() || this.pendingRemoval.size && this.rendered.componentCIDs(diff).some(
        (cid) => this.pendingRemoval.has(cid)
      )))
        this.clone = new ViewClone(this);
      if (this.clone && (this.clone.needsPatch || !isEmpty(diff))) {
        if (!isEmpty(diff)) {
          this.patchClone(this.clone, diff);
          this.resetHiddenComponents(diff);
        }
        if (this.patchFromClone())
          this.joinNewChildren();
        if (!deferEvents)
          this.liveSocket.dispatchEvents(events);
        return true;
      }
      const componentOnly = this.rendered.isComponentOnlyDiff(diff);
      const changedCIDs = new Set(this.rendered.componentCIDs(diff));
      const places = new ComponentPlaces(this, null, changedCIDs);
      if (componentOnly) {
        this.liveSocket.time("component patch complete", () => {
          const parentCids = dom_default.findExistingParentCIDs(
            this.id,
            this.rendered.componentCIDs(diff)
          );
          parentCids.forEach((parentCID) => {
            if (!isEmpty(this.rendered.getComponent(diff, parentCID)) && dom_default.findComponent(this.id, parentCID) && this.componentPatch(parentCID, places)) {
              phxChildrenAdded = true;
            }
          });
        });
      } else if (!isEmpty(diff)) {
        this.liveSocket.time("full patch complete", () => {
          const [html, streams] = this.renderContainer(diff, "update");
          const patch = new DOMPatch(this, this.el, html, streams, null, {
            places
          });
          phxChildrenAdded = this.performPatch(patch, true);
        });
      }
      const discarded = places.finish();
      const delayed = [], immediate = [];
      for (const el of discarded)
        (this.canWait(el, null) ? delayed : immediate).push(el);
      this.indexComponents(delayed, this.pendingRemoval);
      this.maybePushComponentsDestroyed(this.componentIDsIn(delayed));
      this.destroyElements(immediate);
      this.removeUnusedPortals(true);
      this.resetHiddenComponents(diff);
      if (!deferEvents)
        this.liveSocket.dispatchEvents(events);
      if (phxChildrenAdded) {
        this.joinNewChildren();
      }
      return true;
    }
    hasLocks() {
      const selector = `[${PHX_REF_LOCK}]`;
      return dom_default.all(document, selector).some(
        (el) => el !== this.el && this.ownsElement(el)
      ) || this.parkedElements(selector, true).length > 0;
    }
    // Ref releases also reach pending removals. CID liveness deliberately
    // excludes them, otherwise they could keep themselves alive forever.
    parkedElements(selector, includePending = false) {
      var _a;
      const roots = Array.from(((_a = this.clone) == null ? void 0 : _a.parked.values()) || []);
      if (includePending)
        roots.push(...this.pendingRemoval.values());
      return roots.flatMap(
        (el) => (el.matches(selector) ? [el] : []).concat(dom_default.all(el, selector))
      );
    }
    // Apply a diff to the copy, as if nothing was locked.
    patchClone(clone2, diff) {
      clone2.startUpdate();
      const removed = [];
      const componentOnly = this.rendered.isComponentOnlyDiff(diff);
      const changedCIDs = new Set(this.rendered.componentCIDs(diff));
      const places = new ComponentPlaces(this, clone2, changedCIDs);
      const perform = (html, streams, cid) => {
        const patch = new DOMPatch(this, clone2.el, html, streams, cid, {
          clone: clone2,
          places
        });
        patch.afterDiscarded((el) => el instanceof Element && removed.push(el));
        patch.perform(false);
      };
      if (componentOnly) {
        dom_default.findExistingParentCIDs(
          this.id,
          this.rendered.componentCIDs(diff),
          clone2.roots()
        ).forEach((cid) => {
          if (isEmpty(this.rendered.getComponent(diff, cid)))
            return;
          const { buffer, streams } = this.rendered.componentToString(cid);
          perform(buffer, streams, cid);
        });
      } else {
        const [html, streams] = this.renderContainer(diff, "update");
        perform(html, streams, null);
      }
      if (componentOnly)
        this.patchWaiting(diff, places, clone2);
      const discarded = places.finish();
      this.indexComponents(
        discarded.filter((el) => this.canWait(el, clone2)),
        clone2.pendingRemoval
      );
      removed.push(...discarded);
      const cids = this.componentIDsIn(removed);
      cids.filter((cid) => !clone2.findComponent(cid)).forEach((cid) => this.rendered.resetRender(cid));
      this.maybePushComponentsDestroyed(
        cids.filter((cid) => !clone2.pendingRemoval.has(cid))
      );
    }
    // Patch the page from the copy, except for locked elements.
    patchFromClone() {
      const clone2 = this.clone;
      clone2.needsPatch = false;
      this.pendingRemoval.forEach((el, cid) => {
        if (!clone2.findComponent(cid))
          return;
        this.pendingRemoval.delete(cid);
        clone2.parked.set(ViewClone.keyOf(el), el);
      });
      const patch = new DOMPatch(this, this.el, clone2.el, /* @__PURE__ */ new Set(), null, {
        isFromClone: true
      });
      const phxChildrenAdded = this.performPatch(patch, true);
      const isLocked = this.hasLocks();
      clone2.parked.forEach(
        (el, key) => el.isConnected && clone2.parked.delete(key)
      );
      clone2.separateParkedComponents();
      const unused = Array.from(clone2.parked).filter(
        ([, el]) => !isLocked || !clone2.has(el)
      );
      if (unused.length) {
        unused.forEach(([key]) => clone2.parked.delete(key));
        const els = unused.map(([, el]) => el);
        this.destroyElements(els.filter((el) => !clone2.holdRemoved(el)));
      }
      const waiting = /* @__PURE__ */ new Set([
        ...clone2.pendingRemoval.keys(),
        ...this.pendingRemoval.keys()
      ]);
      this.maybePushComponentsDestroyed(
        [...waiting].filter((cid) => !this.destroyReports.has(cid))
      );
      this.removeUnusedPortals(true);
      if (!isLocked && clone2.pendingRemoval.size === 0)
        this.clone = null;
      return phxChildrenAdded;
    }
    componentIDsIn(elements) {
      const selector = `[${PHX_VIEW_REF}="${this.id}"][${PHX_COMPONENT}]`;
      const cids = elements.flatMap(
        (el) => [el, ...dom_default.all(el, selector)].filter((el2) => el2.matches(selector)).map((el2) => this.componentID(el2))
      );
      return Array.from(new Set(cids)).filter((cid) => isCid(cid));
    }
    renderContainer(diff, kind) {
      return this.liveSocket.time(`toString diff (${kind})`, () => {
        const tag = this.el.tagName;
        const cids = diff ? this.rendered.componentCIDs(diff) : null;
        const { buffer: html, streams } = this.rendered.toString(cids);
        return [`<${tag}>${html}</${tag}>`, streams];
      });
    }
    componentPatch(cid, places) {
      const { buffer: html, streams } = this.rendered.componentToString(cid);
      const patch = new DOMPatch(this, this.el, html, streams, cid, { places });
      return this.performPatch(patch, true);
    }
    // Components that are not on the page were not rendered with their changes.
    // They must be rendered completely when they are added.
    resetHiddenComponents(diff) {
      var _a;
      const cids = this.rendered.componentCIDs(diff);
      if (cids.length < 2) {
        if (cids.length && !this.hasComponent(cids[0]))
          this.rendered.resetRender(cids[0]);
        return;
      }
      const selector = `[${PHX_VIEW_REF}="${this.id}"][${PHX_COMPONENT}]`;
      const visible = new Set(
        [
          ...dom_default.all(document, selector),
          ...((_a = this.clone) == null ? void 0 : _a.all(selector)) || [],
          ...this.parkedElements(selector)
        ].map((el) => this.componentID(el))
      );
      for (const cid of cids)
        if (!visible.has(cid))
          this.rendered.resetRender(cid);
    }
    // Remove the content of portals whose template is not on the page anymore.
    removeUnusedPortals(pruneCids) {
      var _a;
      const templates = new Set(
        [document, ...((_a = this.clone) == null ? void 0 : _a.parked.values()) || []].flatMap(
          (root) => dom_default.all(root, `template[${PHX_PORTAL}]`).map(({ id }) => id)
        )
      );
      this.portalElementIds.forEach((id) => {
        const el = document.getElementById(id);
        const templateId = el == null ? void 0 : el.getAttribute(PHX_TELEPORTED_SRC);
        if (!templateId || templates.has(templateId))
          return;
        el.remove();
        this.dropPortalElementId(id);
        this.destroyElements([el], pruneCids);
      });
    }
    destroyElements(els, pruneCids = true) {
      els.forEach(
        (el) => [el, ...dom_default.all(el, "*")].forEach((child) => {
          if (dom_default.isPhxChild(child) || dom_default.isPhxSticky(child)) {
            this.liveSocket.destroyViewByEl(child);
          }
        })
      );
      this.afterElementsRemoved(els, pruneCids);
    }
    getHook(el) {
      return this.viewHooks[ViewHook.elementID(el)];
    }
    addHook(el) {
      const hookElId = ViewHook.elementID(el);
      if (el.getAttribute && !this.ownsElement(el)) {
        return;
      }
      if (hookElId && !this.viewHooks[hookElId]) {
        if (ViewHook.deadHook(el)) {
          return;
        }
        const hook = dom_default.getCustomElHook(el) || this.logError(
          "hook.custom-element-missing-hook",
          `no hook found for custom element: ${el.id}`,
          { el },
          { attribution: "app" }
        );
        this.viewHooks[hookElId] = hook;
        hook.__attachView(this);
        return hook;
      } else if (hookElId || !el.getAttribute) {
        return;
      } else {
        const hookName = el.getAttribute(`data-phx-${PHX_HOOK}`) || el.getAttribute(this.binding(PHX_HOOK));
        if (!hookName) {
          return;
        }
        const hookDefinition = this.liveSocket.getHookDefinition(hookName);
        if (hookDefinition) {
          if (!el.id) {
            this.logError(
              "hook.missing-id",
              `no DOM ID for hook "${hookName}". Hooks require a unique ID on each element.`,
              { el, hookName },
              { attribution: "app" }
            );
            return;
          }
          let hookInstance;
          try {
            if (typeof hookDefinition === "function" && hookDefinition.prototype instanceof ViewHook) {
              hookInstance = new hookDefinition(this, el);
            } else if (typeof hookDefinition === "object" && hookDefinition !== null) {
              hookInstance = new ViewHook(this, el, hookDefinition);
            } else {
              this.logError(
                "hook.invalid-definition",
                `Invalid hook definition for "${hookName}". Expected a class extending ViewHook or an object definition.`,
                { el, hookName },
                { attribution: "app" }
              );
              return;
            }
          } catch (e) {
            const errorMessage = e instanceof Error ? e.message : String(e);
            this.logError(
              "hook.creation-failed",
              `Failed to create hook "${hookName}": ${errorMessage}`,
              { el, hookName, error: e },
              { attribution: "app" }
            );
            return;
          }
          this.viewHooks[ViewHook.elementID(hookInstance.el)] = hookInstance;
          return hookInstance;
        } else if (hookName !== null) {
          this.logError(
            "hook.unknown",
            `unknown hook found for "${hookName}"`,
            {
              el,
              hookName
            },
            { attribution: "app" }
          );
        }
      }
    }
    destroyHook(hook) {
      const hookId = ViewHook.elementID(hook.el);
      hook.__destroyed();
      hook.__cleanup__();
      delete this.viewHooks[hookId];
    }
    applyPendingUpdates() {
      this.pendingDiffs = this.pendingDiffs.filter(
        ({ diff, events, joinCount }) => {
          if (joinCount !== this.joinCount) {
            this.log(
              "update",
              () => ["discarded diff from previous join", diff],
              {
                code: "view.stale-diff-discarded",
                metadata: () => ({ joinCount, currentJoinCount: this.joinCount })
              }
            );
            return false;
          }
          return !this.update(diff, events, { isPending: true });
        }
      );
      this.eachChild((child) => child.applyPendingUpdates());
    }
    eachChild(callback) {
      const children = this.root.children[this.id] || {};
      for (const id in children) {
        callback(this.getChildById(id));
      }
    }
    onChannel(event, cb) {
      this.liveSocket.onChannel(this.channel, event, (resp) => {
        if (this.isJoinPending() && !["redirect", "live_redirect"].includes(event)) {
          if (this.joinCount > 1) {
            this.pendingJoinOps.push(() => cb(resp));
          } else {
            this.root.pendingJoinOps.push([this, () => cb(resp)]);
          }
        } else {
          this.liveSocket.requestDOMUpdate(() => cb(resp));
        }
      });
    }
    bindChannel() {
      this.liveSocket.onChannel(this.channel, "diff", (rawDiff) => {
        this.liveSocket.requestDOMUpdate(() => {
          this.applyDiff(
            "update",
            rawDiff,
            ({ diff, events }) => this.update(diff, events)
          );
        });
      });
      this.onChannel(
        "redirect",
        ({ to, flash }) => this.onRedirect({ to, flash })
      );
      this.onChannel("live_patch", (redir) => this.onLivePatch(redir));
      this.onChannel("live_redirect", (redir) => this.onLiveRedirect(redir));
      this.channel.onError((reason) => this.onError(reason));
      this.channel.onClose((reason) => this.onClose(reason));
    }
    destroyAllChildren() {
      this.eachChild((child) => child.destroy());
    }
    onLiveRedirect(redir) {
      const { to, kind, flash } = redir;
      const url = resolveURL(to);
      const e = new CustomEvent("phx:server-navigate", {
        detail: { to, kind, flash }
      });
      this.liveSocket.historyRedirect(e, url, kind, flash);
    }
    onLivePatch(redir) {
      const { to, kind } = redir;
      this.href = resolveURL(to);
      this.liveSocket.historyPatch(to, kind);
    }
    onRedirect({
      to,
      flash,
      reloadToken
    }) {
      this.liveSocket.redirect(to, flash != null ? flash : null, reloadToken != null ? reloadToken : null);
    }
    isDestroyed() {
      return this.destroyed;
    }
    joinDead() {
      this.isDead = true;
    }
    join(callback) {
      this.showLoader(this.liveSocket.loaderTimeout);
      this.bindChannel();
      if (this.isMain()) {
        this.stopCallback = this.liveSocket.withPageLoading({
          to: this.href,
          kind: "initial"
        });
      }
      this.joinCallback = (onDone) => {
        onDone = onDone || function() {
        };
        callback ? callback(this.joinCount, onDone) : onDone();
      };
      this.wrapPush(() => this.channel.join(), {
        ok: (resp) => this.liveSocket.requestDOMUpdate(() => this.onJoin(resp)),
        error: (error) => this.onJoinError(error),
        timeout: () => this.onJoinError({ reason: "timeout" })
      });
    }
    onJoinError(resp) {
      if (resp.events) {
        this.liveSocket.dispatchEvents(resp.events);
      }
      if (resp.reason === "reload") {
        this.log(
          "error",
          () => [
            `failed mount with ${resp.status}. Falling back to page reload`,
            resp
          ],
          {
            code: "view.mount-reload",
            level: "error",
            metadata: () => ({ status: resp.status }),
            context: { attribution: "app" }
          }
        );
        this.onRedirect({
          to: this.liveSocket.main.href,
          reloadToken: resp.token
        });
        return;
      } else if (resp.reason === "unauthorized" || resp.reason === "stale") {
        this.log(
          "error",
          () => [
            "unauthorized live_redirect. Falling back to page request",
            resp
          ],
          {
            code: "view.unauthorized-live-redirect",
            level: "error",
            metadata: () => ({ reason: resp.reason }),
            context: { attribution: "app" }
          }
        );
        this.onRedirect({ to: this.liveSocket.main.href, flash: this.flash });
        return;
      }
      if (resp.redirect || resp.live_redirect) {
        this.joinPending = false;
        this.channel.leave();
      }
      if (resp.redirect) {
        return this.onRedirect(resp.redirect);
      }
      if (resp.live_redirect) {
        return this.onLiveRedirect(resp.live_redirect);
      }
      const timedOut = resp.reason === "timeout";
      const attribution = timedOut || resp.source === "transport" ? "network" : "app";
      this.log(
        "error",
        () => [timedOut ? "join timed out" : "unable to join", resp],
        {
          code: timedOut ? "view.join-timeout" : "view.join-failed",
          level: "error",
          metadata: () => timedOut ? { error: resp } : { response: resp },
          context: { attribution }
        }
      );
      if (this.isMain()) {
        this.displayError(
          [PHX_LOADING_CLASS, PHX_ERROR_CLASS, PHX_SERVER_ERROR_CLASS],
          { unstructuredError: resp, errorKind: "server" }
        );
        if (this.liveSocket.isConnected()) {
          this.liveSocket.reloadWithJitter(this);
        }
      } else {
        if (this.joinAttempts >= MAX_CHILD_JOIN_ATTEMPTS) {
          this.root.displayError(
            [PHX_LOADING_CLASS, PHX_ERROR_CLASS, PHX_SERVER_ERROR_CLASS],
            { unstructuredError: resp, errorKind: "server" }
          );
          this.log(
            "error",
            () => [
              `giving up trying to mount after ${MAX_CHILD_JOIN_ATTEMPTS} tries`,
              resp
            ],
            {
              code: "view.mount-attempts-exhausted",
              level: "error",
              metadata: () => ({
                attempts: MAX_CHILD_JOIN_ATTEMPTS,
                response: resp
              })
            }
          );
          this.destroy();
          return;
        }
        const trueChildEl = dom_default.byId(this.el.id);
        if (trueChildEl) {
          dom_default.mergeAttrs(trueChildEl, this.el);
          this.displayError(
            [PHX_LOADING_CLASS, PHX_ERROR_CLASS, PHX_SERVER_ERROR_CLASS],
            { unstructuredError: resp, errorKind: "server" }
          );
          this.el = trueChildEl;
        } else {
          this.destroy();
        }
      }
    }
    onClose(reason) {
      this.clearPendingRemovals();
      if (this.isDestroyed()) {
        return;
      }
      if (this.isMain() && this.liveSocket.hasPendingLink() && reason !== "leave") {
        return this.liveSocket.reloadWithJitter(this);
      }
      this.destroyAllChildren();
      this.liveSocket.dropActiveElement(this);
      if (this.liveSocket.isUnloaded()) {
        this.showLoader(BEFORE_UNLOAD_LOADER_TIMEOUT);
      }
    }
    onError(reason) {
      this.onClose(reason);
      if (this.liveSocket.isConnected()) {
        this.log("error", () => ["view crashed", reason], {
          code: "view.crashed",
          level: "error",
          metadata: () => ({ reason }),
          context: { attribution: "app" }
        });
      }
      if (!this.liveSocket.isUnloaded()) {
        if (this.liveSocket.isConnected()) {
          this.displayError(
            [PHX_LOADING_CLASS, PHX_ERROR_CLASS, PHX_SERVER_ERROR_CLASS],
            { unstructuredError: reason, errorKind: "server" }
          );
        } else {
          this.displayError(
            [PHX_LOADING_CLASS, PHX_ERROR_CLASS, PHX_CLIENT_ERROR_CLASS],
            { unstructuredError: reason, errorKind: "client" }
          );
        }
      }
    }
    displayError(classes, details = {}) {
      if (this.isMain()) {
        dom_default.dispatchEvent(window, "phx:page-loading-start", {
          detail: __spreadValues({ to: this.href, kind: "error" }, details)
        });
      }
      this.showLoader();
      this.setContainerClasses(...classes);
      this.delayedDisconnected();
    }
    delayedDisconnected() {
      if (this.disconnectedTimer != null) {
        return;
      }
      this.disconnectedTimer = setTimeout(() => {
        this.disconnectedTimer = null;
        this.execAll(this.binding("disconnected"));
      }, this.liveSocket.disconnectedTimeout);
    }
    wrapPush(callerPush, receives) {
      const latency = this.liveSocket.getLatencySim();
      const withLatency = latency ? (cb) => setTimeout(() => !this.isDestroyed() && cb(), latency) : (cb) => !this.isDestroyed() && cb();
      withLatency(() => {
        callerPush().receive(
          "ok",
          (resp) => withLatency(() => receives.ok && receives.ok(resp))
        ).receive(
          "error",
          (reason) => withLatency(() => receives.error && receives.error(reason))
        ).receive(
          "timeout",
          () => withLatency(() => receives.timeout && receives.timeout())
        );
      });
    }
    pushWithReply(refGenerator, event, payload) {
      if (!this.isConnected()) {
        return Promise.resolve({
          type: "error",
          error: "no connection",
          context: { attribution: "network" }
        });
      }
      const [ref, [el], opts] = refGenerator ? refGenerator({ payload }) : [null, [], {}];
      const oldJoinCount = this.joinCount;
      let onLoadingDone = function() {
      };
      if (opts.page_loading) {
        onLoadingDone = this.liveSocket.withPageLoading({
          kind: "element",
          target: el
        });
      }
      if (typeof payload.cid !== "number") {
        delete payload.cid;
      }
      return new Promise((resolve) => {
        this.wrapPush(() => this.channel.push(event, payload, PUSH_TIMEOUT), {
          ok: (resp) => {
            if (ref !== null) {
              this.lastAckRef = ref;
            }
            const finish = (hookReply) => {
              if (resp.redirect) {
                this.onRedirect(resp.redirect);
              }
              if (resp.live_patch) {
                this.onLivePatch(resp.live_patch);
              }
              if (resp.live_redirect) {
                this.onLiveRedirect(resp.live_redirect);
              }
              onLoadingDone();
              resolve({ type: "ok", resp, reply: hookReply, ref });
            };
            if (resp.diff) {
              this.liveSocket.requestDOMUpdate(() => {
                this.applyDiff("update", resp.diff, ({ diff, reply, events }) => {
                  if (ref !== null) {
                    let applied = false;
                    this.undoRefs(ref, payload.event, null, () => {
                      applied = this.update(diff, events, { deferEvents: true });
                    });
                    if (applied)
                      this.liveSocket.dispatchEvents(events);
                  } else {
                    this.update(diff, events);
                  }
                  finish(reply);
                });
              });
            } else {
              if (ref !== null) {
                this.undoRefs(ref, payload.event);
              }
              finish(null);
            }
          },
          error: (reason) => {
            onLoadingDone();
            resolve({
              type: "error",
              error: `failed with reason: ${JSON.stringify(reason)}`,
              context: {
                attribution: "app"
              }
            });
          },
          timeout: () => {
            onLoadingDone();
            resolve({
              type: "error",
              error: "push timeout",
              context: { attribution: "network" }
            });
            if (this.joinCount === oldJoinCount) {
              this.liveSocket.reloadWithJitter(this, () => {
                this.log(
                  "timeout",
                  () => [
                    "received timeout while communicating with server. Falling back to hard refresh for recovery"
                  ],
                  {
                    code: "view.push-timeout-recovery",
                    level: "error",
                    context: { attribution: "network" }
                  }
                );
              });
            }
          }
        });
      });
    }
    // The update of the reply is shown together with the updates that were held back.
    undoRefs(ref, phxEvent, onlyEls, update) {
      if (!this.isConnected()) {
        update == null ? void 0 : update();
        return;
      }
      const selector = `[${PHX_REF_SRC}="${this.refSrc()}"]`;
      const views = this.liveSocket.views();
      const viewsWithClone = views.filter((view) => view.clone);
      let els = dom_default.all(document, selector).concat(
        views.flatMap((view) => view.parkedElements(selector, true))
      );
      if (onlyEls) {
        const parents = els.filter((el) => onlyEls.includes(el));
        els = parents.flatMap((el) => dom_default.all(el, selector).concat(el));
      }
      const refs = Array.from(new Set(els), (el) => new ElementRef(el));
      refs.forEach((elRef) => elRef.release(ref));
      viewsWithClone.forEach((view) => view.clone.needsPatch = true);
      update == null ? void 0 : update();
      viewsWithClone.forEach((view) => {
        var _a;
        if (((_a = view.clone) == null ? void 0 : _a.needsPatch) && view.patchFromClone()) {
          view.joinNewChildren();
        }
      });
      refs.forEach((elRef) => elRef.dispatchUndoEvents(ref, phxEvent));
    }
    refSrc() {
      return this.el.id;
    }
    putRef(elements, phxEvent, eventType, opts = {}) {
      const newRef = this.ref++;
      const disableWith = this.binding(PHX_DISABLE_WITH);
      if (opts.loading) {
        const loadingEls = dom_default.all(document, opts.loading).map((el) => {
          return { el, lock: true, loading: true };
        });
        elements = elements.concat(loadingEls);
      }
      for (const { el, lock, loading } of elements) {
        if (!lock && !loading) {
          throw new Error("putRef requires lock or loading");
        }
        el.setAttribute(PHX_REF_SRC, this.refSrc());
        if (loading) {
          el.setAttribute(PHX_REF_LOADING, newRef.toString());
        }
        if (lock) {
          el.setAttribute(PHX_REF_LOCK, newRef.toString());
        }
        if (!loading || opts.submitter && !(el === opts.submitter || el === opts.form)) {
          continue;
        }
        const lockCompletePromise = new Promise((resolve) => {
          el.addEventListener(`phx:undo-lock:${newRef}`, () => resolve(detail), {
            once: true
          });
        });
        const loadingCompletePromise = new Promise((resolve) => {
          el.addEventListener(
            `phx:undo-loading:${newRef}`,
            () => resolve(detail),
            { once: true }
          );
        });
        el.classList.add(`phx-${eventType}-loading`);
        const disableText = el.getAttribute(disableWith);
        if (disableText !== null) {
          if (!el.getAttribute(PHX_DISABLE_WITH_RESTORE)) {
            el.setAttribute(PHX_DISABLE_WITH_RESTORE, el.textContent || "");
          }
          if (disableText !== "") {
            el.textContent = disableText;
          }
          el.setAttribute(
            PHX_DISABLED,
            el.getAttribute(PHX_DISABLED) || ("disabled" in el ? String(el.disabled) : "")
          );
          el.setAttribute("disabled", "");
        }
        const detail = {
          event: phxEvent,
          eventType,
          ref: newRef,
          isLoading: loading,
          isLocked: lock,
          lockElements: elements.filter(({ lock: lock2 }) => lock2).map(({ el: el2 }) => el2),
          loadingElements: elements.filter(({ loading: loading2 }) => loading2).map(({ el: el2 }) => el2),
          unlock: (els) => {
            els = Array.isArray(els) ? els : [els];
            this.undoRefs(newRef, phxEvent, els);
          },
          lockComplete: lockCompletePromise,
          loadingComplete: loadingCompletePromise,
          lock: (lockEl) => {
            return new Promise((resolve) => {
              if (this.isAcked(newRef)) {
                return resolve(detail);
              }
              lockEl.setAttribute(PHX_REF_LOCK, newRef);
              lockEl.setAttribute(PHX_REF_SRC, this.refSrc());
              lockEl.addEventListener(
                `phx:undo-lock:${newRef}`,
                () => resolve(detail),
                { once: true }
              );
            });
          }
        };
        if (opts.payload) {
          detail["payload"] = opts.payload;
        }
        if (opts.target) {
          detail["target"] = opts.target;
        }
        if (opts.originalEvent) {
          detail["originalEvent"] = opts.originalEvent;
        }
        el.dispatchEvent(
          new CustomEvent("phx:push", {
            detail,
            bubbles: true,
            cancelable: false
          })
        );
        if (phxEvent) {
          el.dispatchEvent(
            new CustomEvent(`phx:push:${phxEvent}`, {
              detail,
              bubbles: true,
              cancelable: false
            })
          );
        }
      }
      return [newRef, elements.map(({ el }) => el), opts];
    }
    isAcked(ref) {
      return this.lastAckRef !== null && this.lastAckRef >= ref;
    }
    componentID(el) {
      const cid = el.getAttribute && el.getAttribute(PHX_COMPONENT);
      return cid ? parseInt(cid) : null;
    }
    targetComponentID(target, targetCtx, opts = {}) {
      if (isCid(targetCtx)) {
        return targetCtx;
      }
      const cidOrSelector = opts.target || target.getAttribute(this.binding("target"));
      if (isCid(cidOrSelector)) {
        return typeof cidOrSelector === "number" ? cidOrSelector : parseInt(cidOrSelector);
      } else if (targetCtx && (cidOrSelector !== null || opts.target)) {
        return this.closestComponentID(targetCtx);
      } else {
        return null;
      }
    }
    closestComponentID(targetCtx) {
      if (isCid(targetCtx)) {
        return targetCtx;
      } else if (targetCtx) {
        return maybe(
          // We either use the closest data-phx-component binding, or -
          // in case of portals - continue with the portal source.
          // This is necessary if teleporting an element outside of its LiveComponent.
          targetCtx.closest(`[${PHX_COMPONENT}],[${PHX_TELEPORTED_SRC}]`),
          (el) => {
            if (el.hasAttribute(PHX_COMPONENT)) {
              return this.ownsElement(el) && this.componentID(el);
            }
            if (el.hasAttribute(PHX_TELEPORTED_SRC)) {
              const portalParent = dom_default.byId(el.getAttribute(PHX_TELEPORTED_SRC));
              return this.closestComponentID(portalParent);
            }
          }
        );
      } else {
        return null;
      }
    }
    pushHookEvent(el, targetCtx, event, payload) {
      if (!this.isConnected()) {
        this.log(
          "hook",
          () => [
            "unable to push hook event. LiveView not connected",
            { event, payload }
          ],
          {
            code: "hook.push-disconnected",
            metadata: () => ({ event, payload }),
            context: { attribution: "network" }
          }
        );
        return Promise.reject(
          new Error("unable to push hook event. LiveView not connected")
        );
      }
      const refGenerator = () => this.putRef([{ el, loading: true, lock: true }], event, "hook", {
        payload,
        target: targetCtx
      });
      return this.pushWithReply(refGenerator, "event", {
        type: "hook",
        event,
        value: payload,
        cid: this.closestComponentID(targetCtx)
      }).then((result) => {
        if (result.type === "error") {
          throw new Error("Failed to push hook event: " + result.error);
        }
        return { reply: result.reply, ref: result.ref };
      });
    }
    extractMeta(el, meta, value) {
      const prefix = this.binding("value-");
      for (let i = 0; i < el.attributes.length; i++) {
        if (!meta) {
          meta = {};
        }
        const name = el.attributes[i].name;
        if (name.startsWith(prefix)) {
          meta[name.replace(prefix, "")] = el.getAttribute(name);
        }
      }
      if (el.value !== void 0 && !(el instanceof HTMLFormElement)) {
        if (!meta) {
          meta = {};
        }
        meta.value = el.value;
        if (el.tagName === "INPUT" && CHECKABLE_INPUTS.indexOf(el.type) >= 0 && !el.checked) {
          delete meta.value;
        }
      }
      if (value) {
        if (!meta) {
          meta = {};
        }
        for (const key in value) {
          meta[key] = value[key];
        }
      }
      return meta;
    }
    serializeForm(form, opts = {}, onlyNames = []) {
      const { submitter } = opts;
      let injectedElement;
      if (submitter && submitter.name) {
        const input = document.createElement("input");
        input.type = "hidden";
        const formId = submitter.getAttribute("form");
        if (formId) {
          input.setAttribute("form", formId);
        }
        input.name = submitter.name;
        input.value = submitter.value;
        submitter.parentElement.insertBefore(input, submitter);
        injectedElement = input;
      }
      const formData = new FormData(form);
      const toRemove = [];
      formData.forEach((val, key, _index) => {
        if (val instanceof File) {
          toRemove.push(key);
        }
      });
      toRemove.forEach((key) => formData.delete(key));
      const params = new URLSearchParams();
      const { inputsUnused, onlyHiddenInputs } = Array.from(form.elements).reduce(
        (acc, input) => {
          if (!dom_default.isFormAssociated(input)) {
            return acc;
          }
          const { inputsUnused: inputsUnused2, onlyHiddenInputs: onlyHiddenInputs2 } = acc;
          const key = input.name;
          if (!key) {
            return acc;
          }
          if (inputsUnused2[key] === void 0) {
            inputsUnused2[key] = true;
          }
          if (onlyHiddenInputs2[key] === void 0) {
            onlyHiddenInputs2[key] = true;
          }
          const inputSkipUnusedField = input.hasAttribute(
            this.binding(PHX_NO_UNUSED_FIELD)
          );
          const isUsed = dom_default.private(input, PHX_HAS_FOCUSED) || dom_default.private(input, PHX_HAS_SUBMITTED) || inputSkipUnusedField;
          const isHidden = input.type === "hidden";
          inputsUnused2[key] = inputsUnused2[key] && !isUsed;
          onlyHiddenInputs2[key] = onlyHiddenInputs2[key] && isHidden;
          return acc;
        },
        { inputsUnused: {}, onlyHiddenInputs: {} }
      );
      const formSkipUnusedFields = form.hasAttribute(
        this.binding(PHX_NO_UNUSED_FIELD)
      );
      for (const [key, val] of formData.entries()) {
        if (onlyNames.length === 0 || onlyNames.indexOf(key) >= 0) {
          const isUnused = inputsUnused[key];
          const hidden = onlyHiddenInputs[key];
          const skipUnusedCheck = formSkipUnusedFields;
          if (!skipUnusedCheck && isUnused && !(submitter && submitter.name == key) && !hidden) {
            params.append(prependFormDataKey(key, "_unused_"), "");
          }
          if (typeof val === "string") {
            params.append(key, val);
          }
        }
      }
      if (submitter && injectedElement) {
        submitter.parentElement.removeChild(injectedElement);
      }
      return params.toString();
    }
    pushEvent(type, el, targetCtx, phxEvent, meta, opts = {}, onReply) {
      this.pushWithReply(
        (maybePayload) => this.putRef([{ el, loading: true, lock: true }], phxEvent, type, __spreadProps(__spreadValues({}, opts), {
          payload: maybePayload == null ? void 0 : maybePayload.payload
        })),
        "event",
        {
          type,
          event: phxEvent,
          value: this.extractMeta(el, meta, opts.value),
          cid: this.targetComponentID(el, targetCtx, opts)
        }
      ).then((result) => {
        if (result.type === "ok") {
          onReply && onReply(result.reply);
        } else {
          this.logError(
            "event.push-failed",
            "Failed to push event",
            {
              error: result.error,
              type,
              phxEvent,
              el
            },
            result.context
          );
        }
      });
    }
    pushFileProgress(fileEl, entryRef, progress, onReply = function() {
    }) {
      this.liveSocket.withinOwners(fileEl.form, (view, targetCtx) => {
        view.pushWithReply(null, "progress", {
          event: fileEl.getAttribute(view.binding(PHX_PROGRESS)),
          ref: fileEl.getAttribute(PHX_UPLOAD_REF),
          entry_ref: entryRef,
          progress,
          cid: view.targetComponentID(fileEl.form, targetCtx)
        }).then((result) => {
          if (result.type === "ok") {
            onReply();
          } else {
            view.logError(
              "upload.progress-push-failed",
              "Failed to push file progress",
              { error: result.error, fileEl, entryRef, progress },
              result.context
            );
          }
        });
      });
    }
    pushInput(inputEl, targetCtx, forceCid, phxEvent, opts, callback) {
      if (!inputEl.form) {
        throw new Error("form events require the input to be inside a form");
      }
      let uploads;
      const cid = isCid(forceCid) ? forceCid : this.targetComponentID(inputEl.form, targetCtx, opts);
      const refGenerator = (maybePayload) => {
        return this.putRef(
          [
            { el: inputEl, loading: true, lock: true },
            { el: inputEl.form, loading: true, lock: true }
          ],
          phxEvent,
          "change",
          __spreadProps(__spreadValues({}, opts), { payload: maybePayload == null ? void 0 : maybePayload.payload })
        );
      };
      let formData;
      const meta = this.extractMeta(inputEl.form, {}, opts.value);
      const serializeOpts = {};
      if (inputEl instanceof HTMLButtonElement) {
        serializeOpts.submitter = inputEl;
      }
      if (inputEl.getAttribute(this.binding("change"))) {
        formData = this.serializeForm(inputEl.form, serializeOpts, [
          inputEl.name
        ]);
      } else {
        formData = this.serializeForm(inputEl.form, serializeOpts);
      }
      if (dom_default.isUploadInput(inputEl) && inputEl.files && inputEl.files.length > 0) {
        LiveUploader.trackFiles(inputEl, Array.from(inputEl.files));
      }
      uploads = LiveUploader.serializeUploads(inputEl);
      const event = {
        type: "form",
        event: phxEvent,
        value: formData,
        meta: __spreadValues({
          // no target was implicitly sent as "undefined" in LV <= 1.0.5, therefore
          // we have to keep it. In 1.0.6 we switched from passing meta as URL encoded data
          // to passing it directly in the event, but the JSON encode would drop keys with
          // undefined values.
          _target: opts._target || "undefined"
        }, meta),
        uploads,
        cid
      };
      this.pushWithReply(refGenerator, "event", event).then((result) => {
        if (result.type === "ok") {
          if (dom_default.isUploadInput(inputEl) && dom_default.isAutoUpload(inputEl)) {
            ElementRef.onUnlock(inputEl, () => {
              if (LiveUploader.filesAwaitingPreflight(inputEl).length > 0) {
                const [ref, _els] = refGenerator();
                this.undoRefs(ref, phxEvent, [inputEl.form]);
                this.uploadFiles(
                  inputEl.form,
                  phxEvent,
                  targetCtx,
                  (_uploads) => {
                    callback && callback(result.resp);
                    this.triggerAwaitingSubmit(inputEl.form);
                    this.undoRefs(ref, phxEvent);
                  },
                  // the change event itself was delivered, so there is no
                  // submit to report; only release the form
                  () => this.undoRefs(ref, phxEvent)
                );
              }
            });
          } else {
            callback && callback(result.resp);
          }
        } else {
          this.logError(
            "event.input-push-failed",
            "Failed to push input event",
            {
              error: result.error,
              inputEl,
              phxEvent
            },
            result.context
          );
        }
      });
    }
    triggerAwaitingSubmit(formEl) {
      const awaitingSubmit = this.getScheduledSubmit(formEl);
      if (awaitingSubmit) {
        const [_el, _ref, _opts, callback] = awaitingSubmit;
        this.cancelSubmit(formEl);
        callback();
      }
    }
    getScheduledSubmit(formEl) {
      return this.formSubmits.find(
        ([el, _ref, _opts, _callback]) => el.isSameNode(formEl)
      );
    }
    scheduleSubmit(formEl, ref, opts, callback, phxEvent) {
      if (this.getScheduledSubmit(formEl)) {
        return true;
      }
      this.formSubmits.push([formEl, ref, opts, callback, phxEvent]);
    }
    // a submit is intentionally dropped when its uploads cannot complete, but
    // without a signal the click looks like a no-op to the developer, so we
    // emit a debug diagnostic naming the uploads and why the submit was not sent
    logBlockedSubmit(formEl, phxEvent, reason, inputs, scheduled = false) {
      const uploads = inputs.map((input) => input.name);
      const what = scheduled ? `scheduled ${phxEvent}` : phxEvent;
      this.log(
        "upload",
        () => [
          `${what} not sent (${reason}): ${uploads.join(", ")}`,
          { reason, uploads }
        ],
        {
          code: "upload.submit-blocked",
          metadata: () => ({
            event: phxEvent,
            reason,
            uploads,
            scheduled,
            formEl
          })
        }
      );
    }
    // cancels the submit scheduled while uploads were in progress, if any, and
    // undoes its refs. `blocked` says why the submit is dropped for good; it is
    // omitted when the scheduled submit is dequeued to be sent (see
    // triggerAwaitingSubmit)
    cancelSubmit(formEl, blocked) {
      this.formSubmits = this.formSubmits.filter(
        ([el, ref, _opts, _callback, phxEvent]) => {
          if (el.isSameNode(formEl)) {
            if (blocked) {
              this.logBlockedSubmit(
                formEl,
                phxEvent,
                blocked.reason,
                blocked.inputs,
                true
              );
            }
            this.undoRefs(ref, phxEvent);
            return false;
          } else {
            return true;
          }
        }
      );
    }
    disableForm(formEl, phxEvent, opts = {}) {
      const filterIgnored = (el) => {
        const userIgnored = closestPhxBinding(
          el,
          `${this.binding(PHX_UPDATE)}=ignore`,
          el.form
        );
        return !(userIgnored || closestPhxBinding(el, "data-phx-update=ignore", el.form));
      };
      const filterDisables = (el) => {
        return el.hasAttribute(this.binding(PHX_DISABLE_WITH));
      };
      const filterButton = (el) => el.tagName == "BUTTON";
      const filterInput = (el) => ["INPUT", "TEXTAREA"].includes(el.tagName);
      const formElements = Array.from(formEl.elements);
      const disables = formElements.filter(filterDisables);
      const buttons = formElements.filter(filterButton).filter(filterIgnored);
      const inputs = formElements.filter(filterInput).filter(filterIgnored);
      buttons.forEach((button) => {
        button.setAttribute(PHX_DISABLED, button.disabled.toString());
        button.disabled = true;
      });
      inputs.forEach((input) => {
        input.setAttribute(PHX_READONLY, input.readOnly.toString());
        input.readOnly = true;
        if (input instanceof HTMLInputElement && input.files) {
          input.setAttribute(PHX_DISABLED, input.disabled.toString());
          input.disabled = true;
        }
      });
      const formEls = disables.concat(buttons).concat(inputs).map((el) => {
        return { el, loading: true, lock: true };
      });
      const els = [
        { el: formEl, loading: true, lock: false },
        ...formEls
      ].reverse();
      return this.putRef(els, phxEvent, "submit", opts);
    }
    pushFormSubmit(formEl, targetCtx, phxEvent, submitter, opts, onReply) {
      const refGenerator = (maybePayload) => this.disableForm(formEl, phxEvent, __spreadProps(__spreadValues({}, opts), {
        form: formEl,
        payload: maybePayload == null ? void 0 : maybePayload.payload,
        submitter
      }));
      dom_default.putPrivate(formEl, "submitter", submitter);
      const cid = this.targetComponentID(formEl, targetCtx);
      const inputsWithErrors = LiveUploader.inputsWithUploadErrors(formEl);
      if (inputsWithErrors.length > 0) {
        this.logBlockedSubmit(formEl, phxEvent, "entry-errors", inputsWithErrors);
        return this.cancelSubmit(formEl);
      } else if (LiveUploader.hasUploadsInProgress(formEl)) {
        const [ref, _els] = refGenerator();
        const push = () => this.pushFormSubmit(
          formEl,
          targetCtx,
          phxEvent,
          submitter,
          opts,
          onReply
        );
        return this.scheduleSubmit(formEl, ref, opts, push, phxEvent);
      } else if (LiveUploader.inputsAwaitingPreflight(formEl).length > 0) {
        const [ref, els] = refGenerator();
        const proxyRefGen = () => [ref, els, opts];
        const onBlocked = (reason, inputs) => {
          this.logBlockedSubmit(formEl, phxEvent, reason, inputs);
          this.undoRefs(ref, phxEvent);
        };
        this.uploadFiles(
          formEl,
          phxEvent,
          targetCtx,
          (_uploads) => {
            const awaitingPreflight = LiveUploader.inputsAwaitingPreflight(formEl);
            if (awaitingPreflight.length > 0) {
              return onBlocked("awaiting-preflight", awaitingPreflight);
            }
            const meta = this.extractMeta(formEl, {}, opts.value);
            const formData = this.serializeForm(formEl, { submitter });
            this.pushWithReply(proxyRefGen, "event", {
              type: "form",
              event: phxEvent,
              value: formData,
              meta,
              cid
            }).then((result) => {
              if (result.type === "ok") {
                onReply(result.resp);
              } else {
                this.logError(
                  "event.submit-push-failed",
                  "Failed to push form submit",
                  {
                    error: result.error,
                    phxEvent,
                    formEl
                  },
                  result.context
                );
              }
            });
          },
          onBlocked
        );
      } else if (!(formEl.hasAttribute(PHX_REF_SRC) && formEl.classList.contains("phx-submit-loading"))) {
        const meta = this.extractMeta(formEl, {}, opts.value);
        const formData = this.serializeForm(formEl, { submitter });
        this.pushWithReply(refGenerator, "event", {
          type: "form",
          event: phxEvent,
          value: formData,
          meta,
          cid
        }).then((result) => {
          if (result.type === "ok") {
            onReply(result.resp);
          } else {
            this.logError(
              "event.submit-push-failed",
              "Failed to push form submit",
              {
                error: result.error,
                phxEvent,
                formEl
              },
              result.context
            );
          }
        });
      }
    }
    // onComplete is called once the uploads of every input are done; onBlocked
    // is called instead when a preflight was rejected or failed, or an upload
    // failed, with the reason and the inputs involved. The caller is responsible
    // for releasing the form. When inputs are blocked for different reasons, the
    // first reason seen is reported with its inputs; the others have their own
    // logs.
    uploadFiles(formEl, phxEvent, targetCtx, onComplete, onBlocked) {
      const joinCountAtUpload = this.joinCount;
      const inputEls = LiveUploader.activeFileInputs(formEl);
      let numFileInputsInProgress = inputEls.length;
      const blocked = [];
      const inputBlocked = (reason, inputEl) => {
        const group = blocked.find((b) => b.reason === reason);
        if (group) {
          group.inputs.push(inputEl);
        } else {
          blocked.push({ reason, inputs: [inputEl] });
        }
      };
      const inputDone = () => {
        numFileInputsInProgress--;
        if (numFileInputsInProgress > 0) {
          return;
        }
        if (blocked.length > 0) {
          this.cancelSubmit(formEl, blocked[0]);
          onBlocked(blocked[0].reason, blocked[0].inputs);
        } else {
          onComplete();
        }
      };
      inputEls.forEach((inputEl) => {
        const uploader = new LiveUploader(inputEl, this, () => {
          this.activeUploaders.delete(uploader);
          if (uploader.entries().some((entry) => entry.isErrored())) {
            inputBlocked("upload-failed", inputEl);
          }
          inputDone();
        });
        this.activeUploaders.add(uploader);
        const entries = uploader.entries().map((entry) => entry.toPreflightPayload());
        if (entries.length === 0) {
          this.activeUploaders.delete(uploader);
          inputDone();
          return;
        }
        const payload = {
          ref: inputEl.getAttribute(PHX_UPLOAD_REF),
          entries,
          cid: this.targetComponentID(inputEl.form, targetCtx)
        };
        this.log("upload", () => ["sending preflight request", payload], {
          code: "upload.preflight-request",
          metadata: () => ({ payload })
        });
        this.pushWithReply(null, "allow_upload", payload).then((result) => {
          if (result.type === "ok") {
            this.log("upload", () => ["got preflight response", result.resp], {
              code: "upload.preflight-response",
              metadata: () => ({ response: result.resp })
            });
            uploader.entries().forEach((entry) => {
              if (result.resp.entries && !result.resp.entries[entry.ref]) {
                this.handleFailedEntryPreflight(
                  entry.ref,
                  "failed preflight",
                  uploader
                );
              }
            });
            if (result.resp.error || Object.keys(result.resp.entries).length === 0) {
              const errors = result.resp.error || [];
              errors.map(([entry_ref, reason]) => {
                this.handleFailedEntryPreflight(entry_ref, reason, uploader);
              });
              this.activeUploaders.delete(uploader);
              inputBlocked("preflight-rejected", inputEl);
              inputDone();
            } else {
              const onError = (callback) => {
                this.channel.onError(() => {
                  if (this.joinCount === joinCountAtUpload) {
                    callback();
                  }
                });
              };
              uploader.initAdapterUpload(result.resp, onError, this.liveSocket);
            }
          } else {
            uploader.cancel();
            this.activeUploaders.delete(uploader);
            this.logError(
              "upload.push-failed",
              "Failed to push upload",
              {
                error: result.error,
                phxEvent,
                formEl
              },
              result.context
            );
            inputBlocked("preflight-failed", inputEl);
            inputDone();
          }
        });
      });
    }
    handleFailedEntryPreflight(uploadRef, reason, uploader) {
      if (uploader.isAutoUpload()) {
        const entry = uploader.entries().find((entry2) => entry2.ref === uploadRef.toString());
        if (entry) {
          entry.cancel();
        }
      } else {
        uploader.entries().map((entry) => entry.cancel());
      }
      this.log("upload", () => [`error for entry ${uploadRef}`, reason], {
        code: "upload.preflight-rejected",
        metadata: () => ({ uploadRef, reason })
      });
    }
    dispatchUploads(targetCtx, name, filesOrBlobs) {
      const targetElement = this.targetCtxElement(targetCtx) || this.el;
      const inputs = dom_default.findUploadInputs(targetElement).filter(
        (el) => el.name === name
      );
      if (inputs.length === 0) {
        this.logError(
          "upload.input-not-found",
          `no live file inputs found matching the name "${name}"`,
          { name },
          { attribution: "app" }
        );
      } else if (inputs.length > 1) {
        this.logError(
          "upload.duplicate-input",
          `duplicate live file inputs found matching the name "${name}"`,
          { name, inputs },
          { attribution: "app" }
        );
      } else {
        dom_default.dispatchEvent(inputs[0], PHX_TRACK_UPLOADS, {
          detail: { files: filesOrBlobs }
        });
      }
    }
    targetCtxElement(targetCtx) {
      if (isCid(targetCtx)) {
        const target = dom_default.findComponent(this.id, targetCtx);
        return target;
      } else if (targetCtx) {
        return targetCtx;
      } else {
        return null;
      }
    }
    pushFormRecovery(oldForm, newForm, templateDom, callback) {
      const phxChange = this.binding("change");
      const phxTarget = newForm.getAttribute(this.binding("target")) || newForm;
      const phxEvent = newForm.getAttribute(this.binding(PHX_AUTO_RECOVER)) || newForm.getAttribute(this.binding("change"));
      const inputs = Array.from(oldForm.elements).filter(
        (el) => dom_default.isFormAssociated(el) && el.name && !el.hasAttribute(phxChange)
      );
      if (inputs.length === 0) {
        callback();
        return;
      }
      inputs.forEach(
        (input2) => input2.hasAttribute(PHX_UPLOAD_REF) && LiveUploader.clearFiles(input2)
      );
      const input = inputs.find((el) => el.type !== "hidden") || inputs[0];
      let pending = 0;
      this.withinTargets(
        phxTarget,
        (targetView, targetCtx) => {
          const cid = this.targetComponentID(newForm, targetCtx);
          pending++;
          let e = new CustomEvent("phx:form-recovery", {
            detail: { sourceElement: oldForm }
          });
          js_default.exec(e, "change", phxEvent, this, input, [
            "push",
            {
              _target: input.name,
              targetView,
              targetCtx,
              newCid: cid,
              callback: () => {
                pending--;
                if (pending === 0) {
                  callback();
                }
              }
            }
          ]);
        },
        templateDom
      );
    }
    pushLinkPatch(e, href, targetEl, callback) {
      href = resolveURL(href);
      const linkRef = this.liveSocket.setPendingLink(href);
      const loading = e.isTrusted && e.type !== "popstate";
      const refGen = targetEl ? () => this.putRef(
        [{ el: targetEl, loading, lock: true }],
        null,
        "click"
      ) : null;
      const fallback = () => this.liveSocket.redirect(window.location.href, null, null);
      this.pushWithReply(refGen, "live_patch", { url: href }).then((result) => {
        if (result.type === "ok") {
          this.liveSocket.requestDOMUpdate(() => {
            if (result.resp.link_redirect) {
              this.liveSocket.replaceMain(href, null, callback, linkRef);
            } else if (result.resp.redirect) {
              return;
            } else {
              if (this.liveSocket.commitPendingLink(linkRef)) {
                this.href = href;
              }
              this.applyPendingUpdates();
              callback && callback(linkRef);
            }
          });
        } else {
          fallback();
        }
      });
    }
    getFormsForRecovery() {
      if (this.joinCount === 0) {
        return {};
      }
      const phxChange = this.binding("change");
      return dom_default.all(
        document,
        `#${CSS.escape(this.id)} form[${phxChange}], [${PHX_TELEPORTED_REF}="${CSS.escape(this.id)}"] form[${phxChange}]`
      ).filter((form) => form instanceof HTMLFormElement).filter((form) => form.id).filter((form) => form.elements.length > 0).filter(
        (form) => form.getAttribute(this.binding(PHX_AUTO_RECOVER)) !== "ignore"
      ).map((form) => {
        const clonedForm = form.cloneNode(true);
        index_default(clonedForm, form, {
          onBeforeElUpdated: (fromEl, toEl) => {
            dom_default.copyPrivates(fromEl, toEl);
            if (fromEl.getAttribute("form") === form.id && fromEl.parentNode) {
              fromEl.parentNode.removeChild(fromEl);
              return false;
            }
            return true;
          }
        });
        const externalElements = document.querySelectorAll(
          `[form="${CSS.escape(form.id)}"]`
        );
        Array.from(externalElements).forEach((el) => {
          const clonedEl = el.cloneNode(true);
          index_default(clonedEl, el);
          dom_default.copyPrivates(clonedEl, el);
          clonedEl.removeAttribute("form");
          clonedForm.appendChild(clonedEl);
        });
        return clonedForm;
      }).reduce((acc, form) => {
        acc[form.id] = form;
        return acc;
      }, /* @__PURE__ */ Object.create(null));
    }
    // Component-only updates can arrive while a component is detached. In
    // particular, apply each stream operation before the next diff replaces it.
    patchWaiting(diff, places, clone2) {
      const waiting = clone2.pendingRemoval;
      if (!waiting.size)
        return;
      for (const cid of this.rendered.componentCIDs(diff)) {
        const target = waiting.get(cid);
        if (!target || target.isConnected || isEmpty(this.rendered.getComponent(diff, cid)))
          continue;
        const { buffer, streams } = this.rendered.componentToString(cid);
        const patch = new DOMPatch(this, target, buffer, streams, null, {
          places,
          clone: clone2
        });
        patch.perform(false);
      }
    }
    // Keep the existing teardown timing for replacements, nested views and
    // portals. Their lifetimes extend beyond this single component subtree.
    canWait(el, clone2) {
      const cid = this.componentID(el);
      return !(clone2 ? clone2.findComponent(cid) : dom_default.findComponent(this.id, cid)) && !el.querySelector(`${PHX_VIEW_SELECTOR}, template[${PHX_PORTAL}]`);
    }
    indexComponents(roots, components) {
      const selector = `[${PHX_VIEW_REF}="${this.id}"][${PHX_COMPONENT}]`;
      for (const root of roots) {
        for (const el of [root, ...dom_default.all(root, selector)]) {
          components.set(this.componentID(el), el);
        }
      }
    }
    // An old reply must not collect the same component on a subsequent removal.
    reclaimComponent(pending, cid) {
      if (pending.delete(cid))
        this.destroyReports.delete(cid);
    }
    clearPendingRemovals() {
      var _a;
      this.destroyReports.clear();
      (_a = this.clone) == null ? void 0 : _a.pendingRemoval.clear();
      const removed = Array.from(this.pendingRemoval.values()).filter(
        (el) => !el.parentElement
      );
      this.pendingRemoval.clear();
      this.destroyElements(removed, false);
    }
    // A component can wait in the copy until a lock is released.
    hasComponent(cid) {
      var _a;
      const selector = `[${PHX_VIEW_REF}="${this.id}"][${PHX_COMPONENT}="${cid}"]`;
      return !!(dom_default.findComponent(this.id, cid) || ((_a = this.clone) == null ? void 0 : _a.findComponent(cid)) || this.parkedElements(selector).length);
    }
    maybePushComponentsDestroyed(destroyedCIDs) {
      let willDestroyCIDs = destroyedCIDs.filter((cid) => {
        return !this.hasComponent(cid);
      });
      const onError = (result, cids) => {
        if (!this.isDestroyed()) {
          this.logError(
            "component.destroy-push-failed",
            "Failed to push components destroyed",
            { error: result.error, cids },
            result.context
          );
        }
      };
      if (willDestroyCIDs.length > 0) {
        willDestroyCIDs.forEach((cid) => this.rendered.resetRender(cid));
        const report = Symbol();
        willDestroyCIDs.forEach((cid) => this.destroyReports.set(cid, report));
        const takeLatest = () => willDestroyCIDs.filter((cid) => {
          var _a;
          if (this.destroyReports.get(cid) !== report)
            return false;
          this.destroyReports.delete(cid);
          if (((_a = this.clone) == null ? void 0 : _a.pendingRemoval.delete(cid)) && this.clone.pendingRemoval.size === 0 && !this.hasLocks())
            this.clone = null;
          const el = this.pendingRemoval.get(cid);
          if (el) {
            this.pendingRemoval.delete(cid);
            if (!el.isConnected)
              this.destroyElements([el], false);
          }
          return true;
        });
        this.pushWithReply(null, "cids_will_destroy", {
          cids: willDestroyCIDs
        }).then((result) => {
          if (result.type === "ok") {
            this.liveSocket.requestDOMUpdate(() => {
              let completelyDestroyCIDs = takeLatest().filter((cid) => {
                return !this.hasComponent(cid);
              });
              if (completelyDestroyCIDs.length > 0) {
                this.pushWithReply(null, "cids_destroyed", {
                  cids: completelyDestroyCIDs
                }).then((result2) => {
                  if (result2.type === "ok") {
                    this.rendered.pruneCIDs(result2.resp.cids);
                  } else {
                    onError(result2, completelyDestroyCIDs);
                  }
                });
              }
            });
          } else {
            takeLatest();
            onError(result, willDestroyCIDs);
          }
        });
      }
    }
    ownsElement(el) {
      let parentViewEl = dom_default.closestViewEl(el);
      return el.getAttribute(PHX_PARENT_ID) === this.id || parentViewEl && parentViewEl.id === this.id || !parentViewEl && this.isDead;
    }
    submitForm(form, targetCtx, phxEvent, submitter, opts = {}) {
      dom_default.putPrivate(form, PHX_HAS_SUBMITTED, true);
      const inputs = Array.from(form.elements);
      inputs.forEach((input) => dom_default.putPrivate(input, PHX_HAS_SUBMITTED, true));
      this.liveSocket.blurActiveElement();
      this.pushFormSubmit(form, targetCtx, phxEvent, submitter, opts, () => {
        this.liveSocket.restorePreviouslyActiveFocus();
      });
    }
    binding(kind) {
      return this.liveSocket.binding(kind);
    }
    // phx-portal
    pushPortalElementId(id) {
      this.portalElementIds.add(id);
    }
    dropPortalElementId(id) {
      this.portalElementIds.delete(id);
    }
    destroyPortalElements() {
      if (!this.liveSocket.unloaded) {
        this.portalElementIds.forEach((id) => {
          const el = document.getElementById(id);
          if (el) {
            el.remove();
          }
        });
      }
    }
  };

  // js/phoenix_live_view/live_socket.ts
  var BUFFERS = Object.freeze({ RenderingBuffer, ReportingBuffer });
  var isUsedInput = (el) => dom_default.isUsedInput(el);
  var noCallback = () => {
  };
  var LiveSocket = class {
    /**
     * Creates a new LiveSocket instance.
     */
    constructor(url, phxSocket, opts = {}) {
      /** @internal */
      this.unloaded = false;
      /**
       * The buffer base classes, for tooling holding only a LiveSocket handle:
       * they are not otherwise reachable from a page it did not bundle.
       *
       * @internal
       */
      this.buffers = BUFFERS;
      var _a;
      if (!phxSocket || phxSocket.constructor.name === "Object") {
        throw new Error(`
      a phoenix Socket must be provided as the second argument to the LiveSocket constructor. For example:

          import {Socket} from "phoenix"
          import {LiveSocket} from "phoenix_live_view"
          let liveSocket = new LiveSocket("/live", Socket, {...})
      `);
      }
      this.socket = new phxSocket(url, opts);
      this.bindingPrefix = opts.bindingPrefix || BINDING_PREFIX;
      this.params = closure(opts.params || {});
      this.viewLogger = opts.viewLogger;
      this.metadataCallbacks = opts.metadata || {};
      this.defaults = Object.assign(clone(DEFAULTS), opts.defaults || {});
      this.prevActive = null;
      this.silenced = false;
      this.main = null;
      this.outgoingMainEl = null;
      this.clickStartedAtTarget = null;
      this.linkRef = 1;
      this.roots = {};
      this.href = window.location.href;
      this.pendingLink = null;
      this.historyReservation = null;
      this.redirectAfterPopState = null;
      this.currentLocation = clone(window.location);
      this.hooks = opts.hooks || {};
      this.uploaders = opts.uploaders || {};
      this.RenderingBuffer = RenderingBuffer;
      this.loaderTimeout = opts.loaderTimeout || LOADER_TIMEOUT;
      this.disconnectedTimeout = opts.disconnectedTimeout || DISCONNECTED_TIMEOUT;
      this.reloadWithJitterTimer = null;
      this.maxReloads = opts.maxReloads || MAX_RELOADS;
      this.reloadJitterMin = opts.reloadJitterMin || RELOAD_JITTER_MIN;
      this.reloadJitterMax = opts.reloadJitterMax || RELOAD_JITTER_MAX;
      this.failsafeJitter = opts.failsafeJitter || FAILSAFE_JITTER;
      this.localStorage = opts.localStorage || window.localStorage;
      this.sessionStorage = opts.sessionStorage || window.sessionStorage;
      this.boundTopLevelEvents = false;
      this.boundEventNames = /* @__PURE__ */ new Set();
      this.blockPhxChangeWhileComposing = opts.blockPhxChangeWhileComposing || false;
      this.cascadePhxRemoveOnNavigation = (_a = opts.cascadePhxRemoveOnNavigation) != null ? _a : true;
      this.serverCloseRef = null;
      this.domCallbacks = Object.assign(
        {
          jsQuerySelectorAll: null,
          onPatchStart: closure(),
          onPatchEnd: closure(),
          onNodeAdded: closure(),
          onBeforeElUpdated: noCallback
        },
        opts.dom || {}
      );
      this.transitions = new TransitionSet();
      this.currentHistoryPosition = parseInt(this.sessionStorage.getItem(PHX_LV_HISTORY_POSITION) || "0") || 0;
      window.addEventListener("pagehide", (_e) => {
        this.unloaded = true;
      });
      this.socket.onOpen(() => {
        if (this.isUnloaded()) {
          window.location.reload();
        }
      });
    }
    // public
    /**
     * Returns the version of the LiveView client.
     */
    version() {
      return "1.3.0-dev";
    }
    /**
     * Returns true if profiling is enabled. See {@link enableProfiling} and {@link disableProfiling}.
     */
    isProfileEnabled() {
      return this.sessionStorage.getItem(PHX_LV_PROFILE) === "true";
    }
    /**
     * Installs a rendered buffer: what the renderer writes rendered HTML through.
     *
     * A buffer can observe or annotate the output — for example to mark which
     * HEEx function components re-rendered, for a debugging overlay. See
     * {@link RenderingBuffer} for the protocol a buffer implements.
     *
     * It applies to views that are already mounted as well as to views that join
     * later, and nothing is re-rendered to install it: it sees each part of the
     * page the next time a patch renders that part, so a buffer that annotates
     * the output leaves whatever is already in the DOM untouched until then.
     *
     *     const previous = liveSocket.attachDebugBuffer(MyBuffer)
     *
     * @param bufferClass - a class extending {@link RenderingBuffer}.
     * @returns The class installed until now, to restore it with.
     *
     * @internal
     */
    attachDebugBuffer(bufferClass) {
      const current = this.RenderingBuffer;
      this.RenderingBuffer = bufferClass;
      return current;
    }
    /**
     * Returns true if debugging is enabled. See {@link enableDebug} and {@link disableDebug}.
     */
    isDebugEnabled() {
      return this.sessionStorage.getItem(PHX_LV_DEBUG) === "true";
    }
    /**
     * Returns true if debugging is disabled. See {@link enableDebug} and {@link disableDebug}.
     */
    isDebugDisabled() {
      return this.sessionStorage.getItem(PHX_LV_DEBUG) === "false";
    }
    /**
     * Enables debugging.
     *
     * When debugging is enabled, the LiveView client will log debug information to the console.
     * See [Debugging client events](https://phoenix-live-view.hexdocs.pm/js-interop.html#debugging-client-events) for more information.
     */
    enableDebug() {
      this.sessionStorage.setItem(PHX_LV_DEBUG, "true");
    }
    /**
     * Enables profiling.
     *
     * When profiling is enabled, the LiveView client will log profiling information to the console.
     */
    enableProfiling() {
      this.sessionStorage.setItem(PHX_LV_PROFILE, "true");
    }
    /**
     * Disables debugging.
     */
    disableDebug() {
      this.sessionStorage.setItem(PHX_LV_DEBUG, "false");
    }
    /**
     * Disables profiling.
     */
    disableProfiling() {
      this.sessionStorage.removeItem(PHX_LV_PROFILE);
    }
    /**
     * Enables latency simulation.
     *
     * When latency simulation is enabled, the LiveView client will add a delay to requests and responses from the server.
     * See [Simulating Latency](https://phoenix-live-view.hexdocs.pm/js-interop.html#simulating-latency) for more information.
     */
    enableLatencySim(upperBoundMs) {
      this.enableDebug();
      console.log(
        "latency simulator enabled for the duration of this browser session. Call disableLatencySim() to disable"
      );
      this.sessionStorage.setItem(PHX_LV_LATENCY_SIM, upperBoundMs.toString());
    }
    /**
     * Disables latency simulation.
     */
    disableLatencySim() {
      this.sessionStorage.removeItem(PHX_LV_LATENCY_SIM);
    }
    /**
     * Returns the current latency simulation upper bound.
     */
    getLatencySim() {
      const str = this.sessionStorage.getItem(PHX_LV_LATENCY_SIM);
      return str ? parseInt(str) : null;
    }
    /**
     * Returns the Phoenix Socket instance.
     */
    getSocket() {
      return this.socket;
    }
    /**
     * Connects to the LiveView server.
     */
    connect() {
      const host = window.location.hostname.toLowerCase();
      if ((host === "localhost" || host.endsWith(".localhost")) && !this.isDebugDisabled()) {
        this.enableDebug();
      }
      const doConnect = () => {
        this.resetReloadStatus();
        if (this.joinRootViews()) {
          this.bindTopLevelEvents();
          this.socket.connect();
        } else if (this.main) {
          this.socket.connect();
        } else {
          this.bindTopLevelEvents({ dead: true });
        }
        this.joinDeadView();
      };
      if (["complete", "loaded", "interactive"].indexOf(document.readyState) >= 0) {
        doConnect();
      } else {
        document.addEventListener("DOMContentLoaded", () => doConnect());
      }
    }
    /**
     * Disconnects from the LiveView server.
     */
    disconnect(callback) {
      this.reloadWithJitterTimer != null && clearTimeout(this.reloadWithJitterTimer);
      if (this.serverCloseRef) {
        this.socket.off([this.serverCloseRef]);
        this.serverCloseRef = null;
      }
      this.socket.disconnect(callback);
    }
    /**
     * Can be used to replace the transport used by the underlying Phoenix Socket.
     */
    replaceTransport(transport) {
      this.reloadWithJitterTimer != null && clearTimeout(this.reloadWithJitterTimer);
      this.socket.replaceTransport(transport);
      this.connect();
    }
    /**
     * Executes an encoded JS command, targeting the given element.
     *
     * See [`Phoenix.LiveView.JS`](https://phoenix-live-view.hexdocs.pm/Phoenix.LiveView.JS.html) for more information.
     */
    execJS(el, encodedJS, eventType = null) {
      const e = new CustomEvent("phx:exec", { detail: { sourceElement: el } });
      this.owner(el, (view) => js_default.exec(e, eventType, encodedJS, view, el));
    }
    /**
     * Returns an object with methods to manipulate the DOM and execute JavaScript.
     * The applied changes integrate with server DOM patching.
     *
     * See [JavaScript interoperability](https://phoenix-live-view.hexdocs.pm/js-interop.html) for more information.
     */
    js() {
      return js_commands_default(this, "js");
    }
    // private
    /** @internal */
    unload() {
      if (this.unloaded) {
        return;
      }
      if (this.main && this.isConnected()) {
        this.log(this.main, "socket", () => ["disconnect for page nav"], {
          code: "socket.page-navigation-disconnect"
        });
      }
      this.unloaded = true;
      this.destroyAllViews();
      this.disconnect();
    }
    /** @internal */
    hasUpdateCallback() {
      return this.domCallbacks.onBeforeElUpdated !== noCallback;
    }
    /** @internal */
    triggerDOM(kind, args) {
      this.domCallbacks[kind](...args);
    }
    /** @internal */
    time(name, func) {
      if (!this.isProfileEnabled() || !console.time) {
        return func();
      }
      console.time(name);
      const result = func();
      console.timeEnd(name);
      return result;
    }
    /** @internal */
    log(view, kind, msgCallback, diagnostic) {
      var _a, _b;
      const debugEnabled = this.isDebugEnabled();
      const level = (_a = diagnostic == null ? void 0 : diagnostic.level) != null ? _a : "debug";
      const emitDiagnostic = !!diagnostic && (level !== "debug" || debugEnabled);
      if (!this.viewLogger && !debugEnabled && !emitDiagnostic) {
        return;
      }
      const [message, obj] = msgCallback();
      if (this.viewLogger) {
        this.viewLogger(view, kind, message, obj);
      } else if (debugEnabled) {
        debug(view, kind, message, obj);
      }
      if (emitDiagnostic && diagnostic) {
        dispatchDiagnostic(__spreadValues({
          level,
          code: diagnostic.code,
          message,
          viewId: view.id,
          metadata: (_b = diagnostic.metadata) == null ? void 0 : _b.call(diagnostic)
        }, diagnostic.context || { attribution: "unknown" }));
      }
    }
    /** @internal */
    requestDOMUpdate(callback) {
      this.transitions.after(callback);
    }
    /** @internal */
    asyncTransition(promise) {
      this.transitions.addAsyncTransition(promise);
    }
    /** @internal */
    transition(time, onStart, onDone = function() {
    }) {
      this.transitions.addTransition(time, onStart, onDone);
    }
    /** @internal */
    onChannel(channel, event, cb) {
      channel.on(event, (data) => {
        const latency = this.getLatencySim();
        if (!latency) {
          cb(data);
        } else {
          setTimeout(() => cb(data), latency);
        }
      });
    }
    /** @internal */
    reloadWithJitter(view, log) {
      this.reloadWithJitterTimer != null && clearTimeout(this.reloadWithJitterTimer);
      this.disconnect();
      const minMs = this.reloadJitterMin;
      const maxMs = this.reloadJitterMax;
      let afterMs = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
      const tries = browser_default.updateLocal(
        this.localStorage,
        window.location.pathname,
        CONSECUTIVE_RELOADS,
        0,
        (count) => count + 1
      );
      if (tries >= this.maxReloads) {
        afterMs = this.failsafeJitter;
      }
      this.reloadWithJitterTimer = setTimeout(() => {
        if (view.isDestroyed() || view.isConnected()) {
          return;
        }
        view.destroy();
        log ? log() : this.log(
          view,
          "join",
          () => [`encountered ${tries} consecutive reloads`],
          {
            code: "view.reload-attempts",
            metadata: () => ({ tries })
          }
        );
        if (tries >= this.maxReloads) {
          this.log(
            view,
            "join",
            () => [
              `exceeded ${this.maxReloads} consecutive reloads. Entering failsafe mode`
            ],
            {
              code: "view.reload-failsafe",
              level: "error",
              metadata: () => ({ tries, maxReloads: this.maxReloads })
            }
          );
        }
        if (this.pendingLink !== null) {
          this.browserRedirect(this.pendingLink);
        } else {
          window.location.reload();
        }
      }, afterMs);
    }
    /** @internal */
    getHookDefinition(name) {
      if (!name) {
        return;
      }
      return this.maybeInternalHook(name) || this.hooks[name] || this.maybeRuntimeHook(name);
    }
    /** @internal */
    maybeInternalHook(name) {
      return name && name.startsWith("Phoenix.") && hooks_default[name.split(".")[1]];
    }
    /** @internal */
    maybeRuntimeHook(name) {
      const runtimeHook = document.querySelector(
        `script[${PHX_RUNTIME_HOOK}="${CSS.escape(name)}"]`
      );
      if (!runtimeHook) {
        return;
      }
      let callbacks = window[`phx_hook_${name}`];
      if (!callbacks || typeof callbacks !== "function") {
        logError(
          "hook.runtime-not-function",
          "a runtime hook must be a function",
          {
            runtimeHook,
            name
          },
          { attribution: "app" }
        );
        return;
      }
      const hookDefiniton = callbacks();
      if (hookDefiniton && (typeof hookDefiniton === "object" || typeof hookDefiniton === "function")) {
        return hookDefiniton;
      }
      logError(
        "hook.runtime-invalid-return",
        "runtime hook must return an object with hook callbacks or an instance of ViewHook",
        { runtimeHook, name },
        { attribution: "app" }
      );
    }
    /** @internal */
    isUnloaded() {
      return this.unloaded;
    }
    /** @internal */
    isConnected() {
      return this.socket.isConnected();
    }
    /** @internal */
    getBindingPrefix() {
      return this.bindingPrefix;
    }
    /** @internal */
    binding(kind) {
      return `${this.getBindingPrefix()}${kind}`;
    }
    /** @internal */
    channel(topic, params) {
      return this.socket.channel(topic, params);
    }
    /** @internal */
    joinDeadView() {
      const body = document.body;
      if (body && !this.isPhxView(body) && !this.isPhxView(document.firstElementChild)) {
        const view = this.newRootView(body);
        view.setHref(this.getHref());
        view.joinDead();
        if (!this.main) {
          this.main = view;
        }
        window.requestAnimationFrame(() => {
          var _a;
          view.execNewMounted();
          this.maybeScroll((_a = history.state) == null ? void 0 : _a.scroll);
        });
      }
    }
    /** @internal */
    joinRootViews() {
      let rootsFound = false;
      dom_default.all(
        document,
        `${PHX_VIEW_SELECTOR}:not([${PHX_PARENT_ID}])`,
        (rootEl) => {
          if (!this.getRootById(rootEl.id)) {
            const view = this.newRootView(rootEl);
            if (!dom_default.isPhxSticky(rootEl)) {
              view.setHref(this.getHref());
            }
            view.join();
            if (rootEl.hasAttribute(PHX_MAIN)) {
              this.main = view;
            }
          }
          rootsFound = true;
        }
      );
      return rootsFound;
    }
    /** @internal */
    redirect(to, flash, reloadToken) {
      if (reloadToken) {
        browser_default.setCookie(PHX_RELOAD_STATUS, reloadToken, 60);
      }
      this.unload();
      this.browserRedirect(to, flash);
    }
    /**
     * @internal
     * Performs a full page navigation. If the current history entry was reserved
     * for a live navigation that never completed, we first return to the entry
     * before it, so that the page load does not leave a second entry behind.
     * Replacing the reserved entry with a page load does not work, as some
     * browsers then treat going back to the previous entry as a same-document
     * navigation within the new page.
     */
    browserRedirect(to, flash = null) {
      if (this.historyReservation) {
        this.historyReservation = null;
        this.redirectAfterPopState = () => browser_default.redirect(to, flash);
        history.back();
      } else {
        browser_default.redirect(to, flash);
      }
    }
    /** @internal */
    replaceMain(href, flash, callback = null, linkRef = this.setPendingLink(href)) {
      if (!this.main) {
        return;
      }
      const liveReferer = this.historyReservation ? this.historyReservation.referer : this.currentLocation.href;
      this.outgoingMainEl = this.outgoingMainEl || this.main.el;
      const stickies = dom_default.findPhxSticky(document) || [];
      const removeEls = this.phxRemoveElementsForNavigation(
        this.outgoingMainEl,
        stickies
      );
      const newMainEl = dom_default.cloneNode(this.outgoingMainEl, "");
      const oldMainView = this.main;
      oldMainView.showLoader(this.loaderTimeout);
      oldMainView.destroy();
      this.main = this.newRootView(newMainEl, flash, liveReferer);
      this.main.setRedirect(href);
      this.transitionRemoves(removeEls, oldMainView);
      this.main.join((joinCount, onDone) => {
        if (joinCount === 1 && this.commitPendingLink(linkRef)) {
          this.requestDOMUpdate(() => {
            removeEls.forEach((el) => {
              if (!el.isSameNode(this.outgoingMainEl)) {
                el.remove();
              }
            });
            stickies.forEach((el) => newMainEl.appendChild(el));
            this.outgoingMainEl.replaceWith(newMainEl);
            this.outgoingMainEl = null;
            callback && callback(linkRef);
            onDone();
          });
        }
      });
    }
    phxRemoveElementsForNavigation(mainEl, stickies = dom_default.findPhxSticky(document) || []) {
      const removeSelector = `[${this.binding("remove")}]`;
      const removeEls = this.cascadePhxRemoveOnNavigation ? [mainEl, ...dom_default.all(mainEl, removeSelector)] : [mainEl];
      return removeEls.filter(
        (el) => el.matches(removeSelector) && !dom_default.isChildOfAny(el, stickies)
      );
    }
    /** @internal */
    transitionRemoves(elements, view, callback) {
      const removeAttr = this.binding("remove");
      const silenceEvents = (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
      };
      elements.forEach((el) => {
        for (const event of this.boundEventNames) {
          el.addEventListener(event, silenceEvents, true);
        }
        const e = new CustomEvent("phx:exec", { detail: { sourceElement: el } });
        js_default.exec(e, "remove", el.getAttribute(removeAttr), view, el);
      });
      this.requestDOMUpdate(() => {
        elements.forEach((el) => {
          for (const event of this.boundEventNames) {
            el.removeEventListener(event, silenceEvents, true);
          }
        });
        callback && callback();
      });
    }
    /** @internal */
    isPhxView(el) {
      return el.getAttribute && el.getAttribute(PHX_SESSION) !== null;
    }
    /** @internal */
    newRootView(el, flash, liveReferer) {
      const view = new View(el, this, null, flash, liveReferer);
      this.roots[view.id] = view;
      return view;
    }
    /** @internal */
    views() {
      return Object.values(this.roots).flatMap((root) => [
        root,
        ...Object.values(root.children || {}).flatMap(
          (children) => Object.values(children)
        )
      ]);
    }
    /** @internal */
    owner(childEl, callback) {
      let view;
      const viewEl = dom_default.closestViewEl(childEl);
      if (viewEl) {
        view = dom_default.private(viewEl, "view");
      } else {
        if (!childEl.isConnected) {
          return null;
        }
        view = this.main;
      }
      return view && callback ? callback(view) : view;
    }
    /** @internal */
    withinOwners(childEl, callback) {
      this.owner(childEl, (view) => callback(view, childEl));
    }
    /** @internal */
    getViewByEl(el) {
      const rootId = el.getAttribute(PHX_ROOT_ID);
      return maybe(
        this.getRootById(rootId),
        (root) => root.getDescendentByEl(el)
      );
    }
    /** @internal */
    getRootById(id) {
      return this.roots[id];
    }
    /** @internal */
    destroyAllViews() {
      for (const id in this.roots) {
        this.roots[id].destroy();
        delete this.roots[id];
      }
      this.main = null;
    }
    /** @internal */
    destroyViewByEl(el) {
      const root = this.getRootById(el.getAttribute(PHX_ROOT_ID));
      if (root && root.id === el.id) {
        root.destroy();
        delete this.roots[root.id];
      } else if (root) {
        root.destroyDescendent(el.id);
      }
    }
    /** @internal */
    getActiveElement() {
      return document.activeElement;
    }
    /** @internal */
    dropActiveElement(view) {
      if (this.prevActive && view.ownsElement(this.prevActive)) {
        this.prevActive = null;
      }
    }
    /** @internal */
    restorePreviouslyActiveFocus() {
      if (this.prevActive && this.prevActive !== document.body && this.prevActive instanceof HTMLElement) {
        this.prevActive.focus();
      }
    }
    /** @internal */
    blurActiveElement() {
      this.prevActive = this.getActiveElement();
      if (this.prevActive !== document.body && this.prevActive instanceof HTMLElement) {
        this.prevActive.blur();
      }
    }
    /** @internal */
    bindTopLevelEvents({ dead } = {}) {
      if (this.serverCloseRef === null) {
        this.serverCloseRef = this.socket.onClose((event) => {
          if (event && event.code === 1e3 && this.main) {
            return this.reloadWithJitter(this.main);
          }
        });
      }
      if (this.boundTopLevelEvents) {
        return;
      }
      this.boundTopLevelEvents = true;
      document.body.addEventListener("click", function() {
      });
      window.addEventListener(
        "pageshow",
        (e) => {
          if (e.persisted) {
            this.getSocket().disconnect();
            this.withPageLoading({ to: window.location.href, kind: "redirect" });
            window.location.reload();
          }
        },
        true
      );
      if (!dead) {
        this.bindNav();
      }
      this.bindClicks();
      if (!dead) {
        this.bindForms();
      }
      this.bind(
        { keyup: "keyup", keydown: "keydown" },
        (e, type, view, targetEl, phxEvent, _phxTarget) => {
          const matchKey = targetEl.getAttribute(this.binding(PHX_KEY));
          const pressedKey = e.key && e.key.toLowerCase();
          if (matchKey && matchKey.toLowerCase() !== pressedKey) {
            return;
          }
          const data = __spreadValues({ key: e.key }, this.eventMeta(type, e, targetEl));
          js_default.exec(e, type, phxEvent, view, targetEl, ["push", { data }]);
        }
      );
      this.bind(
        { blur: "focusout", focus: "focusin" },
        (e, type, view, targetEl, phxEvent, phxTarget) => {
          if (!phxTarget) {
            const data = __spreadValues({}, this.eventMeta(type, e, targetEl));
            js_default.exec(e, type, phxEvent, view, targetEl, ["push", { data }]);
          }
        }
      );
      this.bind(
        { blur: "blur", focus: "focus" },
        (e, type, view, targetEl, phxEvent, phxTarget) => {
          if (phxTarget === "window") {
            const data = this.eventMeta(type, e, targetEl);
            js_default.exec(e, type, phxEvent, view, targetEl, ["push", { data }]);
          }
        }
      );
      this.on("dragover", (e) => e.preventDefault());
      const dropTargetDragDepths = /* @__PURE__ */ new WeakMap();
      this.on("dragenter", (e) => {
        let target = e.target && dom_default.elementFromTarget(e.target);
        if (!target) {
          return;
        }
        const dropzone = closestPhxBinding(target, this.binding(PHX_DROP_TARGET));
        if (!dropzone || !(dropzone instanceof HTMLElement)) {
          return;
        }
        if (eventContainsFiles(e)) {
          const dragDepth = (dropTargetDragDepths.get(dropzone) || 0) + 1;
          dropTargetDragDepths.set(dropzone, dragDepth);
          if (dragDepth === 1) {
            this.js().addClass(dropzone, PHX_DROP_TARGET_ACTIVE_CLASS);
          }
        }
      });
      this.on("dragleave", (e) => {
        let target = e.target && dom_default.elementFromTarget(e.target);
        if (!target) {
          return;
        }
        const dropzone = closestPhxBinding(target, this.binding(PHX_DROP_TARGET));
        if (!dropzone || !(dropzone instanceof HTMLElement)) {
          return;
        }
        const dragDepth = dropTargetDragDepths.get(dropzone);
        if (dragDepth === void 0) {
          return;
        } else if (dragDepth > 1) {
          dropTargetDragDepths.set(dropzone, dragDepth - 1);
        } else {
          dropTargetDragDepths.delete(dropzone);
          this.js().removeClass(dropzone, PHX_DROP_TARGET_ACTIVE_CLASS);
        }
      });
      this.on("drop", (e) => {
        let target = e.target && dom_default.elementFromTarget(e.target);
        if (!target) {
          return;
        }
        e.preventDefault();
        const dropzone = closestPhxBinding(target, this.binding(PHX_DROP_TARGET));
        if (!dropzone || !(dropzone instanceof HTMLElement)) {
          return;
        }
        dropTargetDragDepths.delete(dropzone);
        this.js().removeClass(dropzone, PHX_DROP_TARGET_ACTIVE_CLASS);
        if (!e.dataTransfer) {
          return;
        }
        const dropTargetId = dropzone.getAttribute(this.binding(PHX_DROP_TARGET));
        const dropTarget = dropTargetId && document.getElementById(dropTargetId);
        const files = Array.from(e.dataTransfer.files || []);
        if (!dropTarget || !(dropTarget instanceof HTMLInputElement) || dropTarget.disabled || files.length === 0 || !(dropTarget.files instanceof FileList)) {
          return;
        }
        LiveUploader.trackFiles(dropTarget, files, e.dataTransfer);
        dropTarget.dispatchEvent(new Event("input", { bubbles: true }));
      });
      this.on(PHX_TRACK_UPLOADS, (e) => {
        const uploadTarget = e.target && dom_default.elementFromTarget(e.target);
        if (!dom_default.isUploadInput(uploadTarget)) {
          return;
        }
        const files = Array.from(e.detail.files || []).filter(
          (f) => f instanceof File || f instanceof Blob
        );
        LiveUploader.trackFiles(uploadTarget, files);
        uploadTarget.dispatchEvent(new Event("input", { bubbles: true }));
      });
    }
    /** @internal */
    eventMeta(eventName, e, targetEl) {
      const callback = this.metadataCallbacks[eventName];
      return callback ? callback(e, targetEl) : {};
    }
    /** @internal */
    setPendingLink(href) {
      this.linkRef++;
      this.pendingLink = href;
      this.resetReloadStatus();
      return this.linkRef;
    }
    /**
     * @internal
     * anytime we are navigating or connecting, drop reload cookie in case
     * we issue the cookie but the next request was interrupted and the server never dropped it
     */
    resetReloadStatus() {
      browser_default.deleteCookie(PHX_RELOAD_STATUS);
    }
    /** @internal */
    commitPendingLink(linkRef) {
      if (this.linkRef !== linkRef) {
        return false;
      }
      if (this.pendingLink !== null) {
        this.href = this.pendingLink;
        this.pendingLink = null;
      }
      return true;
    }
    /** @internal */
    getHref() {
      return this.href;
    }
    /** @internal */
    hasPendingLink() {
      return !!this.pendingLink;
    }
    /** @internal */
    bind(events, callback) {
      for (const event in events) {
        const browserEventName = events[event];
        this.on(browserEventName, (e) => {
          const binding = this.binding(event);
          const windowBinding = this.binding(`window-${event}`);
          const targetPhxEvent = e.target instanceof Element && e.target.getAttribute(binding);
          if (!(e.target instanceof Element)) {
            return;
          }
          if (targetPhxEvent) {
            this.debounce(e.target, e, browserEventName, () => {
              this.withinOwners(e.target, (view) => {
                callback(
                  e,
                  event,
                  view,
                  e.target,
                  targetPhxEvent,
                  null
                );
              });
            });
          } else {
            dom_default.all(document, `[${windowBinding}]`, (el) => {
              const phxEvent = el.getAttribute(windowBinding);
              this.debounce(el, e, browserEventName, () => {
                this.withinOwners(el, (view) => {
                  callback(
                    e,
                    event,
                    view,
                    el,
                    phxEvent,
                    "window"
                  );
                });
              });
            });
          }
        });
      }
    }
    /** @internal */
    bindClicks() {
      this.on("mousedown", (e) => this.clickStartedAtTarget = e.target);
      this.bindClick();
    }
    /** @internal */
    bindClick() {
      const click = this.binding("click");
      window.addEventListener(
        "click",
        (e) => {
          let target = e.target && dom_default.elementFromTarget(e.target);
          if (!target) {
            return;
          }
          if (e.detail === 0)
            this.clickStartedAtTarget = target;
          const clickStartedAtTarget = this.clickStartedAtTarget || target;
          target = closestPhxBinding(target, click);
          this.dispatchClickAway(e, clickStartedAtTarget);
          this.clickStartedAtTarget = null;
          if (!target) {
            return;
          }
          const phxEvent = target.getAttribute(click);
          if (!phxEvent) {
            if (dom_default.isNewPageClick(e, window.location)) {
              this.unload();
            }
            return;
          }
          if (target.getAttribute("href") === "#") {
            e.preventDefault();
          }
          if (target.hasAttribute(PHX_REF_SRC)) {
            return;
          }
          this.debounce(target, e, "click", () => {
            this.withinOwners(target, (view) => {
              js_default.exec(e, "click", phxEvent, view, target, [
                "push",
                { data: this.eventMeta("click", e, target) }
              ]);
            });
          });
        },
        false
      );
    }
    /** @internal */
    dispatchClickAway(e, clickStartedAt) {
      const phxClickAway = this.binding("click-away");
      const portal = clickStartedAt.closest(`[${PHX_TELEPORTED_SRC}]`);
      const portalStartedAt = portal && dom_default.byId(portal.getAttribute(PHX_TELEPORTED_SRC));
      dom_default.all(document, `[${phxClickAway}]`, (el) => {
        let startedAt = clickStartedAt;
        if (portal && !portal.contains(el)) {
          startedAt = portalStartedAt;
        }
        if (!(el.isSameNode(startedAt) || el.contains(startedAt) || // When clicking a link with custom method,
        // phoenix_html triggers a click on a submit button
        // of a hidden form appended to the body. For such cases
        // where the clicked target is hidden, we skip click-away.
        //
        // Also, when we have a portal, we don't want to check the visibility
        // of the portal source, as it's a <template> that is always not visible.
        // Instead, check the visibility of the original click target.
        !js_default.isVisible(clickStartedAt))) {
          this.withinOwners(el, (view) => {
            const phxEvent = el.getAttribute(phxClickAway);
            if (js_default.isVisible(el) && js_default.isInViewport(el)) {
              js_default.exec(e, "click", phxEvent, view, el, [
                "push",
                { data: this.eventMeta("click", e, e.target) }
              ]);
            }
          });
        }
      });
    }
    /** @internal */
    bindNav() {
      if (!browser_default.canPushState()) {
        return;
      }
      if (history.scrollRestoration) {
        history.scrollRestoration = "manual";
      }
      let scrollTimer = null;
      window.addEventListener("scroll", (_e) => {
        scrollTimer != null && clearTimeout(scrollTimer);
        scrollTimer = setTimeout(() => {
          browser_default.updateCurrentState(
            (state) => Object.assign(state, { scroll: window.scrollY })
          );
        }, 100);
      });
      let traversedFrom = null;
      if (window.navigation) {
        window.navigation.addEventListener("currententrychange", (event) => {
          traversedFrom = event.navigationType === "traverse" ? event.from : null;
        });
      }
      window.addEventListener(
        "popstate",
        (event) => {
          var _a;
          const from = traversedFrom;
          traversedFrom = null;
          if (this.redirectAfterPopState) {
            const redirect = this.redirectAfterPopState;
            this.redirectAfterPopState = null;
            return redirect();
          }
          const leftReservation = this.historyReservation && ((_a = event.state) == null ? void 0 : _a.position) !== this.historyReservation.position;
          if (!leftReservation && !this.isNewLocation(window.location)) {
            return;
          }
          const { type, backType, id, scroll, position } = event.state || {};
          const href = window.location.href;
          const isForward = from ? window.navigation.currentEntry.index > from.index : position > this.currentHistoryPosition;
          const navType = isForward ? type : backType || type;
          const direction = isForward ? "forward" : "backward";
          const detail = {
            href,
            patch: navType === "patch",
            pop: true,
            direction
          };
          if (!this.dispatchBeforeNavigate(detail)) {
            if (from) {
              window.navigation.traverseTo(from.key);
            } else if (isForward) {
              history.back();
            } else {
              history.forward();
            }
            return;
          }
          this.historyReservation = null;
          this.registerNewLocation(window.location);
          this.currentHistoryPosition = position || 0;
          this.sessionStorage.setItem(
            PHX_LV_HISTORY_POSITION,
            this.currentHistoryPosition.toString()
          );
          dom_default.dispatchEvent(window, "phx:navigate", { detail });
          this.requestDOMUpdate(() => {
            const callback = () => {
              this.maybeScroll(scroll);
            };
            if (this.main && this.main.isConnected() && navType === "patch" && id === this.main.id) {
              this.main.pushLinkPatch(event, href, null, callback);
            } else {
              this.replaceMain(href, null, callback);
            }
          });
        },
        false
      );
      window.addEventListener(
        "click",
        (e) => {
          let el = e.target && dom_default.elementFromTarget(e.target);
          if (!el) {
            return;
          }
          const target = closestPhxBinding(
            el,
            PHX_LIVE_LINK
          );
          const type = target && target.getAttribute(PHX_LIVE_LINK);
          if (!type || !this.isConnected() || !this.main || dom_default.wantsNewTab(e, target)) {
            return;
          }
          const href = target.href instanceof SVGAnimatedString ? target.href.baseVal : target.href;
          const linkState = target.getAttribute(PHX_LINK_STATE);
          if (linkState !== "replace" && linkState !== "push") {
            throw new Error(
              `expected ${PHX_LINK_STATE} to be "replace" or "push", got: ${linkState}`
            );
          }
          if (type !== "patch" && type !== "redirect") {
            throw new Error(
              `expected ${PHX_LIVE_LINK} to be "patch" or "redirect", got: ${type}`
            );
          }
          e.preventDefault();
          e.stopImmediatePropagation();
          if (this.pendingLink === href) {
            return;
          }
          const detail = {
            href,
            patch: type === "patch",
            pop: false,
            direction: "forward"
          };
          const phxClick = target.getAttribute(this.binding("click"));
          const execPhxClick = () => {
            if (phxClick) {
              this.requestDOMUpdate(() => this.execJS(target, phxClick, "click"));
            }
          };
          if (!this.dispatchBeforeNavigate(detail)) {
            execPhxClick();
            return;
          }
          if (linkState === "push") {
            this.reserveHistoryEntry(href, type);
          }
          this.requestDOMUpdate(() => {
            if (type === "patch") {
              this.pushHistoryPatch(e, href, linkState, target);
            } else {
              this.historyRedirect(e, href, linkState, null, target);
            }
            execPhxClick();
          });
        },
        false
      );
    }
    /** @internal */
    maybeScroll(scroll) {
      if (typeof scroll === "number") {
        requestAnimationFrame(() => {
          window.scrollTo(0, scroll);
        });
      }
    }
    /** @internal */
    dispatchEvent(event, payload = {}) {
      dom_default.dispatchEvent(window, `phx:${event}`, { detail: payload });
    }
    /** @internal */
    dispatchEvents(events) {
      events.forEach(([event, payload]) => this.dispatchEvent(event, payload));
    }
    /** @internal */
    withPageLoading(info, callback) {
      dom_default.dispatchEvent(window, "phx:page-loading-start", { detail: info });
      const done = () => dom_default.dispatchEvent(window, "phx:page-loading-stop", { detail: info });
      return callback ? callback(done) : done;
    }
    /** @internal */
    dispatchBeforeNavigate(detail) {
      return dom_default.dispatchEvent(window, "phx:before-navigate", { detail });
    }
    /** @internal */
    pushHistoryPatch(e, href, linkState, targetEl) {
      if (!this.isConnected() || !(this.main && this.main.isMain())) {
        return this.browserRedirect(href);
      }
      this.withPageLoading({ to: href, kind: "patch" }, (done) => {
        this.main.pushLinkPatch(e, href, targetEl, (linkRef) => {
          this.historyPatch(href, linkState, linkRef);
          done();
        });
      });
    }
    /** @internal */
    historyPatch(href, linkState, linkRef = this.setPendingLink(href)) {
      if (!this.commitPendingLink(linkRef)) {
        return;
      }
      this.commitHistoryEntry(
        linkState,
        { type: "patch", id: this.main.id },
        href
      );
      dom_default.dispatchEvent(window, "phx:navigate", {
        detail: { patch: true, href, pop: false, direction: "forward" }
      });
      this.registerNewLocation(window.location);
    }
    /** @internal */
    historyRedirect(e, href, linkState, flash, targetEl) {
      const clickLoading = targetEl && e.isTrusted && e.type !== "popstate";
      if (clickLoading) {
        targetEl.classList.add("phx-click-loading");
      }
      if (!this.isConnected() || !(this.main && this.main.isMain())) {
        return this.browserRedirect(href, flash);
      }
      href = resolveURL(href);
      const scroll = window.scrollY;
      this.withPageLoading({ to: href, kind: "redirect" }, (done) => {
        this.replaceMain(href, flash, (linkRef) => {
          if (linkRef === this.linkRef) {
            this.commitHistoryEntry(
              linkState,
              { type: "redirect", id: this.main.id, scroll },
              href
            );
            dom_default.dispatchEvent(window, "phx:navigate", {
              detail: { href, patch: false, pop: false, direction: "forward" }
            });
            this.registerNewLocation(window.location);
          }
          if (clickLoading) {
            targetEl.classList.remove("phx-click-loading");
          }
          done();
        });
      });
    }
    /**
     * @internal
     * Live navigation creates its history entry once the server replies, outside
     * of the click that started it. Browsers that skip entries added without user
     * activation on back navigation (such as Safari) may then skip the page the
     * user navigated from. To avoid this, a live link click creates the entry
     * immediately and the navigation fills it in when it completes.
     */
    reserveHistoryEntry(href, type) {
      if (!browser_default.canPushState() || href === window.location.href || // the History API rejects URLs from another origin
      new URL(href, document.baseURI).origin !== window.location.origin) {
        return;
      }
      const meta = { type, id: this.main.id };
      if (this.historyReservation) {
        const { position } = this.historyReservation;
        history.replaceState(__spreadProps(__spreadValues({}, meta), { position }), "", href);
      } else {
        const referer = this.currentLocation.href;
        browser_default.updateCurrentState((state) => __spreadValues(__spreadProps(__spreadValues({}, state), {
          backType: type
        }), type === "redirect" ? { scroll: window.scrollY } : {}));
        this.setHistoryPosition(this.currentHistoryPosition + 1);
        history.pushState(
          __spreadProps(__spreadValues({}, meta), { position: this.currentHistoryPosition }),
          "",
          href
        );
        this.historyReservation = {
          position: this.currentHistoryPosition,
          referer
        };
      }
      this.registerNewLocation(window.location);
    }
    /** @internal */
    commitHistoryEntry(linkState, meta, href) {
      const reservation = this.historyReservation;
      this.historyReservation = null;
      if (reservation) {
        const _a = meta, { scroll: _scroll } = _a, rest = __objRest(_a, ["scroll"]);
        browser_default.pushState(
          "replace",
          __spreadProps(__spreadValues({}, rest), { position: reservation.position }),
          href,
          true
        );
        return;
      }
      this.setHistoryPosition(this.currentHistoryPosition + 1);
      browser_default.updateCurrentState((state) => __spreadProps(__spreadValues({}, state), { backType: meta.type }));
      browser_default.pushState(
        linkState,
        __spreadProps(__spreadValues({}, meta), { position: this.currentHistoryPosition }),
        href
      );
    }
    setHistoryPosition(position) {
      this.currentHistoryPosition = position;
      this.sessionStorage.setItem(
        PHX_LV_HISTORY_POSITION,
        this.currentHistoryPosition.toString()
      );
    }
    /** @internal */
    registerNewLocation(newLocation) {
      if (!this.isNewLocation(newLocation)) {
        return false;
      } else {
        this.currentLocation = clone(newLocation);
        return true;
      }
    }
    /** @internal */
    isNewLocation(newLocation) {
      const { pathname, search } = this.currentLocation;
      if (pathname + search === newLocation.pathname + newLocation.search) {
        return false;
      } else {
        return true;
      }
    }
    /** @internal */
    bindForms() {
      let iterations = 0;
      let externalFormSubmitted = false;
      this.on("submit", (e) => {
        if (!(e.target instanceof HTMLFormElement))
          return;
        const phxSubmit = e.target.getAttribute(this.binding("submit"));
        const phxChange = e.target.getAttribute(this.binding("change"));
        if (!externalFormSubmitted && phxChange && !phxSubmit) {
          externalFormSubmitted = true;
          e.preventDefault();
          this.withinOwners(e.target, (view) => {
            view.disableForm(e.target, phxChange);
            window.requestAnimationFrame(() => {
              if (dom_default.isUnloadableFormSubmit(e)) {
                this.unload();
              }
              e.target.submit();
            });
          });
        }
      });
      this.on("submit", (e) => {
        if (!(e.target instanceof HTMLFormElement))
          return;
        const phxEvent = e.target.getAttribute(this.binding("submit"));
        if (!phxEvent) {
          if (dom_default.isUnloadableFormSubmit(e)) {
            this.unload();
          }
          return;
        }
        e.preventDefault();
        this.withinOwners(e.target, (view) => {
          js_default.exec(e, "submit", phxEvent, view, e.target, [
            "push",
            { submitter: e.submitter }
          ]);
        });
      });
      for (const type of ["change", "input"]) {
        this.on(type, (e) => {
          if (!dom_default.isFormAssociated(e.target)) {
            return;
          }
          if (e instanceof CustomEvent && e.target.form === void 0) {
            if (e.detail && e.detail.dispatcher) {
              throw new Error(
                `dispatching a custom ${type} event is only supported on input elements inside a form`
              );
            }
            return;
          }
          const input = e.target;
          const phxChange = this.binding("change");
          if (this.blockPhxChangeWhileComposing && e instanceof InputEvent && e.isComposing) {
            const key = `composition-listener-${type}`;
            if (!dom_default.private(input, key)) {
              dom_default.putPrivate(input, key, true);
              input.addEventListener(
                "compositionend",
                () => {
                  input.dispatchEvent(new Event(type, { bubbles: true }));
                  dom_default.deletePrivate(input, key);
                },
                { once: true }
              );
            }
            return;
          }
          const inputEvent = input.getAttribute(phxChange);
          const formEvent = input.form && input.form.getAttribute(phxChange);
          const phxEvent = inputEvent || formEvent;
          if (!phxEvent) {
            return;
          }
          if (input.type === "number" && input.validity && input.validity.badInput) {
            return;
          }
          const dispatcher = inputEvent ? input : input.form;
          const currentIterations = iterations;
          iterations++;
          const { at, type: lastType } = dom_default.private(input, "prev-iteration") || {};
          if (at === currentIterations - 1 && type === "change" && lastType === "input") {
            return;
          }
          dom_default.putPrivate(input, "prev-iteration", {
            at: currentIterations,
            type
          });
          this.debounce(input, e, type, () => {
            this.withinOwners(dispatcher, (view) => {
              dom_default.putPrivate(input, PHX_HAS_FOCUSED, true);
              js_default.exec(e, "change", phxEvent, view, input, [
                "push",
                { _target: input.name, dispatcher }
              ]);
            });
          });
        });
      }
      this.on("reset", (e) => {
        const form = e.target;
        dom_default.resetForm(form);
        const input = Array.from(form.elements).find(
          (el) => "type" in el && el.type === "reset"
        );
        if (input) {
          window.requestAnimationFrame(() => {
            input.dispatchEvent(
              new Event("input", { bubbles: true, cancelable: false })
            );
          });
        }
      });
    }
    /** @internal */
    debounce(el, event, eventType, callback) {
      if (eventType === "blur" || eventType === "focusout") {
        return callback();
      }
      const phxDebounce = this.binding(PHX_DEBOUNCE);
      const phxThrottle = this.binding(PHX_THROTTLE);
      const defaultDebounce = this.defaults.debounce.toString();
      const defaultThrottle = this.defaults.throttle.toString();
      this.withinOwners(el, (view) => {
        const asyncFilter = () => !view.isDestroyed() && document.body.contains(el);
        dom_default.debounce(
          el,
          event,
          phxDebounce,
          defaultDebounce,
          phxThrottle,
          defaultThrottle,
          asyncFilter,
          () => {
            callback();
          }
        );
      });
    }
    /** @internal */
    silenceEvents(callback) {
      this.silenced = true;
      callback();
      this.silenced = false;
    }
    /** @internal */
    on(event, callback) {
      this.boundEventNames.add(event);
      window.addEventListener(event, (e) => {
        if (!this.silenced) {
          callback(e);
        }
      });
    }
    /** @internal */
    jsQuerySelectorAll(sourceEl, query, defaultQuery) {
      const all = this.domCallbacks.jsQuerySelectorAll;
      return all ? all(sourceEl, query, defaultQuery) : defaultQuery();
    }
  };
  var TransitionSet = class {
    constructor() {
      this.transitions = /* @__PURE__ */ new Set();
      this.promises = /* @__PURE__ */ new Set();
      this.pendingOps = [];
    }
    reset() {
      this.transitions.forEach((timer) => {
        clearTimeout(timer);
        this.transitions.delete(timer);
      });
      this.promises.clear();
      this.flushPendingOps();
    }
    after(callback) {
      if (this.size() === 0) {
        callback();
      } else {
        this.pushPendingOp(callback);
      }
    }
    addTransition(time, onStart, onDone) {
      onStart();
      const timer = setTimeout(() => {
        this.transitions.delete(timer);
        onDone();
        this.flushPendingOps();
      }, time);
      this.transitions.add(timer);
    }
    addAsyncTransition(promise) {
      this.promises.add(promise);
      promise.then(() => {
        this.promises.delete(promise);
        this.flushPendingOps();
      });
    }
    pushPendingOp(op) {
      this.pendingOps.push(op);
    }
    size() {
      return this.transitions.size + this.promises.size;
    }
    flushPendingOps() {
      if (this.size() > 0) {
        return;
      }
      const op = this.pendingOps.shift();
      if (op) {
        op();
        this.flushPendingOps();
      }
    }
  };

  // js/phoenix_live_view/index.ts
  function createHook(el, callbacks) {
    let existingHook = dom_default.getCustomElHook(el);
    if (existingHook) {
      return existingHook;
    }
    if (!el.hasAttribute("id")) {
      logError(
        "hook.missing-id",
        "Elements passed to createHook need to have a unique id attribute",
        { el },
        { attribution: "app" }
      );
    }
    let hook = new ViewHook(View.closestView(el), el, callbacks);
    dom_default.putCustomElHook(el, hook);
    return hook;
  }
  function getFileURLForUpload(input, uploadRef) {
    return LiveUploader.getEntryDataURL(input, uploadRef);
  }
  return __toCommonJS(phoenix_live_view_exports);
})();
