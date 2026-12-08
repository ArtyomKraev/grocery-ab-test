import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { indexCatalog, previewPath } from "../src/js/catalog.js";

const root = new URL("../", import.meta.url);
const data = JSON.parse(readFileSync(new URL("src/data/products.json", root), "utf8"));
const catalog = indexCatalog(data);

test("each item has an original image and a matching preview", () => {
  for (const item of [...catalog.groups.values(), ...catalog.products.values()]) {
    const path = item.img.replace(".../img/", "./src/img/");
    for (const file of [path, previewPath(path)]) {
      assert.ok(existsSync(new URL(file, root)), file);
    }
  }
});

test("oranges, limes and mandarins have distinct IDs, photos and prices", () => {
  for (const [id, name, price, photo] of [
    ["1233", "Апельсины, для сока", 149, "1234"],
    ["1234", "Лайм", 129, "1233"],
    ["1235", "Мандарины Марокко", 139, "1235"],
  ]) {
    const item = catalog.products.get(id);
    assert.equal(item.name, name);
    assert.equal(item.price, price);
    assert.equal(item.img, `.../img/products/product_${photo}.jpg`);
    assert.equal(catalog.groupForProduct.get(id).id, 12);
  }
});

test("numeric and string forms of the same ID cannot overwrite a product", () => {
  const copy = structuredClone(data);
  const items = copy.categories[0].subCategories[0].types[0].products;
  items[1].id = String(items[0].id);
  assert.throws(() => indexCatalog(copy), /Duplicate product ID/);
});
