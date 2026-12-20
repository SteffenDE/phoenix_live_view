import {
  PHX_REF_LOADING,
  PHX_REF_LOCK,
  PHX_REF_SRC,
  PHX_PENDING_REFS,
  PHX_EVENT_CLASSES,
  PHX_DISABLED,
  PHX_READONLY,
  PHX_DISABLE_WITH_RESTORE,
} from "./constants";

import DOM from "./dom";

export default class ElementRef {
  static onUnlock(el, callback) {
    const closestLock = el.closest(`[${PHX_REF_LOCK}]`);
    if (!closestLock) {
      return callback();
    }
    const ref = closestLock.getAttribute(PHX_REF_LOCK);
    const event = `phx:undo-lock:${ref}`;
    const onUnlock = (e) => {
      // Undo events bubble, so only react when this particular lock is undone.
      // Once it is gone, check again in case the element is nested in another
      // locked tree.
      if (e.target !== closestLock) return;
      closestLock.removeEventListener(event, onUnlock);
      ElementRef.onUnlock(el, callback);
    };
    closestLock.addEventListener(event, onUnlock);
  }

  private el: Element;
  private loadingRef: number | null;
  private lockRef: number | null;

  constructor(el: Element) {
    this.el = el;
    this.loadingRef = el.hasAttribute(PHX_REF_LOADING)
      ? parseInt(el.getAttribute(PHX_REF_LOADING)!, 10)
      : null;
    this.lockRef = el.hasAttribute(PHX_REF_LOCK)
      ? parseInt(el.getAttribute(PHX_REF_LOCK)!, 10)
      : null;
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
  maybeUndo(ref, phxEvent, deferEvent?: (dispatch: () => void) => void): boolean {
    if (!this.isWithin(ref)) {
      // we cannot undo the lock / loading now, as there is a newer one already set;
      // we need to store the original ref we tried to send the undo event later
      DOM.updatePrivate(this.el, PHX_PENDING_REFS, [], (pendingRefs) => {
        pendingRefs.push(ref);
        return pendingRefs;
      });
      return false;
    }

    const emit = (name: string, detailRef: number) => {
      const dispatch = () =>
        this.el.dispatchEvent(
          new CustomEvent(name, {
            detail: { ref: detailRef, event: phxEvent },
            bubbles: true,
            cancelable: false,
          }),
        );
      if (deferEvent) {
        deferEvent(dispatch);
      } else {
        dispatch();
      }
    };

    // undo locks
    const unlocked = this.undoLocks(ref, emit);

    // undo loading states
    this.undoLoading(ref, emit);

    // ensure undo events are fired for pending refs that
    // are resolved by the current ref, otherwise we'd leak event listeners
    DOM.updatePrivate(this.el, PHX_PENDING_REFS, [], (pendingRefs) => {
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

    // clean up if fully resolved
    if (this.isFullyResolvedBy(ref)) {
      this.el.removeAttribute(PHX_REF_SRC);
    }

    return unlocked;
  }

  // private

  private isWithin(ref) {
    return !(
      this.loadingRef !== null &&
      this.loadingRef > ref &&
      this.lockRef !== null &&
      this.lockRef > ref
    );
  }

  private undoLocks(ref, emit: (name: string, detailRef: number) => void): boolean {
    if (!this.isLockUndoneBy(ref)) {
      return false;
    }

    this.el.removeAttribute(PHX_REF_LOCK);
    emit(`phx:undo-lock:${this.lockRef}`, ref);
    return true;
  }

  private undoLoading(ref, emit: (name: string, detailRef: number) => void) {
    if (!this.isLoadingUndoneBy(ref)) {
      if (
        this.canUndoLoading(ref) &&
        this.el.classList.contains("phx-submit-loading")
      ) {
        this.el.classList.remove("phx-change-loading");
      }
      return;
    }

    if (this.canUndoLoading(ref)) {
      this.el.removeAttribute(PHX_REF_LOADING);
      const disabledVal = this.el.getAttribute(PHX_DISABLED);
      const readOnlyVal = this.el.getAttribute(PHX_READONLY);
      // restore inputs
      if (readOnlyVal !== null && "readOnly" in this.el) {
        this.el.readOnly = readOnlyVal === "true" ? true : false;
        this.el.removeAttribute(PHX_READONLY);
      }
      if (disabledVal !== null && "disabled" in this.el) {
        this.el.disabled = disabledVal === "true" ? true : false;
        this.el.removeAttribute(PHX_DISABLED);
      }
      // restore disables
      const disableRestore = this.el.getAttribute(PHX_DISABLE_WITH_RESTORE);
      if (disableRestore !== null) {
        this.el.textContent = disableRestore;
        this.el.removeAttribute(PHX_DISABLE_WITH_RESTORE);
      }

      emit(`phx:undo-loading:${this.loadingRef}`, ref);
    }

    // remove classes
    PHX_EVENT_CLASSES.forEach((name) => {
      if (name !== "phx-submit-loading" || this.canUndoLoading(ref)) {
        DOM.removeClass(this.el, name);
      }
    });
  }

  private isLoadingUndoneBy(ref) {
    return this.loadingRef === null ? false : this.loadingRef <= ref;
  }

  /** @internal */
  isLockUndoneBy(ref) {
    return this.lockRef === null ? false : this.lockRef <= ref;
  }

  private isFullyResolvedBy(ref) {
    return (
      (this.loadingRef === null || this.loadingRef <= ref) &&
      (this.lockRef === null || this.lockRef <= ref)
    );
  }

  // only remove the phx-submit-loading class if we are not locked
  private canUndoLoading(ref) {
    return this.lockRef === null || this.lockRef <= ref;
  }
}
