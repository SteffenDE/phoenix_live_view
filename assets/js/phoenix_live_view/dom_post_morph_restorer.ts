import { maybe } from "./utils";

export default class DOMPostMorphRestorer {
  // the container that is morphed, on the page or in the clone of a locked element
  private container: Element;
  private updateType: "append" | "prepend";
  private elementsToModify: {
    elementId: string;
    previousElementId: string | null;
  }[];
  private elementIdsToAdd: string[];

  constructor(
    containerBefore: Element,
    containerAfter: Element,
    updateType: "append" | "prepend",
  ) {
    const idsBefore = new Set();
    const idsAfter = new Set(
      [...containerAfter.children].map((child) => child.id),
    );

    const elementsToModify: Array<{
      elementId: string;
      previousElementId: string | null;
    }> = [];

    Array.from(containerBefore.children).forEach((child) => {
      if (child.id) {
        // all of our children should be elements with ids
        idsBefore.add(child.id);
        if (idsAfter.has(child.id)) {
          const previousElementId =
            child.previousElementSibling && child.previousElementSibling.id;
          elementsToModify.push({
            elementId: child.id,
            previousElementId: previousElementId,
          });
        }
      }
    });

    this.container = containerBefore;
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
    const container = this.container;
    const byId = (id: string) =>
      Array.from(container.children).find((child) => child.id === id) ?? null;
    this.elementsToModify.forEach((elementToModify) => {
      if (elementToModify.previousElementId) {
        maybe(byId(elementToModify.previousElementId), (previousElem) => {
          maybe(byId(elementToModify.elementId), (elem) => {
            const isInRightPlace =
              elem.previousElementSibling &&
              elem.previousElementSibling.id == previousElem.id;
            if (!isInRightPlace) {
              previousElem.insertAdjacentElement("afterend", elem);
            }
          });
        });
      } else {
        // This is the first element in the container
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
        maybe(byId(elemId), (elem) =>
          container.insertAdjacentElement("afterbegin", elem),
        );
      });
    }
  }
}
