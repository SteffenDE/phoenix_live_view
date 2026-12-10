/*
 * Based on morphdom 2.7.8, https://github.com/patrick-steele-idem/morphdom
 *
 * The MIT License (MIT)
 *
 * Copyright (c) Patrick Steele-Idem <pnidem@gmail.com> (psteeleidem.com)
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 */

const ELEMENT_NODE = 1;
const TEXT_NODE = 3;
const COMMENT_NODE = 8;
const DOCUMENT_FRAGMENT_NODE = 11;

export type MorphOptions = {
  getNodeKey?: (node: Node) => string | null | undefined;
  /** Return a node to add instead, or false to add nothing. */
  onBeforeNodeAdded?: (node: Node) => Node | false | void;
  onNodeAdded?: (node: Node) => void;
  /** Return false to keep the element as it is, or an element to morph instead. */
  // the elements are typed loosely, as callers check their tags themselves
  onBeforeElUpdated?: (fromEl: any, toEl: any) => boolean | Element;
  onElUpdated?: (el: Element) => void;
  /** Return false to keep the node. */
  onBeforeNodeDiscarded?: (node: Node) => boolean;
  onNodeDiscarded?: (node: Node) => void;
  /** Return false to keep the children as they are. */
  onBeforeElChildrenUpdated?: (fromEl: Element, toEl: Element) => boolean;
  /** Return true if the children of the element are not matched by position. */
  skipFromChildren?: (fromEl: Element, toEl: Element) => boolean;
  addChild?: (parent: Element, child: Node) => void;
  /**
   * Returns the existing node that takes the place of `toNode` in `parent`, or null to add
   * `toNode` as a new node. `indexed` is the node with the key in the original tree, which is
   * used if this returns undefined.
   */
  resolveKeyedNode?: (
    key: string,
    toNode: Node,
    parent: Node,
    indexed: Node | undefined,
  ) => Node | null | undefined;
  childrenOnly?: boolean;
  keyedRoot?: boolean;
};

const defaultGetNodeKey = (node: Node) =>
  node instanceof Element ? node.getAttribute("id") : undefined;

const toElement = (html: string): Node => {
  const template = document.createElement("template");
  template.innerHTML = html.trim();
  return template.content.childNodes[0];
};

const compareNodeNames = (fromEl: Node, toEl: Node): boolean => {
  const fromName = fromEl.nodeName;
  const toName = toEl.nodeName;
  if (fromName === toName) return true;
  // names of HTML elements are upper case, names of SVG elements can be lower case
  const fromStart = fromName.charCodeAt(0);
  const toStart = toName.charCodeAt(0);
  if (fromStart <= 90 && toStart >= 97) {
    return fromName === toName.toUpperCase();
  } else if (toStart <= 90 && fromStart >= 97) {
    return toName === fromName.toUpperCase();
  }
  return false;
};

const createElementNS = (name: string, namespaceURI: string | null) =>
  !namespaceURI || namespaceURI === "http://www.w3.org/1999/xhtml"
    ? document.createElement(name)
    : document.createElementNS(namespaceURI, name);

const moveChildren = (fromEl: Node, toEl: Element): Element => {
  let child = fromEl.firstChild;
  while (child) {
    const next = child.nextSibling;
    toEl.appendChild(child);
    child = next;
  }
  return toEl;
};

const morphAttrs = (fromNode: Element, toNode: Element) => {
  const toAttrs = toNode.attributes;
  for (let i = toAttrs.length - 1; i >= 0; i--) {
    const attr = toAttrs[i];
    const namespaceURI = attr.namespaceURI;
    if (namespaceURI) {
      const name = attr.localName || attr.name;
      if (fromNode.getAttributeNS(namespaceURI, name) !== attr.value) {
        // an attribute in the XMLNS namespace needs its prefix
        const qualifiedName = attr.prefix === "xmlns" ? attr.name : name;
        fromNode.setAttributeNS(namespaceURI, qualifiedName, attr.value);
      }
    } else if (fromNode.getAttribute(attr.name) !== attr.value) {
      fromNode.setAttribute(attr.name, attr.value);
    }
  }

  const fromAttrs = fromNode.attributes;
  for (let i = fromAttrs.length - 1; i >= 0; i--) {
    const attr = fromAttrs[i];
    const namespaceURI = attr.namespaceURI;
    if (namespaceURI) {
      const name = attr.localName || attr.name;
      if (!toNode.hasAttributeNS(namespaceURI, name)) {
        fromNode.removeAttributeNS(namespaceURI, name);
      }
    } else if (!toNode.hasAttribute(attr.name)) {
      fromNode.removeAttribute(attr.name);
    }
  }
};

const syncBooleanAttrProp = (fromEl: Element, toEl: Element, name: string) => {
  if (fromEl[name] !== toEl[name]) {
    fromEl[name] = toEl[name];
    if (fromEl[name]) {
      fromEl.setAttribute(name, "");
    } else {
      fromEl.removeAttribute(name);
    }
  }
};

const specialElHandlers: Record<string, (fromEl: any, toEl: any) => void> = {
  OPTION(fromEl: HTMLOptionElement, toEl: HTMLOptionElement) {
    let parent = fromEl.parentNode as Element | null;
    if (parent) {
      let parentName = parent.nodeName.toUpperCase();
      if (parentName === "OPTGROUP") {
        parent = parent.parentNode as Element | null;
        parentName = parent ? parent.nodeName.toUpperCase() : "";
      }
      if (
        parent &&
        parentName === "SELECT" &&
        !parent.hasAttribute("multiple")
      ) {
        if (fromEl.hasAttribute("selected") && !toEl.selected) {
          fromEl.setAttribute("selected", "selected");
          fromEl.removeAttribute("selected");
        }
        // otherwise setting `selected` has no effect; SELECT sets the index afterwards
        (parent as HTMLSelectElement).selectedIndex = -1;
      }
    }
    syncBooleanAttrProp(fromEl, toEl, "selected");
  },
  // The value attribute only sets the initial value, so the properties are copied, too.
  INPUT(fromEl: HTMLInputElement, toEl: HTMLInputElement) {
    syncBooleanAttrProp(fromEl, toEl, "checked");
    syncBooleanAttrProp(fromEl, toEl, "disabled");
    if (fromEl.value !== toEl.value) {
      fromEl.value = toEl.value;
    }
    if (!toEl.hasAttribute("value")) {
      fromEl.removeAttribute("value");
    }
  },
  TEXTAREA(fromEl: HTMLTextAreaElement, toEl: HTMLTextAreaElement) {
    const newValue = toEl.value;
    if (fromEl.value !== newValue) {
      fromEl.value = newValue;
    }
    const firstChild = fromEl.firstChild;
    if (firstChild) {
      const oldValue = firstChild.nodeValue;
      if (
        oldValue == newValue ||
        (!newValue && oldValue == fromEl.placeholder)
      ) {
        return;
      }
      firstChild.nodeValue = newValue;
    }
  },
  SELECT(fromEl: HTMLSelectElement, toEl: HTMLSelectElement) {
    if (toEl.hasAttribute("multiple")) return;
    let selectedIndex = -1;
    let i = 0;
    // the children of fromEl are already morphed at this point
    let child = fromEl.firstChild;
    let optgroup: Node | null = null;
    while (child) {
      const name = child.nodeName && child.nodeName.toUpperCase();
      if (name === "OPTGROUP") {
        optgroup = child;
        child = optgroup.firstChild;
        if (!child) {
          child = optgroup.nextSibling;
          optgroup = null;
        }
      } else {
        if (name === "OPTION") {
          if ((child as Element).hasAttribute("selected")) {
            selectedIndex = i;
            break;
          }
          i++;
        }
        child = child.nextSibling;
        if (!child && optgroup) {
          child = optgroup.nextSibling;
          optgroup = null;
        }
      }
    }
    fromEl.selectedIndex = selectedIndex;
  },
};

const noop = () => {};

/**
 * Changes `fromNode` to match `toNode`. Elements with the same key are moved instead of
 * being created again.
 */
export default function morph(
  fromNode: Node,
  toNode: Node | string,
  options: MorphOptions = {},
): Node {
  if (typeof toNode === "string") {
    toNode = toElement(toNode);
  } else if (toNode.nodeType === DOCUMENT_FRAGMENT_NODE) {
    toNode = (toNode as DocumentFragment).firstElementChild!;
  }

  const getNodeKey = options.getNodeKey || defaultGetNodeKey;
  const onBeforeNodeAdded = options.onBeforeNodeAdded || noop;
  const onNodeAdded = options.onNodeAdded || noop;
  const onBeforeElUpdated = options.onBeforeElUpdated || (() => true);
  const onElUpdated = options.onElUpdated || noop;
  const onBeforeNodeDiscarded = options.onBeforeNodeDiscarded || (() => true);
  const onNodeDiscarded = options.onNodeDiscarded || noop;
  const onBeforeElChildrenUpdated =
    options.onBeforeElChildrenUpdated || (() => true);
  const skipFromChildren = options.skipFromChildren || (() => false);
  const addChild =
    options.addChild ||
    ((parent: Element, child: Node) => parent.appendChild(child));
  const resolveKeyedNode = options.resolveKeyedNode || (() => undefined);
  const childrenOnly = options.childrenOnly === true;
  const keyedRoot = options.keyedRoot === true;

  // the keyed elements of the original tree that are not matched yet
  const fromNodesLookup: Record<string, Node> = Object.create(null);
  const keyedRemovalList: string[] = [];

  const walkDiscardedChildNodes = (node: Node, skipKeyedNodes: boolean) => {
    if (node.nodeType !== ELEMENT_NODE) return;
    let child = node.firstChild;
    while (child) {
      const key = skipKeyedNodes ? getNodeKey(child) : undefined;
      if (key) {
        // a keyed node can still be matched, so it is handled at the end
        keyedRemovalList.push(key);
      } else {
        onNodeDiscarded(child);
        if (child.firstChild) {
          walkDiscardedChildNodes(child, skipKeyedNodes);
        }
      }
      child = child.nextSibling;
    }
  };

  const removeNode = (
    node: Node,
    parentNode: Node | null,
    skipKeyedNodes: boolean,
  ) => {
    if (onBeforeNodeDiscarded(node) === false) return;
    if (parentNode) parentNode.removeChild(node);
    onNodeDiscarded(node);
    walkDiscardedChildNodes(node, skipKeyedNodes);
  };

  const indexTree = (node: Node) => {
    if (
      node.nodeType !== ELEMENT_NODE &&
      node.nodeType !== DOCUMENT_FRAGMENT_NODE
    ) {
      return;
    }
    let child = node.firstChild;
    while (child) {
      const key = getNodeKey(child);
      if (key) fromNodesLookup[key] = child;
      indexTree(child);
      child = child.nextSibling;
    }
  };

  indexTree(fromNode);

  const findKeyedNode = (key: string, toNode: Node, parent: Node) => {
    const indexed = fromNodesLookup[key];
    const resolved = resolveKeyedNode(key, toNode, parent, indexed);
    return resolved === undefined ? indexed : resolved || undefined;
  };

  const handleNodeAdded = (el: Node) => {
    onNodeAdded(el);
    let child = el.firstChild;
    while (child) {
      const next = child.nextSibling;
      const key = getNodeKey(child);
      const unmatchedFromEl = key ? findKeyedNode(key, child, el) : undefined;
      // an element with the same key exists, so it takes the place of the new one
      if (unmatchedFromEl && compareNodeNames(child, unmatchedFromEl)) {
        child.parentNode!.replaceChild(unmatchedFromEl, child);
        morphEl(unmatchedFromEl as Element, child as Element);
      } else {
        handleNodeAdded(child);
      }
      child = next;
    }
  };

  const cleanupFromEl = (fromEl: Node, curFromNodeChild: Node | null) => {
    while (curFromNodeChild) {
      const next = curFromNodeChild.nextSibling;
      const key = getNodeKey(curFromNodeChild);
      if (key) {
        // it can still be matched, so it is removed at the end
        keyedRemovalList.push(key);
      } else {
        removeNode(curFromNodeChild, fromEl, true);
      }
      curFromNodeChild = next;
    }
  };

  const morphEl = (fromEl: Element, toEl: Element, onlyChildren = false) => {
    const toElKey = getNodeKey(toEl);
    if (toElKey) {
      // it will be in the final tree
      delete fromNodesLookup[toElKey];
    }

    if (!onlyChildren) {
      const beforeUpdateResult = onBeforeElUpdated(fromEl, toEl);
      if (beforeUpdateResult === false) {
        return;
      } else if (beforeUpdateResult instanceof Element) {
        fromEl = beforeUpdateResult;
        // the element can be in another tree, such as the clone of a locked element
        indexTree(fromEl);
      }
      morphAttrs(fromEl, toEl);
      onElUpdated(fromEl);
      if (onBeforeElChildrenUpdated(fromEl, toEl) === false) {
        return;
      }
    }

    if (fromEl.nodeName !== "TEXTAREA") {
      morphChildren(fromEl, toEl);
    } else {
      specialElHandlers.TEXTAREA(fromEl, toEl);
    }
  };

  const morphChildren = (fromEl: Element, toEl: Element) => {
    const skipFrom = skipFromChildren(fromEl, toEl);
    let curToNodeChild: Node | null = toEl.firstChild;
    let curFromNodeChild: Node | null = fromEl.firstChild;
    let curFromNodeKey: string | null | undefined;
    let fromNextSibling: Node | null = null;

    outer: while (curToNodeChild) {
      const toNextSibling = curToNodeChild.nextSibling;
      const curToNodeKey = getNodeKey(curToNodeChild);
      // looked up once, as resolveKeyedNode can move nodes
      let keyedNode: Node | null | undefined = null;
      const findMatching = () => {
        if (keyedNode === null) {
          keyedNode = findKeyedNode(curToNodeKey!, curToNodeChild!, fromEl);
        }
        return keyedNode;
      };

      while (!skipFrom && curFromNodeChild) {
        fromNextSibling = curFromNodeChild.nextSibling;
        // curFromNodeChild changes below if a matching element is moved before it
        const visitedFromNodeChild = curFromNodeChild;

        if (curToNodeChild.isSameNode(curFromNodeChild)) {
          curToNodeChild = toNextSibling;
          curFromNodeChild = fromNextSibling;
          continue outer;
        }

        curFromNodeKey = getNodeKey(curFromNodeChild);
        const curFromNodeType = curFromNodeChild.nodeType;
        let isCompatible: boolean | undefined = undefined;

        if (curFromNodeType === curToNodeChild.nodeType) {
          if (curFromNodeType === ELEMENT_NODE) {
            if (curToNodeKey) {
              if (curToNodeKey !== curFromNodeKey) {
                const matchingFromEl = findMatching();
                if (matchingFromEl) {
                  if (fromNextSibling === matchingFromEl) {
                    // A single removal: discard the current node and match the next one in
                    // the next iteration, so the matching node doesn't leave the tree.
                    isCompatible = false;
                  } else {
                    // insertBefore, so that the current node goes through removeNode
                    fromEl.insertBefore(matchingFromEl, curFromNodeChild);
                    if (curFromNodeKey) {
                      keyedRemovalList.push(curFromNodeKey);
                    } else {
                      removeNode(curFromNodeChild, fromEl, true);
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

            isCompatible =
              isCompatible !== false &&
              compareNodeNames(curFromNodeChild, curToNodeChild);
            if (isCompatible) {
              morphEl(curFromNodeChild as Element, curToNodeChild as Element);
              if (fromNextSibling && fromNextSibling.parentNode !== fromEl) {
                // morphEl moved the next sibling into another element, so continue after
                // the last visited child that is still in fromEl
                fromNextSibling = (
                  visitedFromNodeChild.parentNode === fromEl
                    ? visitedFromNodeChild
                    : curFromNodeChild
                ).nextSibling;
              }
            }
          } else if (
            curFromNodeType === TEXT_NODE ||
            curFromNodeType === COMMENT_NODE
          ) {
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

        // A keyed node can still be matched elsewhere, so it is only removed at the end.
        if (curFromNodeKey) {
          keyedRemovalList.push(curFromNodeKey);
        } else {
          removeNode(curFromNodeChild, fromEl, true);
        }
        curFromNodeChild = fromNextSibling;
      }

      // no match among the remaining children, so the node is added at the end
      const matchingFromEl = curToNodeKey ? findMatching() : undefined;
      if (matchingFromEl && compareNodeNames(matchingFromEl, curToNodeChild)) {
        if (!skipFrom) addChild(fromEl, matchingFromEl);
        morphEl(matchingFromEl as Element, curToNodeChild as Element);
      } else {
        const result = onBeforeNodeAdded(curToNodeChild);
        if (result !== false) {
          if (result) curToNodeChild = result;
          addChild(fromEl, curToNodeChild);
          handleNodeAdded(curToNodeChild);
        }
      }

      curToNodeChild = toNextSibling;
      curFromNodeChild = fromNextSibling;
    }

    cleanupFromEl(fromEl, curFromNodeChild);

    const specialElHandler = specialElHandlers[fromEl.nodeName];
    if (specialElHandler) specialElHandler(fromEl, toEl);
  };

  // keyed nodes that were not matched
  const cleanupKeyedNodes = () => {
    for (const key of keyedRemovalList) {
      const elToRemove = fromNodesLookup[key];
      if (elToRemove) removeNode(elToRemove, elToRemove.parentNode, false);
    }
  };

  if (keyedRoot && !childrenOnly) {
    const fromNodeKey = getNodeKey(fromNode);
    const toNodeKey = getNodeKey(toNode);
    if ((fromNodeKey || toNodeKey) && fromNodeKey !== toNodeKey) {
      onNodeDiscarded(fromNode);
      fromNode.parentNode?.replaceChild(toNode, fromNode);
      handleNodeAdded(toNode);
      walkDiscardedChildNodes(fromNode, false);
      cleanupKeyedNodes();
      return toNode;
    }
  }

  let morphedNode = fromNode;
  const morphedNodeType = morphedNode.nodeType;
  const toNodeType = toNode.nodeType;

  if (!childrenOnly) {
    // the nodes are not compatible, such as <div> and <span>, or an element and text
    if (morphedNodeType === ELEMENT_NODE) {
      if (toNodeType === ELEMENT_NODE) {
        if (!compareNodeNames(fromNode, toNode)) {
          onNodeDiscarded(fromNode);
          morphedNode = moveChildren(
            fromNode,
            createElementNS(toNode.nodeName, (toNode as Element).namespaceURI),
          );
        }
      } else {
        morphedNode = toNode;
      }
    } else if (
      morphedNodeType === TEXT_NODE ||
      morphedNodeType === COMMENT_NODE
    ) {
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
    if (toNode.isSameNode(morphedNode)) return morphedNode;
    morphEl(morphedNode as Element, toNode as Element, childrenOnly);
    cleanupKeyedNodes();
  }

  if (!childrenOnly && morphedNode !== fromNode && fromNode.parentNode) {
    fromNode.parentNode.replaceChild(morphedNode, fromNode);
  }

  return morphedNode;
}
