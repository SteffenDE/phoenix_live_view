import { PHX_RUNTIME_HOOK } from "./constants";
import { htmlKey } from "./morph_rules";

export type PatchUpdate = { el: Element; source: string | Node };

/** What the page is patched with: HTML from the server, or the shadow. */
export interface PatchSource {
  /** The elements on the page to update, and what they are updated with. */
  readonly updates: PatchUpdate[];
  /** Whether unchanged items of streams and similar containers are left out. */
  readonly isPartial: boolean;
  /** Elements on the page and in the source are matched if they have the same key. */
  key(el: Element): string | null;
  needsUpdate(toEl: Element): boolean;
  /** morphdom changes the source, so content that is used again must be copied. */
  copy(el: Element): Element;
  /** Called if a new element is used on the page instead of the one in the source. */
  elementReplaced(el: Element, sourceEl: Element): void;
  scriptNonce(script: HTMLScriptElement): string | null;
}

export class HTMLSource implements PatchSource {
  readonly updates: PatchUpdate[];
  readonly isPartial = true;

  constructor(
    target: Element,
    private html: string | Node,
    private isJoinPatch: boolean,
  ) {
    this.updates = [{ el: target, source: html }];
  }

  key(el: Element) {
    return htmlKey(el, this.isJoinPatch);
  }

  needsUpdate() {
    return true;
  }

  copy(el: Element) {
    return el.cloneNode(true) as Element;
  }

  elementReplaced() {}

  // Browsers hide the nonce once the script is on the page, so read it from the HTML.
  scriptNonce(script: HTMLScriptElement) {
    const name = script.getAttribute(PHX_RUNTIME_HOOK)!;
    const template = document.createElement("template");
    template.innerHTML = String(this.html);
    return (
      template.content
        .querySelector(`script[${PHX_RUNTIME_HOOK}="${CSS.escape(name)}"]`)
        ?.getAttribute("nonce") ?? null
    );
  }
}
