export function isReadyProduct(product) {
  return Boolean(product && product.name && product.price);
}

export function indexCatalog({ categories }) {
  const groups = new Map();
  const products = new Map();
  const groupForProduct = new Map();
  for (const category of categories) {
    for (const group of category.subCategories || []) {
      const groupId = String(group.id);
      if (groups.has(groupId)) throw new Error(`Duplicate category ID: ${groupId}`);
      groups.set(groupId, group);
      for (const type of group.types || []) {
        for (const product of type.products || []) {
          if (!isReadyProduct(product)) continue;
          const id = String(product.id);
          if (products.has(id)) throw new Error(`Duplicate product ID: ${id}`);
          products.set(id, product);
          groupForProduct.set(id, group);
        }
      }
    }
  }
  return { categories, groups, products, groupForProduct };
}

export function previewPath(path) {
  return path.replace("./src/img/", "./src/img/preview/").replace(/\.jpg$/i, ".webp");
}
