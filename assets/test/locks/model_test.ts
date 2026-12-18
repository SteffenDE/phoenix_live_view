import Model from "./model";

const page = (model: Model) => model.page.innerHTML;
// elements with the class `live` are not held back
const model = (html: string) => new Model(html, ".live");
const live = (id: string, text: string) =>
  `<i id="${id}" class="live">${text}</i>`;

test("an element that moves out of a lock moves immediately", () => {
  const m = model('<p id="a"><b id="b">0</b>0</p><p id="c"></p>');
  m.lock("a", 0);
  m.diff('<p id="a">1</p><p id="c"><b id="b">1</b></p>');
  expect(page(m)).toBe('<p id="a">0</p><p id="c"><b id="b">1</b></p>');
  m.ack(0);
  expect(page(m)).toBe('<p id="a">1</p><p id="c"><b id="b">1</b></p>');
});

test("an element that moves into a lock is new after the ack", () => {
  const m = model('<p id="a"></p><b id="b">0</b>');
  m.lock("a", 0);
  m.lock("b", 1);
  m.diff('<p id="a"><b id="b">1</b></p>');
  expect(page(m)).toBe('<p id="a"></p>');
  m.ack(0);
  expect(page(m)).toBe('<p id="a"><b id="b">1</b></p>');
});

test("a lock inside of another one is released independently", () => {
  const m = model('<p id="a">0<b id="b">0</b></p>');
  m.lock("a", 0);
  m.lock("b", 1);
  m.diff('<p id="a">1<b id="b">1</b></p>');
  m.ack(0);
  expect(page(m)).toBe('<p id="a">1<b id="b">0</b></p>');
  m.ack(1);
  expect(page(m)).toBe('<p id="a">1<b id="b">1</b></p>');
});

test("an element that is unlocked in a locked element waits for it", () => {
  const m = model('<p id="a">0<b id="b">0</b></p>');
  m.lock("b", 0);
  m.diff('<p id="a">1<b id="b">1</b></p>');
  m.lock("a", 1);
  m.diff('<p id="a">2<b id="b">2</b></p>');
  m.ack(0);
  expect(page(m)).toBe('<p id="a">1<b id="b">0</b></p>');
  m.ack(1);
  expect(page(m)).toBe('<p id="a">2<b id="b">2</b></p>');
});

test("a live element in a locked element is updated and removed", () => {
  const m = model(`<p id="a">0${live("b", "0")}${live("c", "0")}</p>`);
  m.lock("a", 0);
  m.diff(`<p id="a">1${live("b", "1")}</p>`);
  expect(page(m)).toBe(`<p id="a">0${live("b", "1")}</p>`);
  expect([m.held, m.released]).toEqual([1, 0]);
});

test("a live element keeps its place in a locked element", () => {
  const m = model(`<p id="a">${live("b", "0")}<u>0</u></p>`);
  m.lock("a", 0);
  m.diff(`<p id="a"><u>1</u>${live("b", "1")}</p>`);
  expect(page(m)).toBe(`<p id="a">${live("b", "1")}<u>0</u></p>`);
  m.ack(0);
  expect(page(m)).toBe(`<p id="a"><u>1</u>${live("b", "1")}</p>`);
});

test("a locked element cannot keep its content if a live element is added", () => {
  const m = model(`<p id="a">0</p>${live("b", "0")}`);
  m.lock("a", 0);
  m.diff(`<p id="a">1</p>${live("b", "0")}`);
  expect(page(m)).toBe(`<p id="a">0</p>${live("b", "0")}`);
  m.diff(`<p id="a">2${live("b", "2")}</p>`);
  expect(page(m)).toBe(`<p id="a">2${live("b", "2")}</p>`);
  expect([m.held, m.released]).toEqual([1, 1]);
  // it is still locked
  m.diff(`<p id="a">3${live("b", "3")}</p>`);
  expect(page(m)).toBe(`<p id="a">2${live("b", "3")}</p>`);
});

test("a locked live element keeps its own content", () => {
  const m = model(`<p id="a">${live("b", `0${live("c", "0")}`)}</p>`);
  m.lock("b", 0);
  m.diff(`<p id="a">${live("b", `1${live("c", "1")}`)}</p>`);
  expect(page(m)).toBe(`<p id="a">${live("b", `0${live("c", "1")}`)}</p>`);
});
