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
  var PHX_STREAM_REF = "data-phx-stream";
  var PHX_STREAM_ID = "data-phx-stream-id";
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
    findExistingParentCIDs(viewId, cids) {
      const parentCids = /* @__PURE__ */ new Set();
      const childrenCids = /* @__PURE__ */ new Set();
      cids.forEach((cid) => {
        this.all(
          document,
          `[${PHX_VIEW_REF}="${viewId}"][${PHX_COMPONENT}="${cid}"]`
        ).forEach((parent) => {
          parentCids.add(cid);
          this.all(parent, `[${PHX_VIEW_REF}="${viewId}"][${PHX_COMPONENT}]`).map((el) => parseInt(el.getAttribute(PHX_COMPONENT))).forEach((childCID) => childrenCids.add(childCID));
        });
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
    isLocked(el) {
      return el.hasAttribute && el.hasAttribute(PHX_REF_LOCK);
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
    // Removes lock/loading attributes and restores disabled/loading inputs when
    // `ref` resolves this element's lock/loading ref.
    //
    // Why `deferEvent`? `View.releaseRefs` unlocks all matching elements *before*
    // applying the reply diff and flushing `PendingPatch`, so the DOM patch sees
    // the unlocked state in a single step. Custom events (`phx:undo-lock:*` and
    // `phx:undo-loading:*`) are collected via `deferEvent` and dispatched *after*
    // patching finishes so listeners (and re-entrant handlers) observe the final
    // patched DOM rather than the stale pre-unlock DOM.
    maybeUndo(ref, phxEvent, deferEvent) {
      if (!this.isWithin(ref)) {
        dom_default.updatePrivate(this.el, PHX_PENDING_REFS, [], (pendingRefs) => {
          pendingRefs.push(ref);
          return pendingRefs;
        });
        return false;
      }
      const emit = (name, detailRef) => {
        const dispatch = () => this.el.dispatchEvent(
          new CustomEvent(name, {
            detail: { ref: detailRef, event: phxEvent },
            bubbles: true,
            cancelable: false
          })
        );
        if (deferEvent) {
          deferEvent(dispatch);
        } else {
          dispatch();
        }
      };
      const unlocked = this.undoLocks(ref, emit);
      this.undoLoading(ref, emit);
      dom_default.updatePrivate(this.el, PHX_PENDING_REFS, [], (pendingRefs) => {
        return pendingRefs.filter((pendingRef) => {
          if (this.loadingRef && this.loadingRef > pendingRef) {
            emit(`phx:undo-loading:${pendingRef}`, pendingRef);
          }
          if (this.lockRef && this.lockRef > pendingRef) {
            emit(`phx:undo-lock:${pendingRef}`, pendingRef);
          }
          return pendingRef > ref;
        });
      });
      if (this.isFullyResolvedBy(ref)) {
        this.el.removeAttribute(PHX_REF_SRC);
      }
      return unlocked;
    }
    // private
    isWithin(ref) {
      return !(this.loadingRef !== null && this.loadingRef > ref && this.lockRef !== null && this.lockRef > ref);
    }
    undoLocks(ref, emit) {
      if (!this.isLockUndoneBy(ref)) {
        return false;
      }
      this.el.removeAttribute(PHX_REF_LOCK);
      emit(`phx:undo-lock:${this.lockRef}`, ref);
      return true;
    }
    undoLoading(ref, emit) {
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
        emit(`phx:undo-loading:${this.loadingRef}`, ref);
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
    /** @internal */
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
    perform() {
      const container = dom_default.byId(this.containerId);
      if (!container) {
        return;
      }
      this.elementsToModify.forEach((elementToModify) => {
        if (elementToModify.previousElementId) {
          maybe(
            document.getElementById(elementToModify.previousElementId),
            (previousElem) => {
              maybe(
                document.getElementById(elementToModify.elementId),
                (elem) => {
                  const isInRightPlace = elem.previousElementSibling && elem.previousElementSibling.id == previousElem.id;
                  if (!isInRightPlace) {
                    previousElem.insertAdjacentElement("afterend", elem);
                  }
                }
              );
            }
          );
        } else {
          maybe(document.getElementById(elementToModify.elementId), (elem) => {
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
            document.getElementById(elemId),
            (elem) => container.insertAdjacentElement("afterbegin", elem)
          );
        });
      }
    }
  };

  // js/phoenix_live_view/pending_patch.ts
  var PendingPatch = class {
    constructor(view, phxUpdate) {
      this.view = view;
      this.patches = /* @__PURE__ */ new Map();
      this.streams = /* @__PURE__ */ new Map();
      this.parked = /* @__PURE__ */ new Map();
      /**
       * Lazy index of non-skipped `PHX_MAGIC_ID`s currently held in `patches` or
       * `streams`. Avoids scanning pending trees on every `data-phx-skip` node
       * during a diff (e.g., 3,000 unchanged function-component rows while an
       * unrelated button is locked). Invalidated on any mutation to `patches` or
       * `streams`.
       */
      this.magicIds = null;
      this.phxUpdate = phxUpdate;
      this.streamSelector = `[${phxUpdate}="${PHX_STREAM}"]`;
    }
    // Read `this.view.el` dynamically rather than caching it: when a child
    // LiveView joins or reconnects, `View` can replace `this.el` in place.
    get viewEl() {
      return this.view.el;
    }
    isEmpty() {
      return this.patches.size === 0 && this.streams.size === 0 && this.parked.size === 0;
    }
    clear() {
      this.patches.clear();
      this.streams.clear();
      this.parked.clear();
      this.magicIds = null;
    }
    deleteStream(containerId) {
      if (this.streams.delete(containerId)) {
        this.magicIds = null;
      }
    }
    get(el) {
      return this.patches.get(el);
    }
    take(el) {
      const pending = this.patches.get(el);
      if (pending) {
        this.patches.delete(el);
        this.magicIds = null;
      }
      return pending;
    }
    /**
     * Stores `toEl` as the pending server update for `fromEl`, preserving any
     * previously held non-skipped `PHX_MAGIC_ID` subtrees that `toEl` now skips.
     *
     * Returns any previously held trees that were replaced or subsumed so callers
     * can (a) still steal skipped component updates from them during the same
     * morph and (b) report components that were created and removed inside a lock
     * without ever reaching the live DOM.
     *
     * ## Why subsumption is selective
     *
     * Imagine the following DOM and sequence of events:
     *   `<div id="outer"><div id="inner"><span data-phx-m="1">v0</span></div></div>`
     *   1. `#inner` is locked. Diff 1 changes `m="1"` to `v1` -> held on `#inner`.
     *   2. `#outer` is ALSO locked later.
     *   3. Diff 2 changes `#outer` and updates `#inner`'s `m="1"` to `v2` (or
     *      leaves `m="1"` skipped with `data-phx-skip`).
     *      `toEl` for `#outer` now contains `#inner`:
     *      - `mergeSkipped(descPending, toEl)` folds `#inner`'s unapplied `v1`
     *        into `#outer`'s `toEl` if Diff 2 skipped `m="1"`.
     *      - We delete `#inner`'s separate entry from `patches` so that if
     *        `#inner` unlocks *before* `#outer`, `#inner` does not keep an older
     *        copy or fight `#outer`'s newer `toEl` when `#outer` unlocks.
     *   4. Conversely, what if Diff 2 *removed* `#inner` from `#outer`, OR `#inner`
     *      lives inside a `phx-update="stream"`, `phx-update="ignore"`, or
     *      `data-phx-skip` ancestor inside `#outer`?
     *      Then `#outer`'s `toEl` does NOT contain `#inner`'s full markup! If we
     *      deleted `#inner`'s pending patch, we would lose `#inner`'s `v1` update
     *      (which `#inner` still needs if it lives in an existing stream item or
     *      moves out with `data-phx-skip` before `#outer` unlocks). So we only
     *      subsume descendants that are actually present in `toEl` and not
     *      shielded by a stream / ignore / skipped ancestor.
     */
    hold(fromEl, toEl, fullRoot, extraRoots = [], replacedPending = []) {
      const prev = this.take(fromEl);
      const replaced = prev ? [prev] : [];
      replaced.push(
        ...this.markRemovedStreams(prev || fromEl, toEl, fullRoot || toEl, extraRoots)
      );
      this.mergeSkipped(prev, toEl);
      toEl = this.fillSkipped(toEl, replacedPending);
      const skippedMagicIds = new Set(
        this.all(toEl, `[${PHX_SKIP}][${PHX_MAGIC_ID}]`).map(
          (el) => el.getAttribute(PHX_MAGIC_ID)
        )
      );
      const toElKeys = /* @__PURE__ */ new Set();
      this.all(toEl, `[id], [${PHX_MAGIC_ID}]`).forEach((el) => {
        if (el.id)
          toElKeys.add(el.id);
        const magic = el.getAttribute(PHX_MAGIC_ID);
        if (magic)
          toElKeys.add(magic);
      });
      for (const [descEl, descPending] of Array.from(this.patches)) {
        if (descEl === fromEl || !fromEl.contains(descEl))
          continue;
        if (this.isProtectedFromSubsumption(descEl, fromEl, skippedMagicIds)) {
          continue;
        }
        const key = this.keyOf(descEl);
        const magic = descEl.getAttribute(PHX_MAGIC_ID);
        if (!(key && toElKeys.has(key) || magic && toElKeys.has(magic))) {
          continue;
        }
        this.mergeSkipped(descPending, toEl);
        this.patches.delete(descEl);
        replaced.push(descPending);
      }
      PHX_PENDING_ATTRS.forEach((attr) => toEl.removeAttribute(attr));
      PHX_EVENT_CLASSES.forEach((name) => dom_default.removeClass(toEl, name));
      this.patches.set(fromEl, toEl);
      this.magicIds = null;
      return replaced;
    }
    /**
     * Resolves any `data-phx-skip` placeholders in `toEl` whose `PHX_MAGIC_ID`
     * still has an unapplied update in another pending patch, queued stream item,
     * or `replacedPending` tree. Fast-paths in O(1) via `getMagicIds()` when no
     * non-skipped magic IDs are pending.
     */
    fillSkipped(toEl, replacedPending = []) {
      const hasPendingMagic = (this.patches.size > 0 || this.streams.size > 0) && this.getMagicIds().size > 0;
      if (!hasPendingMagic && replacedPending.length === 0) {
        return toEl;
      }
      const skipped = this.all(toEl, `[${PHX_SKIP}][${PHX_MAGIC_ID}]`);
      for (const placeholder of skipped) {
        const magicId = placeholder.getAttribute(PHX_MAGIC_ID);
        const stolen = this.takeSkippedUpdate(magicId, replacedPending, true);
        if (!stolen)
          continue;
        if (placeholder === toEl) {
          toEl = stolen;
        } else {
          placeholder.replaceWith(stolen);
        }
      }
      return toEl;
    }
    isProtectedFromSubsumption(el, ancestor, skippedMagicIds) {
      for (let node = this.parentOnPage(el); node && node !== ancestor; ) {
        if (node.matches(this.streamSelector))
          return true;
        if (dom_default.isIgnored(node, this.phxUpdate))
          return true;
        const magic = node.getAttribute(PHX_MAGIC_ID);
        if (magic && skippedMagicIds.has(magic))
          return true;
        node = this.parentOnPage(node);
      }
      return false;
    }
    componentCIDsIn(root) {
      const cids = [];
      this.all(
        root,
        `[${PHX_VIEW_REF}="${this.viewEl.id}"][${PHX_COMPONENT}]`
      ).forEach((el) => {
        const cid = parseInt(el.getAttribute(PHX_COMPONENT), 10);
        if (!Number.isNaN(cid) && !cids.includes(cid))
          cids.push(cid);
      });
      return cids;
    }
    /**
     * Whether `el` itself has an active lock.
     *
     * Note: `View.releaseRefs` always strips `PHX_REF_LOCK` from resolved
     * elements before flushing pending patches, so we never match against a bare
     * numeric `undoRef` (which would falsely bypass partial `onlyEls` unlocks or
     * another LiveView's lock sharing the same numeric ref).
     */
    isLocked(el) {
      return el.hasAttribute(PHX_REF_LOCK);
    }
    /**
     * Returns the nearest locked element within this view (following portal
     * templates), or null if none.
     */
    lockedAncestor(el, includeSelf = false) {
      let node = includeSelf ? el : this.parentOnPage(el);
      while (node) {
        if (this.isLocked(node))
          return node;
        if (node === this.viewEl)
          break;
        node = this.parentOnPage(node);
      }
      return null;
    }
    isHeld(el) {
      return this.lockedAncestor(el, false) !== null;
    }
    /**
     * Returns all elements matching `selector` in `root`, including inside
     * `<template phx-portal>` fragments.
     */
    all(root, selector) {
      const matches = [];
      if (root instanceof Element && root.matches(selector)) {
        matches.push(root);
      }
      dom_default.all(root, selector, (el) => matches.push(el));
      dom_default.all(root, `template[${PHX_PORTAL}]`, (tpl) => {
        if (dom_default.isPortalTemplate(tpl)) {
          matches.push(...this.all(tpl.content, selector));
        }
      });
      return matches;
    }
    /**
     * Copies non-skipped `PHX_MAGIC_ID` elements from `prev` into any matching
     * `PHX_SKIP` placeholders in `next`.
     *
     * Imagine the following DOM and sequence of events:
     *   `<div id="box" data-phx-ref-lock="1"><div data-phx-m="5">v0</div></div>`
     *   1. Diff 1 updates component `m="5"` to `v1`. `Rendered` emits the full
     *      `v1` markup and clears `rendered.newRender = false`. Because `#box` is
     *      locked, `v1` is held in `patches.get(#box)` — never applied to the DOM.
     *   2. Diff 2 changes a sibling inside `#box` but does NOT change `m="5"`.
     *      `Rendered` assumes the DOM already has `v1`, so it emits
     *      `<div data-phx-m="5" data-phx-skip></div>`.
     *   3. If we simply replaced `patches.get(#box)` with Diff 2's `toEl`, `v1`
     *      would be lost forever and `#box` would still show `v0` on unlock.
     *      `mergeSkipped` splices `v1` from `prev` into `next`'s placeholder.
     */
    mergeSkipped(prev, next) {
      if (!prev)
        return;
      const skipped = this.all(next, `[${PHX_SKIP}][${PHX_MAGIC_ID}]`);
      if (skipped.length === 0)
        return;
      const held = /* @__PURE__ */ new Map();
      this.all(prev, `[${PHX_MAGIC_ID}]:not([${PHX_SKIP}])`).forEach((el) => {
        held.set(el.getAttribute(PHX_MAGIC_ID), el);
      });
      if (held.size === 0)
        return;
      skipped.forEach((el) => {
        const content = held.get(el.getAttribute(PHX_MAGIC_ID));
        if (content) {
          if (el === next)
            return;
          el.replaceWith(content);
        }
      });
    }
    getMagicIds() {
      if (!this.magicIds) {
        const ids = /* @__PURE__ */ new Set();
        const selector = `[${PHX_MAGIC_ID}]:not([${PHX_SKIP}])`;
        for (const root of this.pendingRoots()) {
          this.all(root, selector).forEach((el) => {
            ids.add(el.getAttribute(PHX_MAGIC_ID));
          });
        }
        this.magicIds = ids;
      }
      return this.magicIds;
    }
    /**
     * Steals an unapplied non-skipped `PHX_MAGIC_ID` subtree out of a pending
     * patch, queued stream item, or `extraRoots` (trees replaced earlier in the
     * same morph) when that component shows up with `data-phx-skip` on an
     * unlocked branch.
     *
     * Imagine the following DOM and sequence of events:
     *   `<div id="locked" data-phx-ref-lock="1"><div id="c" data-phx-m="7">v0</div></div>`
     *   `<div id="open"></div>`
     *   1. Diff 1 updates `#c` (`m="7"`) to `v1` while `#c` is inside `#locked`.
     *      `Rendered` marks `m="7"` as up-to-date and `#locked` holds `v1`.
     *   2. Diff 2 moves `#c` from `#locked` into `#open` without changing `#c`'s
     *      assigns, so `#open`'s `toEl` contains `<div id="c" data-phx-m="7" data-phx-skip>`.
     *   3. Morphdom moves the live `#c` (still showing `v0`!) into `#open` and
     *      sees `data-phx-skip`. Without `takeSkippedUpdate`, `#c` would stay
     *      stuck at `v0` even though it is now unlocked. Stealing `v1` from
     *      `#locked`'s pending patch (or from `replacedPending`, if `#locked`
     *      was already overwritten earlier in Diff 2) lets `#open` morph `#c` to
     *      `v1` immediately, leaving a `data-phx-skip` placeholder behind.
     */
    takeSkippedUpdate(magicId, extraRoots = [], cloneRootMatch = false) {
      const hasPending = this.patches.size > 0 || this.streams.size > 0;
      if (!hasPending && extraRoots.length === 0) {
        return null;
      }
      const inPending = hasPending && this.getMagicIds().has(magicId);
      if (!inPending && extraRoots.length === 0) {
        return null;
      }
      const selector = `[${PHX_MAGIC_ID}="${CSS.escape(magicId)}"]:not([${PHX_SKIP}])`;
      const search = (root, canCloneRoot) => {
        const found = this.all(root, selector)[0];
        if (!found)
          return null;
        if (found !== root) {
          const placeholder = found.cloneNode(false);
          placeholder.setAttribute(PHX_SKIP, "");
          found.replaceWith(placeholder);
          return found;
        }
        return canCloneRoot ? found.cloneNode(true) : found;
      };
      if (inPending) {
        for (const root of this.pendingRoots()) {
          const found = search(root, cloneRootMatch);
          if (found) {
            this.magicIds = null;
            return found;
          }
        }
      }
      for (const root of extraRoots) {
        const found = search(root, false);
        if (found)
          return found;
      }
      return null;
    }
    /**
     * Extracts stream operations from `root` using `<template data-phx-stream-id>`
     * markers emitted by `Rendered.comprehensionToBuffer`.
     *
     * Why markers? LiveView's wire format sends stream ops separately from HTML
     * (keyed by an opaque stream `ref` string, NOT the container's DOM ID), and
     * a delete-only or reset-only stream emits zero `<li>` elements in the HTML.
     * Emitting a tiny `<template data-phx-stream-id="ref">` inside the stream's
     * comprehension tells us *which* container element owns *which* stream op
     * even when there are no inserted children — with zero server changes.
     *
     * Strips the markers and any matched stream item children from `root`,
     * leaving only non-stream children (such as CSS `:only-child` empty-state
     * rows) for normal morphdom reconciliation.
     */
    extractStreams(root, rawStreams) {
      const byContainer = /* @__PURE__ */ new Map();
      if (rawStreams.size === 0)
        return { byContainer, unattached: [] };
      const rawByRef = /* @__PURE__ */ new Map();
      rawStreams.forEach((stream) => rawByRef.set(String(stream[0]), stream));
      const usedRefs = /* @__PURE__ */ new Set();
      const markers = this.all(root, `[${PHX_STREAM_ID}]`);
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
            items.set(child.id, this.fillSkipped(child));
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
    /**
     * Appends a stream operation to the pending queue for `containerId`,
     * returning any previously queued item elements that were overwritten,
     * deleted, or cleared by a reset so callers can report never-shown removed
     * LiveComponents to the server.
     *
     * Two subtle rules for `reset`:
     * 1. Multi-stream containers: a real server reset (`op.ref !== ""`) only
     *    clears previously queued ops/items belonging to `op.ref`, leaving other
     *    streams sharing the same container intact. A synthetic reset from
     *    `markRemovedStreams` (`op.ref === ""`) clears all refs.
     * 2. `update_only: true` on reset: in LiveView, `stream_insert(...,
     *    update_only: true)` after `reset: true` keeps an item only if it existed
     *    *before* the reset (e.g. via prior queued inserts). In that case we keep
     *    earlier ops in `pending.ops` so `simulateStream` knows the pre-reset ID
     *    set when replaying.
     */
    queueStream(containerId, op) {
      this.magicIds = null;
      const dropped = [];
      let pending = this.streams.get(containerId);
      if (!pending) {
        pending = { ops: [], items: /* @__PURE__ */ new Map(), itemRefs: /* @__PURE__ */ new Map() };
        this.streams.set(containerId, pending);
      }
      if (op.reset) {
        const hasUpdateOnly = op.inserts.some((ins) => ins.updateOnly);
        if (op.ref === "") {
          pending.items.forEach((prevEl, id) => {
            const nextEl = op.items.get(id);
            if (nextEl)
              this.mergeSkipped(prevEl, nextEl);
            dropped.push(prevEl);
          });
          pending.ops = hasUpdateOnly ? [...pending.ops, op] : [op];
          pending.items = new Map(op.items);
          pending.itemRefs = /* @__PURE__ */ new Map();
          op.items.forEach((_el, id) => pending.itemRefs.set(id, op.ref));
        } else {
          pending.ops.push(op);
          for (const [id, prevEl] of Array.from(pending.items)) {
            if (pending.itemRefs.get(id) === op.ref) {
              const nextEl = op.items.get(id);
              if (nextEl)
                this.mergeSkipped(prevEl, nextEl);
              pending.items.delete(id);
              pending.itemRefs.delete(id);
              dropped.push(prevEl);
            }
          }
          op.items.forEach((el, id) => {
            const prevEl = pending.items.get(id);
            if (prevEl) {
              this.mergeSkipped(prevEl, el);
              dropped.push(prevEl);
            }
            pending.items.set(id, el);
            pending.itemRefs.set(id, op.ref);
          });
        }
      } else {
        pending.ops.push(op);
        for (const id of op.deleteIds) {
          if (!op.items.has(id)) {
            const prevEl = pending.items.get(id);
            if (prevEl) {
              dropped.push(prevEl);
              pending.items.delete(id);
              pending.itemRefs.delete(id);
            }
          }
        }
        op.items.forEach((el, id) => {
          const prevEl = pending.items.get(id);
          if (prevEl) {
            this.mergeSkipped(prevEl, el);
            dropped.push(prevEl);
          }
          pending.items.set(id, el);
          pending.itemRefs.set(id, op.ref);
        });
      }
      return dropped;
    }
    /**
     * Simulates a sequence of stream operations on an ordered list of existing
     * stream item IDs (excluding non-stream children like empty-state rows).
     *
     * Why a pure ID-array simulation instead of mutating DOM nodes directly?
     * 1. When a stream is locked across multiple diffs (e.g. insert at 0, update
     *    an item, delete another, apply a negative limit, then reset), replaying
     *    the queued `StreamOp[]` against the container's *current* live stream IDs
     *    computes the exact final order, survivors, and `touched` set in one pass.
     * 2. Untouched rows (not in `touched`) are never re-morphed or destroyed, so
     *    their client state and hooks stay intact.
     * 3. The exact same simulator handles normal unlocked stream updates too (a
     *    1-op list), eliminating duplicate stream ordering/limiting logic.
     *
     * Uses a companion `idSet` for O(1) membership checks and a reversed `front`
     * buffer for O(1) batch `at: 0` prepends so bulk inserts (e.g. 8,000 rows)
     * stay O(N) rather than O(N^2).
     */
    static simulateStream(initialIds, ops, mergedItems, initialRefById) {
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
    /**
     * Returns the pending element(s) for a LiveComponent CID if it currently
     * lives inside any pending patch or queued stream item.
     *
     * Why update *every* matching occurrence instead of stopping at the first?
     * Imagine the following DOM and sequence of events:
     *   `<div id="outer"><div id="inner"><div data-phx-component="1">v0</div></div></div>`
     *   1. `#inner` is locked. Diff 1 changes CID 1 to `v1` -> held in
     *      `patches.get(#inner)`.
     *   2. `#outer` is also locked, and a full diff updates `#outer` while
     *      `#inner` stays protected (e.g., `#inner` is inside a stream item or
     *      a separate locked branch). Both pending trees can reference CID 1.
     *   3. A targeted component-only diff updates CID 1 to `v2`.
     *   If `replace` only updated the first match (`#inner`) and left the outer
     *   pending tree at `v1`, then unlocking `#outer` later would overwrite `v2`
     *   with stale `v1`. Updating every occurrence keeps all pending trees in sync.
     */
    findComponent(cid) {
      if (this.patches.size === 0 && this.streams.size === 0)
        return null;
      const selector = `[${PHX_VIEW_REF}="${this.viewEl.id}"][${PHX_COMPONENT}="${cid}"]`;
      const matches = [];
      for (const [liveEl, root] of this.patches) {
        const found = this.all(root, selector)[0];
        if (found) {
          matches.push({
            el: found,
            apply: (next) => {
              if (found === root) {
                this.patches.set(liveEl, next);
              } else {
                found.replaceWith(next);
              }
            }
          });
        }
      }
      for (const pending of this.streams.values()) {
        for (const [id, item] of pending.items) {
          const found = this.all(item, selector)[0];
          if (found) {
            matches.push({
              el: found,
              apply: (next) => {
                if (found === item) {
                  pending.items.set(id, next);
                } else {
                  found.replaceWith(next);
                }
              }
            });
          }
        }
      }
      if (matches.length === 0)
        return null;
      return {
        el: matches[0].el,
        replace: (next) => {
          for (const m of matches) {
            this.mergeSkipped(m.el, next);
          }
          matches.forEach((m, i) => {
            m.apply(i === 0 ? next : next.cloneNode(true));
          });
          this.magicIds = null;
        }
      };
    }
    /**
     * Finds a LiveComponent CID living inside a parked subtree (for example, a
     * nested card inside an unchanged wrapper component that was parked while
     * waiting for a locked destination — the pending tree only has a skipped
     * placeholder for the wrapper, while the card itself is inside `parked`).
     */
    findComponentInParked(cid) {
      if (this.parked.size === 0)
        return null;
      const selector = `[${PHX_VIEW_REF}="${this.viewEl.id}"][${PHX_COMPONENT}="${cid}"]`;
      return this.findInParked(selector)[0] || null;
    }
    hasComponent(cid) {
      return this.findComponent(cid) !== null || this.findComponentInParked(cid) !== null;
    }
    /**
     * Checks whether a live element `liveEl` inside a locked ancestor `lock` is
     * still alive on the server even though it does not appear directly in
     * `patches.get(lock)`.
     *
     * Imagine the following DOM and sequence of events:
     *   `<div id="locked" data-phx-ref-lock="1">`
     *     `<ul id="items" phx-update="stream">`
     *       `<li id="item-1"><div data-phx-component="2">v0</div></li>`
     *     `</ul>`
     *   `</div>`
     *   1. Diff 1 updates an unrelated header inside `#locked`. Because `#items`
     *      is a stream, the server's `toEl` for `#locked` renders an *empty*
     *      `<ul id="items" phx-update="stream"></ul>` (existing stream rows are
     *      never re-sent).
     *   2. Diff 2 is a component-only diff for CID 2 (`v1`).
     *   3. `View.patchPendingComponent` looks for CID 2 inside `patches.get(#locked)`
     *      and doesn't find it! Normally, absence from `patches.get(#locked)` means
     *      Diff 1 removed CID 2 from `#locked` (so we should drop Diff 2 and call
     *      `rendered.resetRender(2)`).
     *   4. Here, however, CID 2 is still alive because it sits inside `#items` (a
     *      stream container that *is* still present in `patches.get(#locked)`).
     *      The same holds if an ancestor between `liveEl` and `lock` has
     *      `phx-update="ignore"` or is represented as `data-phx-skip` in
     *      `patches.get(#locked)`.
     */
    isProtectedInLockedAncestor(liveEl, lock) {
      const pending = this.patches.get(lock);
      if (!pending)
        return true;
      for (let node = liveEl; node && node !== lock; ) {
        if (node.matches(this.streamSelector)) {
          if (node.id && this.all(pending, `#${CSS.escape(node.id)}`).length > 0) {
            return true;
          }
        }
        if (dom_default.isIgnored(node, this.phxUpdate)) {
          return true;
        }
        const magicId = node.getAttribute(PHX_MAGIC_ID);
        if (magicId && this.all(
          pending,
          `[${PHX_MAGIC_ID}="${CSS.escape(magicId)}"][${PHX_SKIP}]`
        ).length > 0) {
          return true;
        }
        node = this.parentOnPage(node);
      }
      return false;
    }
    /** Key used for parking/restoring elements across pending boundaries. */
    keyOf(el) {
      if (dom_default.private(el, "clientsideIdAttribute")) {
        return el.getAttribute(PHX_MAGIC_ID);
      }
      return el.id || el.getAttribute(PHX_MAGIC_ID);
    }
    /**
     * Collects all element IDs and `PHX_MAGIC_ID`s currently referenced by
     * *reachable* pending patches and queued stream items, and drops any
     * unreachable detached pending patches.
     *
     * ## Why fixed-point reachability is needed
     *
     * Imagine two different scenarios where a locked element `#box` becomes
     * detached (`!box.isConnected`) during a diff:
     *
     * Scenario A — Genuinely removed while locked:
     *   `<div id="wrap"><div id="box" data-phx-ref-lock="1">v0</div></div>`
     *   1. Diff 1 updates `#box` to `v1` -> `patches.set(#box, toEl_v1)`.
     *   2. Diff 2 removes `#box` from `#wrap` (`#wrap` is unlocked, so morphdom
     *      detaches `#box`).
     *   Notice that `toEl_v1` in `patches.get(#box)` STILL has `id="box"`! If we
     *   blindly treated every entry in `this.patches` as a root of `refs`, `#box`
     *   would keep *itself* alive in `parked` forever — a self-referential leak!
     *
     * Scenario B — Detached locked element that moved into *another* lock:
     *   `<div id="a"><div id="box" data-phx-ref-lock="1">v0</div></div>`
     *   `<div id="b" data-phx-ref-lock="2"></div>`
     *   1. Diff 1 updates `#box` to `v1` -> `patches.set(#box, toEl_v1)`.
     *   2. Diff 2 moves `#box` from unlocked `#a` into locked `#b`.
     *      Morphdom detaches `#box` from `#a`, while `#b` (still connected!)
     *      holds a `toEl` that references `id="box"`.
     *
     * Starting from *connected* patches/streams and expanding to detached patches
     * only when the detached element (or one of its parked ancestors) is already
     * in `refs` keeps Scenario B alive (along with anything `toEl_v1` references)
     * while cleanly dropping and discarding Scenario A.
     */
    reachablePending(pendingRemoved = []) {
      const refs = /* @__PURE__ */ new Set();
      const addKeysFrom = (root) => {
        this.all(root, `[id], [${PHX_MAGIC_ID}]`).forEach((el) => {
          if (el.id)
            refs.add(el.id);
          const magic = el.getAttribute(PHX_MAGIC_ID);
          if (magic)
            refs.add(magic);
        });
      };
      const visitedPatches = /* @__PURE__ */ new Set();
      const detachedPatches = [];
      for (const [liveEl, root] of this.patches) {
        if (liveEl.isConnected) {
          visitedPatches.add(liveEl);
          addKeysFrom(root);
        } else {
          detachedPatches.push([liveEl, root]);
        }
      }
      const visitedStreams = /* @__PURE__ */ new Set();
      const detachedStreams = [];
      for (const [containerId, pending] of this.streams) {
        const byId = document.getElementById(containerId);
        const live = (byId && this.view.ownsElement(byId) ? byId : null) || (!this.viewEl.isConnected ? this.viewEl.querySelector(`#${CSS.escape(containerId)}`) : null);
        if (live) {
          visitedStreams.add(containerId);
          for (const item of pending.items.values())
            addKeysFrom(item);
        } else {
          detachedStreams.push([containerId, pending]);
        }
      }
      const parkedRoots = /* @__PURE__ */ new Set();
      for (const el of this.parked.values())
        parkedRoots.add(el);
      for (const el of pendingRemoved) {
        if (!el.isConnected)
          parkedRoots.add(el);
      }
      const isReferencedOrNested = (el) => {
        for (let node = el; node; node = node.parentElement) {
          const key = this.keyOf(node);
          const magic = node.getAttribute(PHX_MAGIC_ID);
          if (key && refs.has(key) || magic && refs.has(magic))
            return true;
        }
        return false;
      };
      const isContainerInReachableDetached = (containerId) => {
        if (refs.has(containerId))
          return true;
        if (parkedRoots.size === 0)
          return false;
        const selector = `#${CSS.escape(containerId)}`;
        for (const root of parkedRoots) {
          const match = root.id === containerId ? root : this.all(root, selector)[0];
          if (match && isReferencedOrNested(match))
            return true;
        }
        return false;
      };
      let grew = true;
      while (grew && (detachedPatches.length > 0 || detachedStreams.length > 0)) {
        grew = false;
        for (const [liveEl, root] of detachedPatches) {
          if (visitedPatches.has(liveEl))
            continue;
          if (isReferencedOrNested(liveEl)) {
            visitedPatches.add(liveEl);
            addKeysFrom(root);
            grew = true;
          }
        }
        for (const [containerId, pending] of detachedStreams) {
          if (visitedStreams.has(containerId))
            continue;
          if (isContainerInReachableDetached(containerId)) {
            visitedStreams.add(containerId);
            for (const item of pending.items.values())
              addKeysFrom(item);
            grew = true;
          }
        }
      }
      const dropped = [];
      for (const [liveEl, root] of detachedPatches) {
        if (!visitedPatches.has(liveEl)) {
          this.patches.delete(liveEl);
          this.magicIds = null;
          dropped.push(root);
        }
      }
      for (const [containerId, pending] of detachedStreams) {
        if (!visitedStreams.has(containerId)) {
          this.streams.delete(containerId);
          this.magicIds = null;
          for (const item of pending.items.values())
            dropped.push(item);
        }
      }
      return { refs, dropped };
    }
    /** Collects all keys currently referenced in pending patches and stream items. */
    referencedKeys() {
      return this.reachablePending().refs;
    }
    park(el) {
      const key = this.keyOf(el);
      if (!key)
        return;
      el.remove();
      this.parked.set(key, el);
      const magic = el.getAttribute(PHX_MAGIC_ID);
      if (magic && magic !== key)
        this.parked.set(magic, el);
    }
    /**
     * Restores a previously parked live element matching `el`'s ID or magic ID.
     *
     * Checks both top-level parked entries and descendants of parked subtrees:
     * imagine a parent `#p` and its child `#c` both moved into a locked region
     * (so `#p` was parked as a whole subtree, carrying `#c` inside it), and then
     * a later diff moves `#c` out to an unlocked parent while `#p` stays parked.
     * Finding `#c` inside `#p` and detaching it lets `#c` keep its live DOM node
     * and hook state on the unlocked branch.
     */
    takeParked(el) {
      if (this.parked.size === 0)
        return null;
      const key = this.keyOf(el);
      const magic = el.getAttribute(PHX_MAGIC_ID);
      const direct = key && this.parked.get(key) || magic && this.parked.get(magic) || null;
      if (direct) {
        this.deleteParked(direct);
        return direct;
      }
      const selectors = [];
      if (el.id)
        selectors.push(`#${CSS.escape(el.id)}`);
      if (magic)
        selectors.push(`[${PHX_MAGIC_ID}="${CSS.escape(magic)}"]`);
      if (selectors.length === 0)
        return null;
      const found = this.findInParked(selectors.join(","))[0] || null;
      if (found)
        found.remove();
      return found;
    }
    deleteParked(el) {
      for (const [k, v] of this.parked) {
        if (v === el)
          this.parked.delete(k);
      }
    }
    /**
     * Finds `el` or its outermost descendants whose keys are in `refs`, detaching
     * and parking them so they survive removal of an unreferenced wrapper.
     */
    parkReferenced(el, refs) {
      if (refs.size === 0)
        return false;
      const key = this.keyOf(el);
      const magic = el.getAttribute(PHX_MAGIC_ID);
      if (key && refs.has(key) || magic && refs.has(magic)) {
        this.park(el);
        return true;
      }
      for (const child of Array.from(el.children)) {
        this.parkReferenced(child, refs);
      }
      return false;
    }
    /**
     * Discards any parked elements whose keys are no longer referenced by any
     * pending patch or queued stream item.
     */
    gcParked(onDiscard, knownRefs) {
      if (this.parked.size === 0)
        return;
      const refs = knownRefs != null ? knownRefs : this.referencedKeys();
      const seen = /* @__PURE__ */ new Set();
      for (const el of this.parked.values()) {
        if (seen.has(el))
          continue;
        seen.add(el);
        const key = this.keyOf(el);
        const magic = el.getAttribute(PHX_MAGIC_ID);
        if (key && refs.has(key) || magic && refs.has(magic))
          continue;
        this.deleteParked(el);
        onDiscard(el);
      }
    }
    /**
     * Returns live elements with pending patches that are no longer held by any
     * lock, ordered outermost-first so an outer patch subsumes inner ones.
     */
    readyPatches() {
      if (this.patches.size === 0)
        return [];
      const ready = [];
      for (const el of this.patches.keys()) {
        if (!el.isConnected)
          continue;
        if (!this.lockedAncestor(el, true)) {
          ready.push(el);
        }
      }
      ready.sort(
        (a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
      );
      return ready;
    }
    /** Finds elements matching `selector` inside all parked subtrees. */
    findInParked(selector) {
      if (this.parked.size === 0)
        return [];
      const seen = /* @__PURE__ */ new Set();
      const results = [];
      for (const el of this.parked.values()) {
        if (seen.has(el))
          continue;
        seen.add(el);
        results.push(...this.all(el, selector));
      }
      return results;
    }
    /**
     * Injects a synthetic `reset: true` into a stream's pending queue when that
     * stream container existed in `prev` (the frozen DOM or previous pending
     * `toEl`) and is absent from `next`.
     *
     * Imagine the following DOM and sequence of events:
     *   `<div id="locked" data-phx-ref-lock="1">`
     *     `<ul id="feed" phx-update="stream"><li id="feed-1">old</li></ul>`
     *   `</div>`
     *   1. Diff 1 hides `#feed` (`:if={@show}` becomes `false`). Because `#locked`
     *      is frozen, `#feed` and `#feed-1` remain on the live DOM.
     *   2. Diff 2 shows `#feed` again (`:if={@show}` becomes `true`) and streams
     *      a single new item `#feed-2` (no explicit `reset: true` on the wire
     *      because on the server `#feed` was freshly mounted!).
     *   3. `#locked` unlocks. Morphdom matches the live `<ul id="feed">` (which
     *      still contains `#feed-1`!) against Diff 2's `<ul id="feed">`.
     *      Without the synthetic `reset: true` queued in step 1, `applyStream`
     *      would append `#feed-2` next to stale `#feed-1`.
     *
     * Three cases where absence from `next` does NOT mean the stream was removed:
     * - The stream moved out of `#locked` to another part of the same diff
     *   (`fullRoot` still contains `#feed`).
     * - The stream moved inside a newly inserted stream row in the same diff
     *   (`extraRoots` — because `extractStreams` already pulled those stream rows
     *   out of `fullRoot` before morphdom ran!).
     * - The stream lives inside a `data-phx-skip` component or `phx-update="ignore"`
     *   ancestor in `next`, `fullRoot`, or `extraRoots`.
     */
    markRemovedStreams(prev, next, fullRoot, extraRoots = []) {
      const prevStreams = this.all(prev, this.streamSelector);
      if (prevStreams.length === 0)
        return [];
      const searchRoots = [next];
      if (fullRoot !== next)
        searchRoots.push(fullRoot);
      for (const extra of extraRoots)
        searchRoots.push(extra);
      const nextIds = /* @__PURE__ */ new Set();
      const skippedMagicIds = /* @__PURE__ */ new Set();
      for (const root of searchRoots) {
        for (const el of this.all(root, this.streamSelector)) {
          if (el.id)
            nextIds.add(el.id);
        }
        for (const el of this.all(root, `[${PHX_SKIP}][${PHX_MAGIC_ID}]`)) {
          skippedMagicIds.add(el.getAttribute(PHX_MAGIC_ID));
        }
      }
      const isSkippedInNext = (el) => {
        for (let node = el; node && node !== prev; ) {
          if (node !== el && node.matches(this.streamSelector) && node.id && nextIds.has(node.id)) {
            return true;
          }
          const magic = node.getAttribute(PHX_MAGIC_ID);
          if (magic && skippedMagicIds.has(magic))
            return true;
          if (dom_default.isIgnored(node, this.phxUpdate))
            return true;
          node = node.parentElement;
        }
        return false;
      };
      const dropped = [];
      for (const s of prevStreams) {
        if (s.id && !nextIds.has(s.id) && !isSkippedInNext(s)) {
          dropped.push(
            ...this.queueStream(s.id, {
              ref: "",
              inserts: [],
              deleteIds: [],
              reset: true,
              items: /* @__PURE__ */ new Map()
            })
          );
        }
      }
      return dropped;
    }
    isInsideParked(el) {
      for (const parkedEl of this.parked.values()) {
        if (parkedEl === el || parkedEl.contains(el))
          return true;
      }
      return false;
    }
    *pendingRoots() {
      for (const root of this.patches.values())
        yield root;
      for (const pending of this.streams.values()) {
        for (const item of pending.items.values())
          yield item;
      }
    }
    parentOnPage(el) {
      const portal = el.getAttribute(PHX_TELEPORTED_SRC);
      return portal ? document.getElementById(portal) : el.parentElement;
    }
  };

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
      this.targetContainer = targetCID ? view.getComponent(targetCID) : container;
      this.beforeUpdatedCallbacks = [];
      this.afterAddedCallbacks = [];
      this.afterUpdatedCallbacks = [];
      this.afterPhxChildAddedCallbacks = [];
      this.afterDiscardedCallbacks = [];
      this.afterTransitionsDiscardedCallbacks = [];
      this.withChildren = (_a = opts.withChildren) != null ? _a : false;
      this.streamsOnly = (_b = opts.streamsOnly) != null ? _b : false;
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
      const { view, liveSocket, html, container } = this;
      const reportError = (code, message, metadata, context) => view.logError(code, message, metadata, context);
      const targetContainer = this.targetContainer;
      const pending = view.pendingPatch;
      const rawHtml = typeof html === "string" ? html : "";
      const toRoot = this.streamsOnly ? null : this.parseRoot(html);
      if (!this.streamsOnly && !toRoot)
        return true;
      const { byContainer: incomingStreams } = toRoot instanceof Element ? pending.extractStreams(toRoot, this.streams) : { byContainer: /* @__PURE__ */ new Map() };
      const allIncomingStreamItems = [];
      incomingStreams.forEach((ops) => {
        ops.forEach((op) => {
          op.inserts.forEach((ins) => {
            this.streamInserts[ins.id] = ins;
          });
          op.items.forEach((el) => allIncomingStreamItems.push(el));
        });
      });
      if (targetContainer === view.el && !this.withChildren && toRoot instanceof Element && pending.isLocked(targetContainer)) {
        incomingStreams.forEach((ops, containerId) => {
          ops.forEach((op) => {
            pending.queueStream(containerId, op).forEach((prev) => view.trackReplacedPending(prev));
          });
        });
        pending.hold(targetContainer, toRoot, toRoot, allIncomingStreamItems).forEach((prev) => view.trackReplacedPending(prev));
        return true;
      }
      const focused = liveSocket.getActiveElement();
      const { selectionStart, selectionEnd } = focused && dom_default.hasSelectionRange(focused) ? focused : {};
      const phxUpdate = liveSocket.binding(PHX_UPDATE);
      const phxViewportTop = liveSocket.binding(PHX_VIEWPORT_TOP);
      const phxViewportBottom = liveSocket.binding(PHX_VIEWPORT_BOTTOM);
      const phxTriggerExternal = liveSocket.binding(PHX_TRIGGER_ACTION);
      const phxPatchFocused = liveSocket.binding(PHX_PATCH_FOCUSED);
      const added = [];
      const updates = [];
      const appendPrependUpdates = [];
      const afterMorph = [];
      const replacedPending = [];
      const restoredNodes = /* @__PURE__ */ new WeakSet();
      let portalCallbacks = [];
      let externalFormTriggered = null;
      const notifyAddedEl = (el) => {
        if (restoredNodes.has(el))
          return;
        if (!(el instanceof Element)) {
          added.push(el);
          return;
        }
        if (dom_default.isPortalTemplate(el)) {
          portalCallbacks.push(() => this.teleport(el, morph));
        }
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
          el = this.handleRuntimeHook(el, rawHtml);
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
      const restoreDescendants = (el, morphRoot, doMorph) => {
        const hasRestorables = view.hasRestorables();
        if (!hasRestorables && morphRoot === view.el)
          return;
        let child = el.firstElementChild;
        while (child) {
          const current = child;
          const next = current.nextElementSibling;
          if (hasRestorables || current.id || current.hasAttribute(PHX_COMPONENT)) {
            const restored = this.takeRestorable(
              current,
              morphRoot,
              restoredNodes
            );
            if (restored && restored.nodeName === current.nodeName) {
              current.replaceWith(restored);
              restoredNodes.add(restored);
              afterMorph.push(() => doMorph(restored, current, true));
              child = next;
              continue;
            }
          }
          if (current.firstElementChild && hasRestorables) {
            let live = current.id ? this.findLiveElement(current.id) : null;
            if (!live) {
              const magic = current.getAttribute(PHX_MAGIC_ID);
              if (magic) {
                const found = document.querySelector(
                  `[${PHX_MAGIC_ID}="${CSS.escape(magic)}"]`
                );
                if (found && this.view.ownsElement(found))
                  live = found;
              }
            }
            if (live && pending.isLocked(live)) {
              child = next;
              continue;
            }
          }
          if (current.firstElementChild) {
            restoreDescendants(current, morphRoot, doMorph);
          }
          child = next;
        }
      };
      const morph = (morphTarget, source, withChildren = this.withChildren) => {
        const morphCallbacks = {
          // normally, we are running with childrenOnly, as the patch HTML for a LV
          // does not include the LV attrs (data-phx-session, etc.)
          // when we are patching a live component, we do want to patch the root element as well
          childrenOnly: morphTarget.getAttribute(PHX_COMPONENT) === null && !withChildren,
          keyedRoot: morphTarget.getAttribute(PHX_COMPONENT) != null,
          getNodeKey: (node) => {
            if (!(node instanceof Element))
              return null;
            if (dom_default.isPhxDestroyed(node)) {
              return null;
            }
            if (isJoinPatch) {
              return node.id;
            }
            if (dom_default.private(node, "clientsideIdAttribute")) {
              return node.getAttribute(PHX_MAGIC_ID);
            }
            return node.id || node.getAttribute(PHX_MAGIC_ID);
          },
          // skip indexing from children when container is stream
          skipFromChildren: (from) => {
            return from.getAttribute(phxUpdate) === PHX_STREAM;
          },
          onBeforeElChildrenUpdated: (fromEl, toEl) => {
            if (fromEl.getAttribute(phxUpdate) === PHX_STREAM && toEl.children.length === 0) {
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
            const restored = this.takeRestorable(el, morphTarget, restoredNodes);
            if (restored && restored.nodeName === el.nodeName) {
              restoredNodes.add(restored);
              afterMorph.push(() => morph(restored, el, true));
              return restored;
            }
            let addedEl = el;
            if (this.skipCIDSibling(addedEl) && addedEl.hasAttribute(PHX_MAGIC_ID)) {
              const stolen = pending.takeSkippedUpdate(
                addedEl.getAttribute(PHX_MAGIC_ID),
                replacedPending
              );
              if (stolen)
                addedEl = stolen;
            } else if (pending.patches.size > 0 || pending.streams.size > 0 || replacedPending.length > 0) {
              pending.all(addedEl, `[${PHX_SKIP}][${PHX_MAGIC_ID}]`).forEach((skipped) => {
                if (skipped === addedEl)
                  return;
                const stolen = pending.takeSkippedUpdate(
                  skipped.getAttribute(PHX_MAGIC_ID),
                  replacedPending
                );
                if (stolen)
                  skipped.replaceWith(stolen);
              });
            }
            dom_default.maintainPrivateHooks(
              addedEl,
              addedEl,
              phxViewportTop,
              phxViewportBottom
            );
            restoreDescendants(addedEl, morphTarget, morph);
            return addedEl;
          },
          onNodeAdded: (el) => notifyAddedEl(el),
          onNodeDiscarded: (el) => this.onNodeDiscarded(el, isJoinPatch),
          onBeforeNodeDiscarded: (el) => {
            if (!(el instanceof Element)) {
              return true;
            }
            if (el.getAttribute(PHX_PRUNE) !== null) {
              return true;
            }
            if (el.parentElement !== null && (dom_default.isPhxUpdate(el.parentElement, phxUpdate, [PHX_STREAM]) || el.id && dom_default.isPhxUpdate(el.parentElement, phxUpdate, [
              "append",
              "prepend"
            ]))) {
              return false;
            }
            if (el.getAttribute(PHX_TELEPORTED_REF)) {
              return false;
            }
            if (this.maybePendingRemove(el)) {
              return false;
            }
            if (this.skipCIDSibling(el)) {
              return false;
            }
            if (this.afterDiscardedCallbacks.length > 0 && el.parentElement && !el.parentElement.isConnected) {
              return false;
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
              const magicId = toEl.getAttribute(PHX_MAGIC_ID);
              if (pending.isLocked(fromEl)) {
                if (magicId) {
                  const stolen = pending.takeSkippedUpdate(
                    magicId,
                    replacedPending
                  );
                  if (stolen) {
                    pending.hold(
                      fromEl,
                      stolen,
                      stolen,
                      allIncomingStreamItems,
                      replacedPending
                    ).forEach((prev) => {
                      replacedPending.push(prev);
                      view.trackReplacedPending(prev);
                    });
                  }
                }
                return false;
              }
              const held = pending.take(fromEl);
              if (held) {
                afterMorph.push(() => morph(fromEl, held, true));
                return false;
              }
              if (magicId) {
                const stolen = pending.takeSkippedUpdate(magicId, replacedPending);
                if (stolen) {
                  afterMorph.push(() => morph(fromEl, stolen, true));
                }
              }
              return false;
            }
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
            if (pending.isLocked(fromEl)) {
              pending.all(toEl, `[${phxUpdate}="${PHX_STREAM}"]`).forEach((streamEl) => {
                if (streamEl.id && incomingStreams.has(streamEl.id)) {
                  incomingStreams.get(streamEl.id).forEach((op) => {
                    pending.queueStream(streamEl.id, op).forEach((prev) => {
                      replacedPending.push(prev);
                      view.trackReplacedPending(prev);
                    });
                  });
                  incomingStreams.delete(streamEl.id);
                }
              });
              pending.hold(
                fromEl,
                toEl,
                toRoot instanceof Element ? toRoot : toEl,
                allIncomingStreamItems,
                replacedPending
              ).forEach((prev) => {
                replacedPending.push(prev);
                view.trackReplacedPending(prev);
              });
              return false;
            }
            pending.mergeSkipped(pending.take(fromEl), toEl);
            const freshMagicId = toEl.getAttribute(PHX_MAGIC_ID);
            if (freshMagicId && (pending.patches.size > 0 || pending.streams.size > 0)) {
              const stale = pending.takeSkippedUpdate(freshMagicId);
              if (stale) {
                pending.mergeSkipped(stale, toEl);
                replacedPending.push(stale);
              }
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
              if (dom_default.isPhxUpdate(toEl, phxUpdate, ["append", "prepend"])) {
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
        index_default(morphTarget, source, morphCallbacks);
      };
      const applyStream = (liveContainer, pendingStream) => {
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
        const { ids, touched, refById, items } = PendingPatch.simulateStream(
          initialIds,
          pendingStream.ops,
          pendingStream.items,
          initialRefById
        );
        const finalSet = new Set(ids);
        for (const [id, child] of liveMap) {
          if (!finalSet.has(id)) {
            this.removeEl(child);
          }
        }
        for (const [id, itemEl] of items) {
          if (!finalSet.has(id)) {
            replacedPending.push(itemEl);
            view.trackReplacedPending(itemEl);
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
            const ref = refById.get(id);
            if (ref)
              this.setStreamRef(itemEl, ref);
            const restorable = this.takeRestorable(
              itemEl,
              liveContainer,
              restoredNodes
            );
            if (restorable && restorable.nodeName === itemEl.nodeName) {
              if (ref)
                this.setStreamRef(restorable, ref);
              afterMorph.push(() => morph(restorable, itemEl, true));
              node = restorable;
            } else {
              dom_default.maintainPrivateHooks(
                itemEl,
                itemEl,
                phxViewportTop,
                phxViewportBottom
              );
              restoreDescendants(itemEl, liveContainer, morph);
              node = itemEl;
              isNewDetached = true;
            }
          }
          if (node) {
            if (isNewDetached) {
              if (!frag)
                frag = document.createDocumentFragment();
              frag.insertBefore(node, frag.firstChild);
              fragAdded.push(node);
            } else {
              flushFrag();
              if (node.parentElement !== liveContainer || node.nextElementSibling !== anchor) {
                this.moveOrInsertBefore(liveContainer, node, anchor);
              }
              anchor = node;
            }
          }
        }
        flushFrag();
      };
      this.trackBeforeUpdated(container, container);
      liveSocket.time("morphdom", () => {
        if (isJoinPatch) {
          const nonStreamIds = /* @__PURE__ */ new Set();
          if (toRoot instanceof Element) {
            pending.all(toRoot, `[${phxUpdate}="${PHX_STREAM}"]`).forEach((s) => {
              Array.from(s.children).forEach((c) => {
                if (c.id)
                  nonStreamIds.add(c.id);
              });
            });
          }
          dom_default.all(this.container, `[${phxUpdate}=${PHX_STREAM}]`).filter((el) => this.view.ownsElement(el)).forEach((el) => {
            Array.from(el.children).forEach((child) => {
              if (child.id && nonStreamIds.has(child.id))
                return;
              if (child.id && this.streamInserts[child.id]) {
                child.remove();
                this.view.stageRestorable(child);
              } else {
                this.removeEl(child);
              }
            });
          });
        }
        if (!this.streamsOnly && toRoot) {
          morph(targetContainer, toRoot);
        }
        while (afterMorph.length > 0) {
          const pendingAfter = afterMorph.splice(0);
          pendingAfter.forEach((fn) => fn());
        }
        incomingStreams.forEach((ops, containerId) => {
          ops.forEach((op) => {
            pending.queueStream(containerId, op).forEach((prev) => {
              replacedPending.push(prev);
              view.trackReplacedPending(prev);
            });
          });
        });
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
          for (const [containerId, pendingStream] of Array.from(pending.streams)) {
            const liveContainer = this.findLiveElement(containerId);
            if (!liveContainer)
              continue;
            if (pending.lockedAncestor(liveContainer, true)) {
              continue;
            }
            pending.deleteStream(containerId);
            applyStream(liveContainer, pendingStream);
            progressed = true;
          }
          if (afterMorph.length > 0) {
            const pendingAfter = afterMorph.splice(0);
            pendingAfter.forEach((fn) => fn());
            progressed = true;
          }
        }
        this.view.portalElementIds.forEach((id) => {
          const el = document.getElementById(id);
          if (el) {
            const srcId = el.getAttribute(PHX_TELEPORTED_SRC);
            if (srcId) {
              const source = document.getElementById(srcId) || pending.findInParked(`#${CSS.escape(srcId)}`)[0];
              if (!source) {
                el.remove();
                this.onNodeDiscarded(el);
                this.view.dropPortalElementId(id);
              }
            }
          }
        });
      });
      if (liveSocket.isDebugEnabled()) {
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
          appendPrependUpdates.forEach((update) => update.perform());
        });
      }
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
    onNodeDiscarded(el, isJoinPatch = false) {
      if (isJoinPatch || this.afterDiscardedCallbacks.length === 0) {
        if (dom_default.isPhxChild(el) || dom_default.isPhxSticky(el)) {
          this.liveSocket.destroyViewByEl(el);
        }
      }
      this.trackAfterDiscarded(el);
    }
    maybePendingRemove(node) {
      if (node.getAttribute && node.getAttribute(this.phxRemove) !== null) {
        if (!dom_default.private(node, "pendingRemove")) {
          dom_default.putPrivate(node, "pendingRemove", true);
          this.pendingRemoves.push(node);
        }
        return true;
      } else {
        return false;
      }
    }
    removeEl(el) {
      if (!this.maybePendingRemove(el)) {
        el.remove();
        this.onNodeDiscarded(el);
      }
    }
    setStreamRef(el, ref) {
      dom_default.putSticky(
        el,
        PHX_STREAM_REF,
        (el2) => el2.setAttribute(PHX_STREAM_REF, ref)
      );
    }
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
    }
    parseRoot(input) {
      if (typeof input === "string") {
        const tpl = document.createElement("template");
        tpl.innerHTML = input.trim();
        return tpl.content.firstChild;
      }
      if (input.nodeType === Node.DOCUMENT_FRAGMENT_NODE) {
        return input.firstChild;
      }
      return input;
    }
    findLiveElement(id) {
      const byId = document.getElementById(id);
      if (byId && this.view.ownsElement(byId))
        return byId;
      if (!this.view.el.isConnected) {
        return this.view.el.querySelector(`#${CSS.escape(id)}`);
      }
      return null;
    }
    isInsideRestored(el, restoredNodes) {
      for (let node = el.parentElement; node; node = node.parentElement) {
        if (restoredNodes.has(node))
          return true;
      }
      return false;
    }
    takeRestorable(el, morphRoot, restoredNodes) {
      const restored = morphRoot === this.view.el ? this.view.pendingPatch.takeParked(el) : this.view.takeRestorable(el);
      if (restored)
        return restored;
      const canSteal = (existing) => !morphRoot.contains(existing) || this.isInsideRestored(existing, restoredNodes);
      if (morphRoot === this.view.el && !this.view.hasRestorables()) {
        if (el.id) {
          const existing = this.findLiveElement(el.id);
          if (existing && this.isInsideRestored(existing, restoredNodes)) {
            return existing;
          }
        }
        return null;
      }
      if (el.id) {
        const existing = this.findLiveElement(el.id);
        if (existing && canSteal(existing))
          return existing;
      }
      const cid = el.getAttribute(PHX_COMPONENT);
      if (cid && el.getAttribute(PHX_VIEW_REF) === this.view.id) {
        const existing = this.view.findComponent(parseInt(cid, 10));
        if (existing && canSteal(existing))
          return existing;
      }
      return null;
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
      if (el.hasAttribute("nonce")) {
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
      this.discardBatch = null;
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
      this.pendingPatch = new PendingPatch(this, this.binding(PHX_UPDATE));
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
      js_default.dropFocus(this);
      this.destroyAllChildren();
      this.destroyPortalElements();
      this.destroyed = true;
      this.activeUploaders.forEach((uploader) => uploader.cancel());
      this.activeUploaders.clear();
      this.pendingPatch.clear();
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
      dom_default.all(document, `[${PHX_REF_SRC}="${this.refSrc()}"]`, (el) => {
        el.removeAttribute(PHX_REF_LOADING);
        el.removeAttribute(PHX_REF_SRC);
        el.removeAttribute(PHX_REF_LOCK);
      });
      const parked = Array.from(new Set(this.pendingPatch.parked.values()));
      this.pendingPatch.clear();
      if (parked.length > 0) {
        this.finalizeRemoved(parked, false);
      }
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
          if (this.discardBatch) {
            this.discardBatch.removed.add(el);
            this.indexRestorable(el);
          } else {
            removedEls.push(el);
          }
        }
      });
      patch.afterTransitionsDiscarded(
        (els) => this.finalizeRemoved(els, pruneCids)
      );
      this.withDiscardBatch(pruneCids, () => {
        patch.perform(isJoinPatch);
      });
      if (removedEls.length > 0) {
        this.finalizeRemoved(removedEls, pruneCids);
      }
      this.liveSocket.triggerDOM("onPatchEnd", [patch.targetContainer]);
      return phxChildrenAdded;
    }
    /**
     * Batches DOM removals across one or more `DOMPatch` runs (including nested
     * unlocks or reply + flush pairs) so elements moving into a locked region or
     * across component/stream boundaries are parked instead of destroyed.
     *
     * Imagine the following DOM and sequence of events:
     *   `<div id="open"><div id="item" phx-hook="H">hello</div></div>`
     *   `<div id="locked" data-phx-ref-lock="1"></div>`
     *   1. A diff moves `#item` from `#open` into `#locked`.
     *   2. Morphdom patches `#open` first and discards `#item` (putting it in
     *      `batch.removed` instead of running hook `destroyed()` immediately).
     *   3. Morphdom then hits `#locked` and holds `#locked`'s `toEl` (which
     *      contains `<div id="item">`) in `pendingPatch.patches`.
     *   4. When `withDiscardBatch` finishes in `finally`:
     *      - `reachablePending()` collects all IDs/magicIds referenced by live
     *        pending patches and queued streams (`refs` includes `"item"`).
     *      - `#item` is parked off-DOM (`pendingPatch.parkReferenced`) instead of
     *        destroyed, keeping its hook/input/child-view state alive.
     *      - Any genuinely removed elements not in `refs` are finalized now.
     *      - Previously parked elements no longer in `refs` are GC'd.
     *      - Any LiveComponent CIDs that only lived inside a replaced/dropped
     *        pending tree have `rendered.resetRender(cid)` called (so a later
     *        re-insertion won't emit `data-phx-skip` for a never-rendered state)
     *        and are reported via `maybePushComponentsDestroyed`.
     */
    withDiscardBatch(pruneCids, fn) {
      if (this.discardBatch) {
        if (pruneCids)
          this.discardBatch.pruneCids = true;
        return fn();
      }
      const batch = {
        removed: /* @__PURE__ */ new Set(),
        restorable: /* @__PURE__ */ new Map(),
        replacedPending: [],
        pruneCids
      };
      this.discardBatch = batch;
      try {
        return fn();
      } finally {
        this.discardBatch = null;
        const toDestroy = [];
        const hasPending = this.pendingPatch.patches.size > 0 || this.pendingPatch.streams.size > 0;
        const { refs, dropped } = hasPending ? this.pendingPatch.reachablePending(batch.removed) : { refs: /* @__PURE__ */ new Set(), dropped: [] };
        dropped.forEach((root) => batch.replacedPending.push(root));
        batch.removed.forEach((el) => {
          if (el.isConnected || this.pendingPatch.isInsideParked(el))
            return;
          if (refs.size > 0 && this.pendingPatch.parkReferenced(el, refs)) {
            return;
          }
          toDestroy.push(el);
        });
        const reportsBefore = batch.pruneCids && batch.replacedPending.length > 0 ? new Map(this.destroyReports) : null;
        if (toDestroy.length > 0) {
          this.finalizeRemoved(toDestroy, batch.pruneCids);
        }
        this.pendingPatch.gcParked(
          (parkedEl) => this.finalizeRemoved([parkedEl], batch.pruneCids),
          refs
        );
        if (batch.pruneCids && batch.replacedPending.length > 0) {
          const cids = /* @__PURE__ */ new Set();
          batch.replacedPending.forEach(
            (prev) => this.pendingPatch.componentCIDsIn(prev).forEach((cid) => cids.add(cid))
          );
          if (cids.size > 0) {
            cids.forEach((cid) => {
              if (!this.pendingPatch.hasComponent(cid)) {
                const live = this.findComponent(cid);
                let droppedInLock = !live;
                if (live) {
                  for (let lock = this.pendingPatch.lockedAncestor(live, false); lock; lock = this.pendingPatch.lockedAncestor(lock, false)) {
                    if (this.pendingPatch.get(lock) && !this.pendingPatch.isProtectedInLockedAncestor(live, lock)) {
                      droppedInLock = true;
                      break;
                    }
                  }
                }
                if (droppedInLock) {
                  this.rendered.resetRender(cid);
                }
              }
            });
            this.maybePushComponentsDestroyed(
              Array.from(cids).filter(
                (cid) => this.destroyReports.get(cid) === (reportsBefore == null ? void 0 : reportsBefore.get(cid))
              )
            );
          }
        }
      }
    }
    /** @internal */
    trackReplacedPending(prev) {
      if (this.discardBatch) {
        this.discardBatch.replacedPending.push(prev);
      } else {
        const cids = this.pendingPatch.componentCIDsIn(prev);
        if (cids.length > 0)
          this.maybePushComponentsDestroyed(cids);
      }
    }
    /** @internal */
    stageRestorable(el) {
      if (this.discardBatch) {
        this.discardBatch.removed.add(el);
        this.indexRestorable(el);
      }
    }
    indexRestorable(root) {
      if (!this.discardBatch)
        return;
      const indexEl = (el) => {
        const key = this.pendingPatch.keyOf(el);
        if (key)
          this.discardBatch.restorable.set(key, el);
        const magic = el.getAttribute(PHX_MAGIC_ID);
        if (magic && magic !== key)
          this.discardBatch.restorable.set(magic, el);
      };
      indexEl(root);
      if (root.firstElementChild) {
        dom_default.all(root, `[id], [${PHX_MAGIC_ID}]`, indexEl);
      }
    }
    /** @internal */
    hasRestorables() {
      return this.pendingPatch.parked.size > 0 || this.discardBatch !== null && this.discardBatch.restorable.size > 0;
    }
    /** @internal */
    takeRestorable(el) {
      if (this.discardBatch && this.discardBatch.restorable.size > 0) {
        const key = this.pendingPatch.keyOf(el);
        const magic = el.getAttribute(PHX_MAGIC_ID);
        const found = key && this.discardBatch.restorable.get(key) || magic && this.discardBatch.restorable.get(magic) || null;
        if (found && !found.isConnected) {
          for (const [k, v] of this.discardBatch.restorable) {
            if (v === found)
              this.discardBatch.restorable.delete(k);
          }
          return found;
        }
      }
      return this.pendingPatch.takeParked(el);
    }
    /** @internal */
    findComponent(cid) {
      return dom_default.findComponent(this.id, cid) || (!this.el.isConnected ? dom_default.findComponent(this.id, cid, this.el) : null);
    }
    /** @internal */
    getComponent(cid) {
      const el = this.findComponent(cid);
      if (!el) {
        throw new Error(
          `no component found matching viewId ${this.id} and cid ${cid}`
        );
      }
      return el;
    }
    finalizeRemoved(elements, pruneCids) {
      const detached = elements.filter((el) => !el.isConnected);
      if (detached.length === 0)
        return;
      const droppedPendingCids = [];
      detached.forEach((el) => {
        for (const [liveEl, pendingTree] of Array.from(this.pendingPatch.patches)) {
          if (liveEl === el || el.contains(liveEl)) {
            this.pendingPatch.patches.delete(liveEl);
            this.pendingPatch.componentCIDsIn(pendingTree).forEach((cid) => droppedPendingCids.push(cid));
          }
        }
        if (this.pendingPatch.streams.size > 0) {
          const streamSelector = `[${this.binding(PHX_UPDATE)}="stream"]`;
          this.pendingPatch.all(el, streamSelector).forEach((streamEl) => {
            if (!streamEl.id)
              return;
            const pendingStream = this.pendingPatch.streams.get(streamEl.id);
            if (!pendingStream)
              return;
            const live = document.getElementById(streamEl.id);
            if (live && this.ownsElement(live))
              return;
            this.pendingPatch.deleteStream(streamEl.id);
            pendingStream.items.forEach((item) => {
              this.pendingPatch.componentCIDsIn(item).forEach((cid) => droppedPendingCids.push(cid));
            });
          });
        }
        if (dom_default.isPhxChild(el) || dom_default.isPhxSticky(el)) {
          this.liveSocket.destroyViewByEl(el);
        }
        if (el.firstElementChild) {
          dom_default.findPhxChildren(el, this.id).forEach(
            (child) => this.liveSocket.destroyViewByEl(child)
          );
          dom_default.findPhxSticky(el).forEach(
            (child) => this.liveSocket.destroyViewByEl(child)
          );
        }
      });
      this.afterElementsRemoved(detached, pruneCids);
      if (pruneCids && droppedPendingCids.length > 0) {
        this.maybePushComponentsDestroyed(droppedPendingCids);
      }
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
    update(diff, events, isPending = false) {
      if (this.isJoinPending() || this.liveSocket.hasPendingLink() && this.root.isMain()) {
        if (!isPending) {
          this.pendingDiffs.push({ diff, events, joinCount: this.joinCount });
        }
        return false;
      }
      this.rendered.mergeDiff(diff);
      let phxChildrenAdded = false;
      this.withDiscardBatch(true, () => {
        if (this.rendered.isComponentOnlyDiff(diff)) {
          this.liveSocket.time("component patch complete", () => {
            const cids = this.rendered.componentCIDs(diff);
            const { targets, absent } = this.resolveComponentTargets(cids);
            targets.forEach(({ cid, inPending, liveEl, parkedEl }) => {
              if (inPending) {
                this.patchPendingComponent(cid, inPending.replace);
              } else if (parkedEl) {
                this.holdComponentPatch(cid, parkedEl);
              } else if (liveEl) {
                const lock = this.pendingPatch.lockedAncestor(liveEl, false);
                if (lock) {
                  if (this.pendingPatch.isProtectedInLockedAncestor(liveEl, lock)) {
                    this.holdComponentPatch(cid, liveEl);
                  } else {
                    this.rendered.resetRender(cid);
                    for (let anc = liveEl.parentElement; anc && anc !== lock; anc = anc.parentElement) {
                      if (anc.getAttribute(PHX_VIEW_REF) === this.id && anc.hasAttribute(PHX_COMPONENT)) {
                        const ancCid = parseInt(
                          anc.getAttribute(PHX_COMPONENT),
                          10
                        );
                        if (!Number.isNaN(ancCid)) {
                          this.rendered.resetRender(ancCid);
                        }
                      }
                    }
                  }
                } else if (this.componentPatch(
                  this.rendered.getComponent(diff, cid),
                  cid
                )) {
                  phxChildrenAdded = true;
                }
              }
            });
            if (absent.length > 0) {
              this.maybePushComponentsDestroyed(absent);
            }
          });
        } else if (!isEmpty(diff)) {
          this.liveSocket.time("full patch complete", () => {
            const [html, streams] = this.renderContainer(diff, "update");
            const patch = new DOMPatch(this, this.el, html, streams, null);
            phxChildrenAdded = this.performPatch(patch, true);
          });
        }
      });
      if (this.pendingPatch.patches.size > 0) {
        this.withDiscardBatch(true, () => this.flushPending());
      }
      this.liveSocket.dispatchEvents(events);
      if (phxChildrenAdded) {
        this.joinNewChildren();
      }
      return true;
    }
    /**
     * Resolves targeted component-only diff CIDs across both the live DOM and
     * `pendingPatch` trees/streams, then filters out child CIDs whose parent CID
     * is also being patched (so each subtree is only patched once).
     *
     * Priority order for a CID:
     *  1. Unlocked live DOM element (`!lockedAncestor`) -> patch live DOM directly.
     *  2. Element inside a pending patch or queued stream (`pendingPatch.findComponent`)
     *     -> update every pending copy in place (even if the component also still
     *     exists on the frozen live DOM inside a locked ancestor).
     *  3. Live element inside a locked ancestor not found in pending -> caller
     *     checks `isProtectedInLockedAncestor` to either hold or drop+resetRender.
     *  4. Neither live nor pending -> genuinely absent, report destroyed.
     */
    resolveComponentTargets(cids) {
      const found = /* @__PURE__ */ new Map();
      const absent = [];
      for (const cid of cids) {
        const liveEl = this.findComponent(cid);
        if (liveEl && !this.pendingPatch.lockedAncestor(liveEl, false)) {
          found.set(cid, {
            cid,
            el: liveEl,
            inPending: null,
            liveEl,
            parkedEl: null
          });
          continue;
        }
        const inPending = this.pendingPatch.findComponent(cid);
        if (inPending) {
          found.set(cid, {
            cid,
            el: inPending.el,
            inPending,
            liveEl: null,
            parkedEl: null
          });
          continue;
        }
        if (liveEl) {
          found.set(cid, {
            cid,
            el: liveEl,
            inPending: null,
            liveEl,
            parkedEl: null
          });
          continue;
        }
        const parkedEl = this.pendingPatch.findComponentInParked(cid);
        if (parkedEl) {
          found.set(cid, {
            cid,
            el: parkedEl,
            inPending: null,
            liveEl: null,
            parkedEl
          });
        } else {
          absent.push(cid);
        }
      }
      const childCids = /* @__PURE__ */ new Set();
      const selector = `[${PHX_VIEW_REF}="${this.id}"][${PHX_COMPONENT}]`;
      found.forEach(({ cid, el }) => {
        this.pendingPatch.all(el, selector).forEach((child) => {
          if (child === el)
            return;
          const childCid = parseInt(child.getAttribute(PHX_COMPONENT), 10);
          if (childCid !== cid)
            childCids.add(childCid);
        });
      });
      const targets = [];
      found.forEach((entry, cid) => {
        if (!childCids.has(cid))
          targets.push(entry);
      });
      return {
        targets,
        absent: absent.filter((cid) => !childCids.has(cid))
      };
    }
    renderPendingComponent(cid) {
      const { buffer: html, streams } = this.rendered.componentToString(cid);
      const tpl = document.createElement("template");
      tpl.innerHTML = html.trim();
      const toEl = tpl.content.firstElementChild;
      if (!toEl)
        return null;
      const { byContainer } = this.pendingPatch.extractStreams(toEl, streams);
      byContainer.forEach((ops, containerId) => {
        ops.forEach((op) => {
          this.pendingPatch.queueStream(containerId, op).forEach((prev) => this.trackReplacedPending(prev));
        });
      });
      return toEl;
    }
    patchPendingComponent(cid, replace) {
      const toEl = this.renderPendingComponent(cid);
      if (toEl)
        replace(toEl);
    }
    holdComponentPatch(cid, liveEl) {
      const toEl = this.renderPendingComponent(cid);
      if (toEl)
        this.pendingPatch.hold(liveEl, toEl);
    }
    renderContainer(diff, kind) {
      return this.liveSocket.time(`toString diff (${kind})`, () => {
        const tag = this.el.tagName;
        const cids = diff ? this.rendered.componentCIDs(diff) : null;
        const { buffer: html, streams } = this.rendered.toString(cids);
        return [`<${tag}>${html}</${tag}>`, streams];
      });
    }
    componentPatch(diff, cid) {
      if (isEmpty(diff))
        return false;
      const { buffer: html, streams } = this.rendered.componentToString(cid);
      const patch = new DOMPatch(this, this.el, html, streams, cid);
      const childrenAdded = this.performPatch(patch, true);
      return childrenAdded;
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
          return !this.update(diff, events, true);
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
                  const afterUndo = ref !== null ? this.releaseRefs(ref, payload.event) : null;
                  this.withDiscardBatch(true, () => {
                    this.update(diff, []);
                    afterUndo == null ? void 0 : afterUndo.flush();
                  });
                  afterUndo == null ? void 0 : afterUndo.emitEvents();
                  this.liveSocket.dispatchEvents(events);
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
    undoRefs(ref, phxEvent, onlyEls, onReply) {
      if (!this.isConnected()) {
        return;
      }
      const afterUndo = this.releaseRefs(ref, phxEvent, onlyEls);
      this.withDiscardBatch(true, () => {
        if (onReply)
          onReply();
        afterUndo.flush();
      });
      afterUndo.emitEvents();
    }
    releaseRefs(ref, phxEvent, onlyEls) {
      const undoEvents = [];
      const affectedViews = /* @__PURE__ */ new Set([this]);
      if (!this.isConnected()) {
        return { flush: () => {
        }, emitEvents: () => {
        } };
      }
      const selector = `[${PHX_REF_SRC}="${this.refSrc()}"]`;
      const matches = /* @__PURE__ */ new Set();
      const collect = (root) => {
        dom_default.all(root, selector, (el) => matches.add(el));
      };
      collect(document);
      this.allTreeViews().forEach((view) => {
        view.pendingPatch.findInParked(selector).forEach((el) => matches.add(el));
      });
      const releaseEl = (el) => {
        const elRef = new ElementRef(el);
        const unlocked = elRef.maybeUndo(
          ref,
          phxEvent,
          (dispatch) => undoEvents.push(dispatch)
        );
        if (unlocked) {
          const owner = this.ownerView(el);
          if (owner)
            affectedViews.add(owner);
        }
      };
      if (onlyEls) {
        const onlySet = new Set(onlyEls);
        matches.forEach((parent) => {
          if (!onlySet.has(parent))
            return;
          dom_default.all(parent, selector, (child) => releaseEl(child));
          releaseEl(parent);
        });
      } else {
        matches.forEach((el) => releaseEl(el));
      }
      return {
        flush: () => {
          affectedViews.forEach((view) => view.flushPending());
        },
        emitEvents: () => {
          undoEvents.forEach((fn) => fn());
        }
      };
    }
    /**
     * Flushes all pending patches and queued streams that are no longer blocked
     * by any active lock.
     *
     * Runs in a loop because flushing an outer pending patch can restore a
     * previously parked element or move a child out of a locked region, which
     * makes additional pending patches or streams eligible to flush in the next
     * iteration.
     */
    flushPending() {
      if (this.pendingPatch.isEmpty())
        return;
      let phxChildrenAdded = false;
      let progressed = true;
      while (progressed) {
        progressed = false;
        const ready = this.pendingPatch.readyPatches();
        for (const el of ready) {
          if (!el.isConnected)
            continue;
          if (this.pendingPatch.lockedAncestor(el, true))
            continue;
          const pending = this.pendingPatch.take(el);
          if (!pending)
            continue;
          const patch = new DOMPatch(this, el, pending, /* @__PURE__ */ new Set(), null, {
            withChildren: el !== this.el
          });
          if (this.performPatch(patch, true)) {
            phxChildrenAdded = true;
          }
          progressed = true;
        }
        if (this.hasUnlockedPendingStream()) {
          const patch = new DOMPatch(this, this.el, "", /* @__PURE__ */ new Set(), null, {
            streamsOnly: true
          });
          if (this.performPatch(patch, true)) {
            phxChildrenAdded = true;
          }
          progressed = true;
        }
      }
      if (phxChildrenAdded) {
        this.joinNewChildren();
      }
    }
    hasUnlockedPendingStream() {
      if (this.pendingPatch.streams.size === 0)
        return false;
      for (const containerId of this.pendingPatch.streams.keys()) {
        const liveContainer = document.getElementById(containerId) || (!this.el.isConnected ? this.el.querySelector(`#${CSS.escape(containerId)}`) : null);
        if (liveContainer && this.ownsElement(liveContainer) && !this.pendingPatch.lockedAncestor(liveContainer, true)) {
          return true;
        }
      }
      return false;
    }
    ownerView(el) {
      const portal = el.getAttribute(PHX_TELEPORTED_REF);
      if (portal) {
        const portalViewEl = document.getElementById(portal);
        if (portalViewEl)
          return dom_default.private(portalViewEl, "view") || null;
      }
      return _View.closestView(el);
    }
    allTreeViews() {
      const views = [this.root];
      const children = this.root.children;
      if (children) {
        for (const parentId in children) {
          for (const childId in children[parentId]) {
            views.push(children[parentId][childId]);
          }
        }
      }
      return views;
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
    hasComponent(cid) {
      return this.findComponent(cid) !== null || this.pendingPatch.hasComponent(cid);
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
          if (this.destroyReports.get(cid) !== report)
            return false;
          this.destroyReports.delete(cid);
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
          onBeforeElUpdated: closure()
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
