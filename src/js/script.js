import { createElement } from "./dom.js";
import { indexCatalog, isReadyProduct, previewPath } from "./catalog.js";
import { celebrate, isSheet, pulse, stopTransition, transition } from "./motion.js";

const app = document.querySelector("#app");
const DATA_URL = "./src/data/products.json?v=2";

// Keep the decoded starter images available across screen changes.
const starterImages = new Map();
const categoryImages = new Map();
let ready;
let ahead;

async function preload(url, fallback) {
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch (error) {
    if (!fallback) throw error;
    img.src = fallback;
    await img.decode();
  }
  starterImages.set(url, img);
  return img.src;
}

async function prepareCatalog() {
  const response = await fetch(DATA_URL);
  if (!response.ok) throw new Error(`Catalog HTTP ${response.status}`);
  const data = indexCatalog(await response.json());
  const covers = Array.from(data.groups.values(), async group => {
    const src = imagePath(group.img);
    if (src) categoryImages.set(group.id, await preload(previewPath(src), src));
  });
  await Promise.all([preload(document.querySelector("#product-atlas").href), ...covers]);
  catalog = data;
}

const PACKAGING_PRICE = 29;

const icons = {
  arrow: "./src/icons/Arrow.svg",
  cross: "./src/icons/Cross.svg",
  minus: "./src/icons/Minus.svg",
  plus: "./src/icons/Plus.svg",
};

let catalog;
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

function nutritionFeed(product) {
  // Interface B shows the key nutrition values in the feed to support quick comparison.
  const calories = roundedNutritionValue(product.calories);
  const proteins = roundedNutritionValue(product.proteins);
  const fats = roundedNutritionValue(product.fats);
  const carbs = roundedNutritionValue(product.carbs);
  const row = createElement("span", "product-card__nutrition", `${calories} ккал`);
  for (const value of [`Б:${proteins} г`, `Ж:${fats} г`, `У:${carbs} г`]) {
    const dot = createElement("span", "product-card__separator", " · ");
    dot.setAttribute("aria-hidden", "true");
    row.append(dot, value);
  }
  return row;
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
  const image = categoryImages.get(subCategory.id);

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

  if (isInterfaceB()) meta.classList.add("product-card__meta--b");
  if (product.amount) meta.append(createElement("span", "product-card__amount", product.amount));
  if (isInterfaceB()) meta.append(nutritionFeed(product));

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
  const box = createElement("div", className + " product-photo");
  box.dataset.photo = product.id;
  const src = imagePath(product.img);
  if (!src) return box;

  const preview = previewPath(src);
  const fullSize = className === "product-hero";
  const img = new Image();
  img.alt = productName(product);
  img.decoding = "async";
  if (className === "product-card__image") img.loading = "lazy";
  img.addEventListener("load", async () => {
    try {
      await img.decode();
      img.classList.add("ready");
    } catch {
      // The atlas remains visible if decoding fails.
    }
  });
  img.addEventListener("error", () => {
    if (img.getAttribute("src") !== src) img.src = src;
    else img.remove();
  });
  img.src = fullSize ? src : preview;
  if (img.complete && img.naturalWidth) img.classList.add("ready");
  box.append(img);

  // The list preview is normally cached. Keep it under the large photo
  // until the original has decoded, even when opened from a direct link.
  if (fullSize) {
    const intermediate = new Image();
    intermediate.src = preview;
    intermediate.decode().then(() => {
      if (!img.classList.contains("ready")) {
        box.style.background = `center / cover no-repeat url("${preview}")`;
      }
    }).catch(() => {});
  }
  return box;
}

function loadUpcomingPhotos(screen) {
  ahead?.disconnect();
  if (!screen.matches(".category-screen") || !("IntersectionObserver" in window)) return;
  ahead = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.loading = "eager";
      observer.unobserve(entry.target);
    }
  }, { root: screen, rootMargin: "700px 0px" });
  screen.querySelectorAll(".product-card__image img").forEach(img => ahead.observe(img));
}

function AddToCartButton(product) {
  const button = createElement("button", "add-button");
  button.type = "button";
  button.append(document.createTextNode(money(product.price)), createIcon("plus", ""));
  button.addEventListener("click", () => changeQuantity(product.id, 1));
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
  minus.addEventListener("click", () => changeQuantity(product.id, -1));
  plus.addEventListener("click", () => changeQuantity(product.id, 1));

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
  const product = catalog.products.get(id);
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

  minus.addEventListener("click", () => changeQuantity(productId, -1));
  plus.addEventListener("click", () => changeQuantity(productId, 1));

  control.append(minus, value, plus);
  return control;
}

function BasketItem(product) {
  const item = createElement("article", "basket-item");
  item.dataset.productId = normalizeId(product.id);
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
  minus.addEventListener("click", () => changeQuantity(product.id, -1));
  plus.addEventListener("click", () => changeQuantity(product.id, 1));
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

function changeQuantity(productId, delta) {
  const id = normalizeId(productId);
  const quantity = (cart[id] || 0) + delta;
  if (quantity > 0) cart[id] = quantity;
  else delete cart[id];
  saveCart();

  const screen = app.firstElementChild;
  if (route.screen === "category" && refreshFeedProduct(id)) return;
  if (route.screen === "product") {
    const product = catalog.products.get(id);
    screen.querySelector(".bottom-action").replaceWith(BottomActionBar(product));
    pulse(screen.querySelector(".bottom-action__total"));
    return;
  }
  if (route.screen === "basket" && getCartProducts().length) {
    const item = screen.querySelector(`.basket-item[data-product-id="${id}"]`);
    if (quantity > 0) item.querySelector(".quantity__value").textContent = quantity;
    else item.remove();
    const total = screen.querySelector(".basket-total__value");
    total.textContent = money(basketTotal());
    pulse(total);
    return;
  }
  // Removing the final item switches to the empty basket layout.
  render();
}

function getCartProducts() {
  return Object.keys(cart)
    .map((id) => catalog.products.get(id))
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
  startButton.addEventListener("click", async () => {
    startButton.disabled = true;
    startButton.textContent = "Готовим каталог…";
    const loaded = await ensureCatalog();
    if (!startButton.isConnected || route.screen !== "welcome") return;
    if (loaded) startTestSession();
    else {
      startButton.disabled = false;
      startButton.textContent = "Повторить загрузку";
    }
  });
  content.append(title, intro, task, reminder, startButton);
  screen.append(content);
  return screen;
}

function renderCatalog() {
  const screen = createElement("section", "screen");
  screen.append(TopChrome(Header({ title: "Каталог" })));

  for (const category of catalog.categories) {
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
  const subCategory = catalog.groups.get(route.subCategoryId) || catalog.groups.values().next().value;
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
  const product = catalog.products.get(normalizeId(route.productId)) || catalog.products.values().next().value;
  const subCategory = catalog.groupForProduct.get(normalizeId(product.id));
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

const statusBar = createStatusBar();
statusBar.setAttribute("aria-hidden", "true");
app.before(statusBar);

const positions = new Map();
const screens = {
  welcome: renderWelcome, catalog: renderCatalog, category: renderCategory,
  product: renderProduct, basket: renderBasket, summary: renderSummary,
};

function render(previousRoute = route) {
  const interrupted = stopTransition();
  const previous = app.firstElementChild?.matches(".loading-screen") ? null : app.firstElementChild;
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
  loadUpcomingPhotos(next);
  if (previous && previousRoute.variant === route.variant && !same) {
    transition(previous, next, previousRoute.screen, route.screen, interrupted);
    scroller(previous).scrollTop = offset;
  }
  if (celebrateCompletion && route.screen === "summary") celebrate(next);
  celebrateCompletion = false;
}

function ensureCatalog() {
  if (!ready) {
    ready = prepareCatalog().then(() => true).catch(error => {
      console.error("Catalog loading failed", error);
      ready = null;
      return false;
    });
  }
  return ready;
}

async function showRoute() {
  const requested = location.hash;
  const next = readRouteFromPage();
  const loading = ensureCatalog();
  if (!catalog && next.screen !== "welcome") {
    const message = createElement("div", "loading-screen", "Готовим каталог…");
    app.replaceChildren(message);
    const loaded = await loading;
    if (requested !== location.hash || !message.isConnected) return;
    if (!loaded) {
      const retry = createElement("button", "welcome-button", "Повторить загрузку");
      retry.addEventListener("click", showRoute);
      message.textContent = "Не удалось загрузить каталог";
      message.append(retry);
      return;
    }
  }
  const previousRoute = route;
  route = next;
  cart = readCart();
  render(previousRoute);
}

window.addEventListener("hashchange", showRoute);
showRoute();
