const app = document.querySelector("#app");
const DATA_URL = "./src/data/products.json";

const PACKAGING_PRICE = 29;

const icons = {
  arrow: "./src/icons/Arrow.svg",
  chevron: "./src/icons/Chevron.svg",
  cross: "./src/icons/Cross.svg",
  minus: "./src/icons/Minus.svg",
  plus: "./src/icons/Plus.svg",
};

let database = { categories: [] };
let productsById = new Map();
let route = readRouteFromPage();
let cart = readCart();

function readRouteFromPage() {
  const [path, query] = location.hash.slice(1).split("?");
  const [, variant, screen] = path.split("/");
  const params = new URLSearchParams(query);
  return {
    variant: variant?.toUpperCase() === "B" ? "B" : "A",
    screen: ["catalog", "category", "product", "basket", "summary"].includes(screen) ? screen : "welcome",
    subCategoryId: params.get("subcategory"),
    productId: params.get("product"),
  };
}

function storageKey(name) {
  return `grocery-ab-test:${route.variant}:${name}`;
}

// Cart data is kept small: product id -> quantity.
function readCart() {
  try {
    return JSON.parse(localStorage.getItem(storageKey("cart"))) || {};
  } catch {
    return {};
  }
}

function saveCart() {
  localStorage.setItem(storageKey("cart"), JSON.stringify(cart));
}

function clearCart() {
  cart = {};
  saveCart();
}

function readTestSession() {
  try {
    return JSON.parse(localStorage.getItem(storageKey("session"))) || null;
  } catch {
    return null;
  }
}

function saveTestSession(session) {
  localStorage.setItem(storageKey("session"), JSON.stringify(session));
}

function currentInterface() {
  return isInterfaceB() ? "Б" : "A";
}

function isInterfaceB() {
  return route.variant === "B";
}

function startTestSession() {
  clearCart();
  saveTestSession({
    interface: currentInterface(),
    startedAt: Date.now(),
    endedAt: null,
    total: 0,
  });
  navigate({ screen: "catalog" });
}

let celebrateCompletion = false;

function finishTestSession() {
  const now = Date.now();
  const currentSession = readTestSession() || { interface: currentInterface(), startedAt: now };

  saveTestSession({
    ...currentSession,
    endedAt: now,
    total: basketTotal(),
  });
  celebrateCompletion = true;
  navigate({ screen: "summary" });
}

function money(value) {
  return `${value || 0} ₽`;
}

function formatDuration(ms) {
  const safeMs = Math.max(0, ms || 0);
  const totalSeconds = Math.floor(safeMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const hundredths = Math.floor((safeMs % 1000) / 10);

  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(hundredths).padStart(2, "0")}`;
}

function normalizeId(value) {
  return String(value);
}

function imagePath(path) {
  if (!path) return "";
  return path.replace(".../img/", "./src/img/");
}

function isReadyProduct(product) {
  return Boolean(product && product.name && product.price);
}

function productName(product) {
  return product.name || "Скоро в продаже";
}

function productAmount(product) {
  return product.amount || " ";
}

function roundedNutritionValue(value) {
  // Spreadsheet cells may arrive as numbers, strings like "0.6 г", or empty values.
  const parsed = Number.parseFloat(String(value ?? "").replace(",", "."));
  if (Number.isNaN(parsed)) return 0;
  return Math.round(parsed);
}

function nutritionFeedText(product) {
  // Interface B shows the key nutrition values in the feed to support quick comparison.
  const calories = roundedNutritionValue(product.calories);
  const proteins = roundedNutritionValue(product.proteins);
  const fats = roundedNutritionValue(product.fats);
  const carbs = roundedNutritionValue(product.carbs);
  return `${calories} ккал · Б:${proteins} г · Ж:${fats} г · У:${carbs} г`;
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function createIcon(name, alt = "") {
  const icon = createElement("span", "icon");
  const iconUrl = new URL(icons[name], window.location.href).href;

  icon.style.setProperty("--icon-url", `url("${iconUrl}")`);
  if (alt) {
    icon.setAttribute("role", "img");
    icon.setAttribute("aria-label", alt);
  } else {
    icon.setAttribute("aria-hidden", "true");
  }
  return icon;
}

function createStatusBar() {
  const bar = createElement("div", "status-bar");
  bar.innerHTML = `
    <span>9:41</span>
    <span class="status-bar__icons" aria-hidden="true">
      <svg width="20" height="13" viewBox="0 0 20 13" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path fill-rule="evenodd" clip-rule="evenodd" d="M19.2 1.14623C19.2 0.513183 18.7224 0 18.1333 0H17.0667C16.4776 0 16 0.513183 16 1.14623V11.0802C16 11.7132 16.4776 12.2264 17.0667 12.2264H18.1333C18.7224 12.2264 19.2 11.7132 19.2 11.0802V1.14623ZM11.7659 2.44528H12.8326C13.4217 2.44528 13.8992 2.97078 13.8992 3.61902V11.0527C13.8992 11.7009 13.4217 12.2264 12.8326 12.2264H11.7659C11.1768 12.2264 10.6992 11.7009 10.6992 11.0527V3.61902C10.6992 2.97078 11.1768 2.44528 11.7659 2.44528ZM7.43411 5.09433H6.36745C5.77834 5.09433 5.30078 5.62652 5.30078 6.28301V11.0377C5.30078 11.6942 5.77834 12.2264 6.36745 12.2264H7.43411C8.02322 12.2264 8.50078 11.6942 8.50078 11.0377V6.28301C8.50078 5.62652 8.02322 5.09433 7.43411 5.09433ZM2.13333 7.53962H1.06667C0.477563 7.53962 0 8.06421 0 8.71132V11.0547C0 11.7018 0.477563 12.2264 1.06667 12.2264H2.13333C2.72244 12.2264 3.2 11.7018 3.2 11.0547V8.71132C3.2 8.06421 2.72244 7.53962 2.13333 7.53962Z" fill="currentColor"/>
      </svg>
      <svg width="18" height="13" viewBox="0 0 18 13" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path fill-rule="evenodd" clip-rule="evenodd" d="M8.5713 2.46628C11.0584 2.46639 13.4504 3.38847 15.2529 5.04195C15.3887 5.1696 15.6056 5.16799 15.7393 5.03834L17.0368 3.77487C17.1045 3.70911 17.1422 3.62004 17.1417 3.52735C17.1411 3.43467 17.1023 3.34603 17.0338 3.28104C12.3028 -1.09368 4.83907 -1.09368 0.108056 3.28104C0.039524 3.34598 0.000639766 3.4346 7.82398e-06 3.52728C-0.000624118 3.61996 0.0370483 3.70906 0.104689 3.77487L1.40255 5.03834C1.53615 5.16819 1.75327 5.1698 1.88893 5.04195C3.69167 3.38836 6.08395 2.46628 8.5713 2.46628ZM8.56795 6.68656C9.92527 6.68647 11.2341 7.19821 12.2403 8.12234C12.3763 8.2535 12.5907 8.25065 12.7234 8.11593L14.0106 6.79663C14.0784 6.72742 14.1161 6.63355 14.1151 6.536C14.1141 6.43844 14.0746 6.34536 14.0054 6.27757C10.9416 3.38672 6.19688 3.38672 3.13305 6.27757C3.06384 6.34536 3.02435 6.43849 3.02345 6.53607C3.02254 6.63366 3.06028 6.72752 3.12822 6.79663L4.41513 8.11593C4.54778 8.25065 4.76215 8.2535 4.89823 8.12234C5.90368 7.19882 7.21152 6.68713 8.56795 6.68656ZM11.0924 9.48011C11.0943 9.58546 11.0572 9.68703 10.9899 9.76084L8.81327 12.2156C8.74946 12.2877 8.66247 12.3283 8.5717 12.3283C8.48093 12.3283 8.39394 12.2877 8.33013 12.2156L6.1531 9.76084C6.08585 9.68697 6.04886 9.58537 6.05085 9.48002C6.05284 9.37467 6.09365 9.27491 6.16364 9.20429C7.55374 7.8904 9.58966 7.8904 10.9798 9.20429C11.0497 9.27497 11.0904 9.37476 11.0924 9.48011Z" fill="currentColor"/>
      </svg>
      <svg width="28" height="13" viewBox="0 0 28 13" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect opacity="0.35" x="0.5" y="0.5" width="24" height="12" rx="3.8" stroke="currentColor"/>
        <path opacity="0.4" d="M26 4.5V8.57547C26.8047 8.2303 27.328 7.42734 27.328 6.53774C27.328 5.64813 26.8047 4.84517 26 4.5" fill="currentColor"/>
        <rect x="2" y="2" width="21" height="9" rx="2.5" fill="currentColor"/>
      </svg>
    </span>
  `;
  return bar;
}

function TopChrome(header) {
  const chrome = createElement("div", "top-chrome");
  chrome.append(header);
  return chrome;
}

// A single header component is reused on catalog, category, item, and basket pages.
function Header({ title, back, close } = {}) {
  const header = createElement("header", "app-header");
  const left = createElement("div");
  const heading = createElement("h1", "app-header__title", title || "");
  const right = createElement("div");

  if (back) {
    const button = iconButton("arrow", "Назад", back);
    left.append(button);
  }

  if (close) {
    const button = iconButton("cross", "Закрыть", close);
    right.append(button);
  }

  header.append(left, heading, right);
  return header;
}

function iconButton(icon, label, onClick) {
  const button = createElement("button", "icon-button");
  button.type = "button";
  button.setAttribute("aria-label", label);
  button.append(createIcon(icon, ""));
  button.addEventListener("click", onClick);
  return button;
}

function CategoryCard(subCategory) {
  const button = createElement("button", "category-card");
  const image = imagePath(subCategory.img);

  button.type = "button";
  if (image) button.style.backgroundImage = `url("${image}")`;
  button.append(createElement("span", "category-card__name", subCategory.name || "Раздел"));
  button.addEventListener("click", () => navigate({ screen: "category", subCategoryId: subCategory.id }));
  return button;
}

// Product cards are intentionally data-driven, so incomplete JSON records become placeholders.
function ProductCard(product) {
  const article = createElement("article", "product-card");
  const imageButton = createElement("button", "product-card__open");
  const quantity = cart[normalizeId(product.id)] || 0;

  article.dataset.productId = normalizeId(product.id);
  imageButton.type = "button";
  imageButton.setAttribute("aria-label", productName(product));

  const imageBox = ProductImage(product, "product-card__image");
  if (quantity > 0) {
    imageBox.classList.add("product-card__image--active");
    imageBox.append(createElement("span", "product-card__counter", quantity));
  }

  const name = createElement("div", "product-card__name", productName(product));
  const meta = createElement("div", "product-card__meta");
  const feedNutrition = nutritionFeedText(product);

  if (isInterfaceB()) meta.classList.add("product-card__meta--b");
  if (product.amount) meta.append(createElement("span", "product-card__amount", product.amount));
  if (isInterfaceB()) meta.append(createElement("span", "product-card__nutrition", feedNutrition));

  imageButton.append(imageBox, name, meta);
  imageButton.addEventListener("click", () => {
    if (isReadyProduct(product)) navigate({ screen: "product", productId: product.id });
  });

  article.append(imageButton);
  if (isReadyProduct(product)) {
    article.append(quantity > 0 ? FeedCartControl(product, quantity) : AddToCartButton(product));
  }
  return article;
}

function ProductImage(product, className) {
  const box = createElement("div", className);
  const src = imagePath(product.img);
  if (src) {
    const img = document.createElement("img");
    img.src = src;
    img.alt = productName(product);
    img.addEventListener("error", () => img.remove());
    box.append(img);
  }
  return box;
}

function AddToCartButton(product, filled = false) {
  const button = createElement("button", filled ? "add-button add-button--filled" : "add-button");
  button.type = "button";
  if (filled) {
    button.innerHTML = `<span class="add-button__price">${money(product.price)}</span><span class="add-button__hint">15 минут</span>`;
  } else {
    button.append(document.createTextNode(money(product.price)), createIcon("plus", ""));
  }
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    addToCart(product.id, filled);
  });
  return button;
}

function FeedCartControl(product, quantity) {
  const control = createElement("div", "feed-cart-control");
  const minus = createElement("button", "feed-cart-control__button");
  const price = createElement("span", "feed-cart-control__price", money(product.price * quantity));
  const plus = createElement("button", "feed-cart-control__button");

  minus.type = "button";
  plus.type = "button";
  minus.setAttribute("aria-label", "Уменьшить количество");
  plus.setAttribute("aria-label", "Увеличить количество");
  minus.append(createIcon("minus", ""));
  plus.append(createIcon("plus", ""));
  minus.addEventListener("click", () => updateCart(product.id, quantity - 1));
  plus.addEventListener("click", () => updateCart(product.id, quantity + 1));

  control.append(minus, price, plus);
  return control;
}

function BasketFloatingButton() {
  const total = cartSubtotal();
  if (!total) return null;
  const button = createElement("button", "add-button add-button--filled floating-cart");
  button.type = "button";
  button.innerHTML = `<span class="add-button__price">${money(total)}</span><span class="add-button__hint">15 минут</span>`;
  button.addEventListener("click", () => navigate({ screen: "basket", subCategoryId: route.subCategoryId }));
  return button;
}

function refreshFeedProduct(productId) {
  const id = normalizeId(productId);
  const product = productsById.get(id);
  const card = app.firstElementChild.querySelector(`.product-card[data-product-id="${id}"]`);
  if (!product || !card) return false;

  const quantity = cart[id] || 0;
  const imageBox = card.querySelector(".product-card__image");
  const oldControl = card.querySelector(".add-button, .feed-cart-control");

  imageBox.classList.toggle("product-card__image--active", quantity > 0);
  imageBox.querySelector(".product-card__counter")?.remove();
  if (quantity > 0) imageBox.append(createElement("span", "product-card__counter", quantity));

  oldControl?.replaceWith(quantity > 0 ? FeedCartControl(product, quantity) : AddToCartButton(product));
  const hadCart = Boolean(app.querySelector(".floating-cart"));
  refreshFloatingCartButton(card.closest(".screen"));
  pulse(card.querySelector(".product-card__counter"));
  pulse(app.querySelector(hadCart ? ".floating-cart .add-button__price" : ".floating-cart"));
  return true;
}

function refreshFloatingCartButton(screen) {
  const previous = screen.querySelector(".floating-cart");
  const button = BasketFloatingButton();
  if (!button) previous?.remove();
  else if (previous) previous.replaceWith(button);
  else screen.append(button);
}

function QuantitySelector(productId) {
  const quantity = cart[normalizeId(productId)] || 0;
  const control = createElement("div", "quantity");
  const minus = createElement("button");
  const value = createElement("span", "quantity__value", quantity);
  const plus = createElement("button");

  minus.type = "button";
  plus.type = "button";
  minus.setAttribute("aria-label", "Уменьшить количество");
  plus.setAttribute("aria-label", "Увеличить количество");
  minus.append(createIcon("minus", ""));
  plus.append(createIcon("plus", ""));

  minus.addEventListener("click", () => updateCart(productId, quantity - 1));
  plus.addEventListener("click", () => updateCart(productId, quantity + 1));

  control.append(minus, value, plus);
  return control;
}

function BasketItem(product) {
  const item = createElement("article", "basket-item");
  const details = createElement("div");
  const price = createElement("div", "basket-item__price");

  details.append(
    createElement("h3", "basket-item__name", productName(product)),
    createElement("div", "basket-item__amount", productAmount(product)),
    QuantitySelector(product.id),
  );

  price.textContent = money(product.price);
  item.append(ProductImage(product, "basket-item__image"), details, price);
  return item;
}

function BottomActionBar(product) {
  const bar = createElement("div", "bottom-action");
  const quantity = cart[normalizeId(product.id)] || 0;
  const minus = createElement("button", "bottom-action__button");
  const center = createElement("div", "bottom-action__center");
  const plus = createElement("button", "bottom-action__button");

  minus.type = "button";
  plus.type = "button";
  minus.setAttribute("aria-label", "Уменьшить количество");
  plus.setAttribute("aria-label", "Добавить товар");
  minus.append(createIcon("minus", ""));
  plus.append(createIcon("plus", ""));

  center.append(createElement("span", "bottom-action__total", `${quantity || 1} × ${money(product.price)}`));
  minus.addEventListener("click", () => updateCart(product.id, Math.max(0, quantity - 1)));
  plus.addEventListener("click", () => updateCart(product.id, quantity + 1));
  if (quantity) {
    bar.append(minus, center, plus);
  } else {
    bar.classList.add("bottom-action--empty");
    plus.prepend(money(product.price));
    bar.append(plus);
  }
  return bar;
}

function navigate(nextRoute) {
  const params = new URLSearchParams();

  if (nextRoute.subCategoryId) params.set("subcategory", nextRoute.subCategoryId);
  if (nextRoute.productId) params.set("product", nextRoute.productId);

  const query = params.toString();
  window.location.hash = `/${route.variant}/${nextRoute.screen}${query ? `?${query}` : ""}`;
}

function rerenderCurrentPage() {
  render();
  pulse(app.querySelector(".bottom-action__total, .basket-total__value"));
}

function addToCart(productId, goToBasket = false) {
  const id = normalizeId(productId);
  cart[id] = (cart[id] || 0) + 1;
  saveCart();
  if (goToBasket) {
    navigate({ screen: "basket", subCategoryId: getSubCategoryByProduct(productId)?.id });
  } else if (route.screen === "category" && refreshFeedProduct(id)) {
    return;
  } else {
    rerenderCurrentPage();
  }
}

function updateCart(productId, quantity) {
  const id = normalizeId(productId);
  if (quantity <= 0) {
    delete cart[id];
  } else {
    cart[id] = quantity;
  }
  saveCart();
  if (route.screen === "category" && refreshFeedProduct(id)) return;
  rerenderCurrentPage();
}

function getSubCategory(subCategoryId) {
  for (const category of database.categories) {
    const found = (category.subCategories || []).find((item) => normalizeId(item.id) === normalizeId(subCategoryId));
    if (found) return found;
  }
  return null;
}

function getFirstSubCategory() {
  return database.categories.flatMap((category) => category.subCategories || []).find((sub) => sub.name);
}

function flattenProducts() {
  // The database is nested, so this helper creates a simple list for search/cart lookups.
  const products = [];
  for (const category of database.categories) {
    for (const subCategory of category.subCategories || []) {
      for (const type of subCategory.types || []) {
        for (const product of type.products || []) {
          products.push({ ...product, typeName: type.name, subCategoryName: subCategory.name });
        }
      }
    }
  }
  return products;
}

function getCartProducts() {
  return Object.keys(cart)
    .map((id) => productsById.get(id))
    .filter(Boolean);
}

function cartSubtotal() {
  return getCartProducts().reduce((sum, product) => sum + product.price * (cart[normalizeId(product.id)] || 0), 0);
}

function basketTotal() {
  const subtotal = cartSubtotal();
  return subtotal ? subtotal + PACKAGING_PRICE : 0;
}

function renderWelcome() {
  const screen = createElement("section", "screen welcome-screen");
  const content = createElement("div", "welcome-content");
  const title = createElement("h1", "welcome-title", "Привет 👋");
  const intro = createElement("p", "welcome-text", "Спасибо, что согласились поучаствовать в тестировании!");
  const task = createElement("div", "welcome-block");
  const reminder = createElement("div", "welcome-block");
  const startButton = createElement("button", "welcome-button", "Начать задание");

  task.innerHTML = `
    <p>Ваша задача — собрать продуктовую корзину <strong>на неделю</strong>, ориентируясь на заданные параметры питания:</p>
    <ol>
      <li>Дефицит калорий — 20%</li>
      <li>Соотношение БЖУ — 50%/25%/25%</li>
    </ol>
  `;
  reminder.innerHTML = `
    <p>Во время выполнения задания, пожалуйста, проговаривайте вслух свои мысли.</p>
    <p>Здесь нет правильных или неправильных действий — действуйте так, как сделали бы это в обычной жизни.</p>
  `;

  startButton.type = "button";
  startButton.addEventListener("click", startTestSession);
  content.append(title, intro, task, reminder, startButton);
  screen.append(content);
  return screen;
}

function renderCatalog() {
  const screen = createElement("section", "screen");
  screen.append(TopChrome(Header({ title: "Каталог" })));

  for (const category of database.categories) {
    const section = createElement("section", "section");
    section.append(createElement("h2", "section__title", category.name));

    const grid = createElement("div", "category-grid");
    (category.subCategories || []).forEach((sub) => grid.append(CategoryCard(sub)));
    section.append(grid);
    screen.append(section);
  }

  refreshFloatingCartButton(screen);
  return screen;
}

function renderCategory() {
  const subCategory = getSubCategory(route.subCategoryId) || getFirstSubCategory();
  const screen = createElement("section", "screen category-screen");
  screen.append(
    TopChrome(Header({
      title: subCategory.name,
      back: () => navigate({ screen: "catalog" }),
    })),
  );

  for (const type of subCategory.types || []) {
    const group = createElement("section", "product-group");
    group.append(createElement("h2", "product-group__title", type.name));
    const grid = createElement("div", "products-grid");
    (type.products || []).forEach((product) => grid.append(ProductCard(product)));
    group.append(grid);
    screen.append(group);
  }

  if (!subCategory.types || subCategory.types.length === 0) {
    screen.append(createElement("p", "empty", "Товары скоро появятся"));
  }

  refreshFloatingCartButton(screen);
  return screen;
}

function renderProduct() {
  const product = productsById.get(normalizeId(route.productId)) || flattenProducts().find(isReadyProduct);
  const subCategory = getSubCategoryByProduct(product.id) || getFirstSubCategory();
  const screen = createElement("section", "screen product-screen");
  const layout = createElement("div", "product-layout");
  const info = createElement("section", "product-info");
  const nutrition = createElement("div", "nutrition");

  const close = iconButton("cross", "Закрыть", () => navigate({ screen: "category", subCategoryId: subCategory.id }));
  close.classList.add("product-close");

  [
    [product.calories || "0", "ккал"],
    [product.proteins || "0", "белки"],
    [product.fats || "0", "жиры"],
    [product.carbs || "0", "углеводы"],
  ].forEach(([value, label]) => {
    const item = createElement("div", "nutrition__item");
    item.append(createElement("span", "nutrition__value", value), createElement("span", "nutrition__label", label));
    nutrition.append(item);
  });

  info.append(
    createElement("h1", "product-title", productName(product)),
    createElement("div", "muted-label", "В 100 граммах"),
    nutrition,
  );

  if (product.contents) {
    info.append(createElement("div", "divider"), createElement("div", "muted-label", "Состав"), createElement("p", "contents", product.contents));
  }

  if (product.amount) {
    info.querySelector(".product-title").append(createElement("span", "product-weight", " " + product.amount));
  }
  const scroll = createElement("div", "product-scroll");
  scroll.append(ProductImage(product, "product-hero"), info);
  layout.append(close, scroll, BottomActionBar(product));
  screen.append(layout);
  return screen;
}

function renderBasket() {
  const screen = createElement("section", "screen basket-screen");
  const body = createElement("div", "basket-body");
  const top = createElement("header", "basket-top");
  const titleBox = createElement("div");
  const items = getCartProducts();
  const total = basketTotal();

  titleBox.append(createElement("h1", "basket-address", "Кронверкский пр., 49"), createElement("div", "basket-subtitle", "Университет ИТМО"));
  const returnRoute = route.subCategoryId
    ? { screen: "category", subCategoryId: route.subCategoryId }
    : { screen: "catalog" };
  top.append(titleBox, iconButton("cross", "Закрыть корзину", () => navigate(returnRoute)));
  body.append(top);

  if (items.length) {
    const card = createElement("section", "basket-card");
    card.append(createElement("h2", "basket-card__title", "Доставка 15 минут"));
    items.forEach((product) => card.append(BasketItem(product)));
    const packaging = createElement("div", "basket-row");
    packaging.append(createElement("span", "", "Упаковка заказа"), createElement("span", "", money(PACKAGING_PRICE)));
    card.append(packaging);
    body.append(card);
  } else {
    body.append(createElement("div", "empty", "Корзина пока пустая"));
  }

  const totalBox = createElement("div", "basket-total");
  totalBox.append(createElement("span", "basket-total__label", "Итого"), createElement("strong", "basket-total__value", money(total)));
  const pay = createElement("button", "pay-button", "Оформить заказ");
  pay.type = "button";
  pay.addEventListener("click", finishTestSession);
  body.append(totalBox, pay);
  screen.append(body);
  return screen;
}

function renderSummary() {
  const session = readTestSession();
  const endedAt = session?.endedAt || Date.now();
  const startedAt = session?.startedAt || endedAt;
  const screen = createElement("section", "screen summary-screen");
  const mark = createElement("div", "summary-mark");
  mark.setAttribute("aria-hidden", "true");
  mark.innerHTML = `<svg width="32" height="32" viewBox="0 0 32 32">
    <path d="M7 16.5l6 6L25 10" pathLength="1" fill="none" stroke="currentColor"
      stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
  const title = createElement("h1", "summary-title", "Спасибо за участие!");
  const card = createElement("section", "summary-card");
  const rows = [
    ["Интерфейс", session?.interface || currentInterface()],
    ["Время выполнения", formatDuration(endedAt - startedAt)],
  ];

  for (const [label, value] of rows) {
    const row = createElement("div", "summary-row");
    row.append(createElement("span", "", label), createElement("strong", "", value));
    card.append(row);
  }
  screen.append(mark, title, card);
  return screen;
}

// Play once after checkout. Reloading a saved result stays quiet.
function celebrate(screen) {
  const mark = screen.querySelector(".summary-mark");
  const reveal = { delay: 280, fill: "backwards", easing: "ease-out" };
  mark.animate([
    { opacity: 0, transform: "scale(.4)" },
    { opacity: 1, transform: "scale(1.16)", offset: .46 },
    { transform: "scale(.96)", offset: .73 },
    { transform: "scale(1)" },
  ], { ...reveal, duration: 460 });
  mark.querySelector("path").animate([
    { strokeDasharray: "1", strokeDashoffset: "1" },
    { strokeDasharray: "1", strokeDashoffset: "0" },
  ], { ...reveal, delay: 390, duration: 240 });

  for (const [i, node] of [screen.querySelector("h1"), screen.querySelector(".summary-card")].entries()) {
    node.animate([
      { opacity: 0, transform: "translateY(12px)" },
      { opacity: 1, transform: "translateY(0)" },
    ], { ...reveal, delay: 440 + i * 75, duration: 320 });
  }

  // Two short fans leave the title and result values unobstructed.
  const colors = ["#f34461", "#ffba45", "#ff829c", "#24b995"];
  for (let i = 0; i < 20; i++) {
    const bit = createElement("i", "summary-confetti");
    const side = i % 2 ? 1 : -1;
    const angle = ((i >> 1) * 13 - 92) * Math.PI / 180;
    const distance = 77 + (i * 37 % 55);
    const x = side * Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance;
    const spin = side * (130 + i * 23);
    bit.style.background = colors[(i * 3 + Math.floor(i / 4)) % colors.length];
    if (i % 3 === 0) Object.assign(bit.style, { height: "6px", borderRadius: "50%" });
    mark.append(bit);
    const flight = bit.animate([
      { opacity: 0, transform: `translate(${side * 22}px,-6px) scale(.3)` },
      { opacity: 1, transform: `translate(${x * .74}px,${y * .78 - 13}px) rotate(${spin * .45}deg)`, offset: .32 },
      { opacity: .95, transform: `translate(${x}px,${y}px) rotate(${spin}deg)`, offset: .63 },
      { opacity: 0, transform: `translate(${x * 1.12}px,${y + 40}px) rotate(${spin * 1.5}deg) scale(.45)` },
    ], { delay: 495 + i % 4 * 13, duration: 510 + i % 5 * 36, fill: "both" });
    flight.onfinish = () => bit.remove();
  }
}

function getSubCategoryByProduct(productId) {
  for (const category of database.categories) {
    for (const subCategory of category.subCategories || []) {
      for (const type of subCategory.types || []) {
        const found = (type.products || []).find((product) => normalizeId(product.id) === normalizeId(productId));
        if (found) return subCategory;
      }
    }
  }
  return null;
}

const statusBar = createStatusBar();
statusBar.setAttribute("aria-hidden", "true");
app.before(statusBar);

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const positions = new Map();
const screens = {
  welcome: renderWelcome, catalog: renderCatalog, category: renderCategory,
  product: renderProduct, basket: renderBasket, summary: renderSummary,
};

function pulse(element) {
  if (!element || reducedMotion.matches) return;
  element.animate([
    { transform: "scale(.91)" }, { transform: "scale(1.035)", offset: .62 },
    { transform: "scale(1)" },
  ], { duration: 210, easing: "ease-out" });
}

const isSheet = name => name === "product" || name === "basket";
let activeTransition = null;

function stopTransition() {
  if (!activeTransition) return null;
  const { animations, outgoing, panel, backdrop, dimmer } = activeTransition;
  // A second tap can reverse a sheet before it has settled.
  const interrupted = panel ? {
    y: new DOMMatrix(getComputedStyle(panel).transform).m42 / panel.offsetHeight,
    opacity: Number(getComputedStyle(dimmer).opacity),
  } : null;
  activeTransition = null;
  animations.forEach(animation => animation.cancel());
  outgoing.remove();
  dimmer?.remove();
  panel?.classList.remove("sheet-front");
  backdrop.classList.remove("sheet-back");
  return interrupted;
}

function transition(previous, next, from, to, interrupted) {
  if (reducedMotion.matches || from === to) return;
  const modal = isSheet(from) || isSheet(to);
  const closing = modal ? isSheet(from) : from === "category" && to === "catalog";
  const [front, back] = closing ? [previous, next] : [next, previous];
  previous.inert = true;
  previous.setAttribute("aria-hidden", "true");
  Object.assign(previous.style, { position: "absolute", inset: "0", zIndex: closing ? 2 : -1 });
  app.append(previous);

  const animations = [];
  let dimmer;
  if (modal) {
    const start = interrupted?.y ?? (closing ? 0 : 1);
    const end = closing ? 1 : 0;
    const opacity = interrupted?.opacity ?? (1 - start);
    const timing = {
      duration: (closing ? 350 : 410) * Math.max(.35, Math.abs(end - start)),
      easing: closing ? "cubic-bezier(.27,.12,.28,1)" : "cubic-bezier(.2,.8,.2,1)",
      fill: "both",
    };
    const restingRadius = parseFloat(getComputedStyle(front.firstElementChild).borderTopLeftRadius);
    const radius = y => Math.max(restingRadius, Math.min(28, y * 280));
    const position = y => ({
      transform: `translateY(${y * 100}%)`,
      clipPath: `inset(0 round ${radius(y)}px ${radius(y)}px 0 0)`,
    });
    previous.style.removeProperty("z-index");
    front.classList.add("sheet-front");
    back.classList.add("sheet-back");
    dimmer = createElement("div", "sheet-dimmer");
    dimmer.setAttribute("aria-hidden", "true");
    app.append(dimmer);
    const target = closing ? 0 : 1;
    animations.push(
      front.animate([position(start), position(end)], timing),
      dimmer.animate([
        { opacity },
        { offset: .55, opacity: opacity + (target - opacity) * (closing ? .30 : .80) },
        { opacity: target },
      ], timing),
    );
  } else {
    const timing = { duration: 290, easing: "cubic-bezier(.22,.72,.16,1)",
      direction: closing ? "reverse" : "normal", fill: "both" };
    animations.push(
      front.animate([{ transform: "translateX(100%)" }, { transform: "none" }], timing),
      back.animate([{ transform: "none" }, { transform: "translateX(-22%)" }], timing),
    );
  }
  activeTransition = { animations, outgoing: previous, panel: modal ? front : null, backdrop: back, dimmer };
  animations[0].onfinish = () => {
    if (activeTransition?.animations === animations) stopTransition();
  };
}

function render(previousRoute = route) {
  const interrupted = stopTransition();
  const previous = app.firstElementChild;
  const key = r => [r.variant, r.screen, r.subCategoryId, r.productId].join("/");
  const scroller = el => el.querySelector(".product-scroll") || el;
  let offset = 0;
  if (previous) {
    offset = scroller(previous).scrollTop;
    positions.set(key(previousRoute), offset);
  }
  const same = key(previousRoute) === key(route);
  const returning = route.screen === "catalog" || route.screen === "category";
  if (previousRoute.screen === "welcome" || route.screen === "welcome") positions.clear();
  const next = screens[route.screen]();
  statusBar.classList.toggle("dark", isSheet(route.screen));
  app.replaceChildren(next);
  scroller(next).scrollTop = same || returning ? positions.get(key(route)) || 0 : 0;
  if (previous && previousRoute.variant === route.variant && !same) {
    transition(previous, next, previousRoute.screen, route.screen, interrupted);
    scroller(previous).scrollTop = offset;
  }
  if (celebrateCompletion && route.screen === "summary" && !reducedMotion.matches) celebrate(next);
  celebrateCompletion = false;
}

async function start() {
  const response = await fetch(DATA_URL);
  database = await response.json();
  productsById = new Map(flattenProducts().filter(isReadyProduct).map((product) => [normalizeId(product.id), product]));
  function showRoute() {
    const previousRoute = route;
    route = readRouteFromPage();
    cart = readCart();
    render(previousRoute);
  }
  window.addEventListener("hashchange", showRoute);
  showRoute();
}

start().catch(() => {
  app.textContent = "Не удалось загрузить каталог.";
});
