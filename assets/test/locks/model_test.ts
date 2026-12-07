import Model from "./model";

const page = (model: Model) => model.page.innerHTML;

test("an element that moves out of a lock moves immediately", () => {
  const model = new Model('<p id="a"><b id="b">0</b>0</p><p id="c"></p>');
  model.lock("a", 0);
  model.diff('<p id="a">1</p><p id="c"><b id="b">1</b></p>');
  expect(page(model)).toBe('<p id="a">0</p><p id="c"><b id="b">1</b></p>');
  model.ack(0);
  expect(page(model)).toBe('<p id="a">1</p><p id="c"><b id="b">1</b></p>');
});

test("a lock inside of another one is released independently", () => {
  const model = new Model('<p id="a">0<b id="b">0</b></p>');
  model.lock("a", 0);
  model.lock("b", 1);
  model.diff('<p id="a">1<b id="b">1</b></p>');
  model.ack(0);
  expect(page(model)).toBe('<p id="a">1<b id="b">0</b></p>');
  model.ack(1);
  expect(page(model)).toBe('<p id="a">1<b id="b">1</b></p>');
});

test("a hidden element keeps its content until its own ack", () => {
  const model = new Model('<p id="a"></p><b id="b">0</b>');
  model.lock("a", 0);
  model.lock("b", 1);
  model.diff('<p id="a"><b id="b">1</b></p>');
  expect(page(model)).toBe('<p id="a"></p>');
  model.ack(0);
  expect(page(model)).toBe('<p id="a"><b id="b">0</b></p>');
  model.ack(1);
  expect(page(model)).toBe('<p id="a"><b id="b">1</b></p>');
});
