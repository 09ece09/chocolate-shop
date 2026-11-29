/* Customer storefront: browse, cart, and WhatsApp checkout. */
(function () {
  var query = "";
  var category = "All";
  var orderOpen = false;
  var orderStep = "cart";
  var orderJustCompleted = false;
  var orderReview = null;
  var orderShared = false;
  var orderPdfUrl = "";
  var orderPdfError = "";
  var quickViewOpen = false;
  var quickViewProductId = "";
  var quickViewLastFocus = null;
  var quickViewCloseTimer = 0;
  var quickImagePointers = {};
  var quickImageZoom = 1;
  var quickImageX = 0;
  var quickImageY = 0;
  var quickImagePinchStart = 0;
  var quickImagePinchZoom = 1;
  var quickImageDragStart = null;
  var quickImageMoved = false;
  var quickImageSuppressClick = false;
  var quickViewScrollY = 0;
  var quickViewBodyStyles = null;
  var quickViewScrollLocked = false;

  function stockClass(stock) {
    if (stock <= 0) return "stock out";
    if (stock <= 5) return "stock low";
    return "stock";
  }

  function stockLabel(stock) {
    if (stock <= 0) return "Out of stock";
    return "In Stock: " + stock;
  }

  function categoryLabel(name) {
    var labels = {
      All: "All Products",
      Bars: "Chocolate Bars",
      Candy: "Candy",
      Chocolate: "Chocolate",
      Jars: "Chocolate Jars",
      Jelly: "Jelly"
    };
    return labels[name] || name;
  }

  function visibleProducts() {
    var q = query.trim().toLowerCase();
    return MH.products().filter(function (product) {
      var hay = (product.name + " " + (product.category || "") + " " + (product.description || "")).toLowerCase();
      var matchesQuery = !q || hay.indexOf(q) !== -1;
      var matchesCategory = category === "All" || product.category === category;
      return matchesQuery && matchesCategory;
    });
  }

  function categories() {
    var found = {};
    MH.products().forEach(function (product) {
      if (product.category) found[product.category] = true;
    });
    return ["All"].concat(Object.keys(found).sort());
  }

  function renderCategories() {
    var cats = categories();
    if (cats.indexOf(category) === -1) category = "All";
    document.querySelector(".header-categories > [data-cat='All']").setAttribute("aria-pressed", category === "All" ? "true" : "false");
    document.getElementById("cats").innerHTML = cats.slice(1).map(function (name) {
      var pressed = name === category ? "true" : "false";
      return '<button type="button" class="chip" data-cat="' + MH.esc(name) + '" aria-pressed="' + pressed + '">' + MH.esc(categoryLabel(name)) + "</button>";
    }).join("");
  }

  function card(product, index) {
    var stock = Math.max(0, Math.floor(Number(product.stock) || 0));
    var sellingPrice = Math.max(0, Number(product.price) || 0);
    var hasMrp = product.mrp !== null && product.mrp !== undefined &&
      product.mrp !== "" && isFinite(Number(product.mrp)) && Number(product.mrp) >= 0;
    var mrp = hasMrp ? Number(product.mrp) : null;
    var savings = hasMrp ? Math.max(0, mrp - sellingPrice) : 0;
    var savingsPercent = mrp > 0 ? Math.round(savings / mrp * 100) : 0;
    var hasPackQuantity = product.packQuantity !== null && product.packQuantity !== undefined &&
      isFinite(Number(product.packQuantity)) && Number(product.packQuantity) >= 1;
    var hasUnitPrice = product.unitPrice !== null && product.unitPrice !== undefined &&
      product.unitPrice !== "" && isFinite(Number(product.unitPrice)) && Number(product.unitPrice) >= 0;
    var qty = MH.qtyOf(product.id);
    var src = MH.safeSrc(product.image);
    var fallbackLabel = product.icon || "MH";
    var media = src
      ? '<button type="button" class="product-image-trigger" data-quick-view="' + MH.esc(product.id) + '" aria-haspopup="dialog" aria-controls="quick-view-root" aria-label="View details for ' + MH.esc(product.name) + '"><img src="' + MH.esc(src) + '" alt="' + MH.esc(product.name) + '" data-fallback="' + MH.esc(fallbackLabel) + '" loading="lazy" decoding="async"></button>'
      : '<button type="button" class="product-image-trigger" data-quick-view="' + MH.esc(product.id) + '" aria-haspopup="dialog" aria-controls="quick-view-root" aria-label="View details for ' + MH.esc(product.name) + '"><span class="ph" role="img" aria-label="Product image">' + MH.esc(fallbackLabel) + "</span></button>";
    var controls = qty > 0
      ? '<div class="qty"><div class="stepper"><button type="button" data-act="dec" data-id="' + MH.esc(product.id) + '" aria-label="Decrease quantity">−</button><b>' + qty + '</b><button type="button" data-act="inc" data-id="' + MH.esc(product.id) + '" aria-label="Increase quantity"' + (qty >= stock ? " disabled" : "") + '>+</button></div><button type="button" class="linkish" data-act="remove" data-id="' + MH.esc(product.id) + '">Remove</button></div>'
      : "";
    var adminActive = window.MHAdmin && window.MHAdmin.isActive && window.MHAdmin.isActive();
    var adminControls = adminActive
      ? '<div class="card-admin" aria-label="Admin item controls">' +
        '<button type="button" class="card-admin-btn" data-admin-act="stock-dec" data-id="' + MH.esc(product.id) + '" title="Decrease stock">−1</button>' +
        '<button type="button" class="card-admin-btn" data-admin-act="stock-inc" data-id="' + MH.esc(product.id) + '" title="Increase stock">+1</button>' +
        '<button type="button" class="card-admin-btn primary" data-admin-act="edit" data-id="' + MH.esc(product.id) + '">Edit</button>' +
        '<button type="button" class="card-admin-btn danger" data-admin-act="del" data-id="' + MH.esc(product.id) + '">Delete</button>' +
        "</div>"
      : "";
    var priceDetails = '<div class="price-breakdown">' +
      '<div class="price-row selling"><strong>' + MH.esc(MH.money(sellingPrice)) + '</strong><span>Selling Price</span></div>' +
      (hasMrp && mrp > sellingPrice
        ? '<div class="price-comparison"><span class="mrp-price">MRP <s>' + MH.esc(MH.money(mrp)) + "</s></span>" +
          '<span class="savings-badge">Save ' + MH.esc(MH.money(savings)) + ' <small>' + savingsPercent + '% off</small></span>' +
          "</div>"
        : "") +
      "</div>";
    var packDetails = hasPackQuantity || hasUnitPrice
      ? '<div class="pack-details">' +
        (hasPackQuantity ? '<p>Quantity: <strong>' + Math.floor(Number(product.packQuantity)) + " pieces</strong></p>" : "") +
        (hasUnitPrice ? '<p>Selling Price per piece: <strong>' + MH.esc(MH.money(Number(product.unitPrice))) + "</strong></p>" : "") +
        "</div>"
      : "";
    return '<article class="card" style="animation-delay:' + Math.min(index, 8) * 40 + 'ms">' +
      '<div class="card-media">' + media + '<span class="pill">' + MH.esc(categoryLabel(product.category || "Sweet")) + "</span></div>" +
      '<div class="card-body"><h3>' + MH.esc(product.name) + "</h3>" +
      packDetails +
      (product.description ? '<p class="desc">' + MH.esc(product.description) + "</p>" : "") +
      priceDetails +
      '<div class="meta"><span class="' + stockClass(stock) + '">' + stockLabel(stock) + "</span></div>" +
      '<button type="button" class="btn" data-act="add" data-id="' + MH.esc(product.id) + '"' + (stock <= 0 || qty >= stock ? " disabled" : "") + ">Add to Cart</button>" +
      controls + adminControls + "</div></article>";
  }

  function quickViewImages(product) {
    var sources = [];
    if (product && Array.isArray(product.images)) {
      product.images.forEach(function (image) {
        var src = MH.safeSrc(typeof image === "string" ? image : image && (image.src || image.url));
        if (src && sources.indexOf(src) === -1) sources.push(src);
      });
    }
    var primary = MH.safeSrc(product && product.image);
    if (primary && sources.indexOf(primary) === -1) sources.unshift(primary);
    return sources;
  }

  function renderQuickView(productId, trigger) {
    var product = MH.products().filter(function (item) { return item.id === productId; })[0];
    if (!product) return;
    window.clearTimeout(quickViewCloseTimer);
    quickViewOpen = true;
    quickViewProductId = productId;
    quickViewLastFocus = trigger || document.activeElement;
    quickImagePointers = {};
    quickImageMoved = false;
    quickImageSuppressClick = false;
    setQuickImageZoom(1, 0, 0);

    var stock = Math.max(0, Math.floor(Number(product.stock) || 0));
    var price = Math.max(0, Number(product.price) || 0);
    var hasMrp = product.mrp !== null && product.mrp !== undefined &&
      product.mrp !== "" && isFinite(Number(product.mrp)) && Number(product.mrp) >= 0;
    var mrp = hasMrp ? Number(product.mrp) : null;
    var savings = hasMrp ? Math.max(0, mrp - price) : 0;
    var savingsPercent = mrp > 0 ? Math.round(savings / mrp * 100) : 0;
    var hasQuantity = product.packQuantity !== null && product.packQuantity !== undefined &&
      isFinite(Number(product.packQuantity)) && Number(product.packQuantity) >= 1;
    var hasUnitPrice = product.unitPrice !== null && product.unitPrice !== undefined &&
      product.unitPrice !== "" && isFinite(Number(product.unitPrice)) && Number(product.unitPrice) >= 0;
    var cartQuantity = MH.qtyOf(product.id);
    var packetDetails = String(product.description || "").match(/Quantity:\s*(\d+)\s+packets?\s*\/\s*Selling Price per packet:\s*₹?\s*(\d+(?:\.\d+)?)/i);
    var images = quickViewImages(product);
    var fallback = product.icon || "MH";
    var mainImage = images.length
      ? '<img class="quick-view-image" id="quick-view-image" src="' + MH.esc(images[0]) + '" alt="' + MH.esc(product.name) + '" draggable="false">'
      : '<span class="quick-view-image-fallback" role="img" aria-label="Product image">' + MH.esc(fallback) + "</span>";
    var thumbnails = images.length > 1
      ? '<div class="quick-view-thumbnails" role="group" aria-label="More product images">' + images.map(function (src, index) {
        return '<button type="button" class="quick-view-thumbnail' + (index === 0 ? " is-active" : "") + '" data-quick-image="' + index + '" aria-label="Show product image ' + (index + 1) + '" aria-pressed="' + (index === 0 ? "true" : "false") + '"><img src="' + MH.esc(src) + '" alt="" loading="lazy" decoding="async"></button>';
      }).join("") + "</div>"
      : "";
    var root = document.getElementById("quick-view-root");
    root.innerHTML = '<div class="modal quick-view-overlay" id="quick-view-modal">' +
      '<section class="quick-view-dialog" role="dialog" aria-modal="true" aria-labelledby="quick-view-title" tabindex="-1">' +
      '<button type="button" class="quick-view-close" data-quick-close aria-label="Close product details">×</button>' +
      '<div class="quick-view-gallery"><div class="quick-view-image-stage' + (images.length ? " is-loading" : "") + '" id="quick-view-image-stage">' +
      '<button type="button" class="quick-view-image-trigger" id="quick-view-zoom" aria-label="Zoom product image" aria-pressed="false"' + (images.length ? "" : " disabled") + ">" +
      mainImage + '</button></div><p class="quick-view-image-hint">Tap image to view larger</p>' + thumbnails + "</div>" +
      '<div class="quick-view-details"><span class="quick-view-category">' + MH.esc(categoryLabel(product.category || "Sweet")) + "</span>" +
      '<h2 id="quick-view-title">' + MH.esc(product.name) + "</h2>" +
      '<dl class="quick-view-specs">' +
      '<div><dt>Quantity</dt><dd>' + (hasQuantity ? Math.floor(Number(product.packQuantity)) + " pieces" : (packetDetails ? packetDetails[1] + " packets" : "Not provided")) + "</dd></div>" +
      '<div><dt>' + (packetDetails && !hasUnitPrice ? "Selling price per packet" : "Selling price per piece") + "</dt><dd>" + (hasUnitPrice ? MH.esc(MH.money(Number(product.unitPrice))) : (packetDetails ? MH.esc(MH.money(Number(packetDetails[2]))) : "Not provided")) + "</dd></div>" +
      '<div><dt>Total selling price</dt><dd>' + MH.esc(MH.money(price)) + "</dd></div>" +
      '<div><dt>MRP</dt><dd>' + (hasMrp ? (mrp > price ? '<s>' + MH.esc(MH.money(mrp)) + "</s>" : MH.esc(MH.money(mrp))) : "Not provided") + "</dd></div>" +
      '<div><dt>You save</dt><dd>' + (hasMrp ? '<span class="quick-view-saving">' + MH.esc(MH.money(savings)) + " (" + savingsPercent + "% off)</span>" : "Not provided") + "</dd></div>" +
      "</dl>" +
      '<p class="quick-view-stock ' + stockClass(stock) + '" id="quick-view-stock">' + stockLabel(stock) + "</p>" +
      (product.description ? '<p class="quick-view-description">' + MH.esc(product.description) + "</p>" : "") +
      '<div class="quick-view-cart-quantity" id="quick-view-cart-quantity" role="group" aria-label="Cart quantity">' +
      '<span>In cart</span><div class="quick-view-cart-stepper">' +
      '<button type="button" data-act="dec" data-id="' + MH.esc(product.id) + '" aria-label="Decrease cart quantity for ' + MH.esc(product.name) + '"' + (cartQuantity <= 0 ? " disabled" : "") + '>−</button>' +
      '<output id="quick-view-cart-qty" aria-live="polite">' + cartQuantity + "</output>" +
      '<button type="button" data-act="inc" data-id="' + MH.esc(product.id) + '" aria-label="Increase cart quantity for ' + MH.esc(product.name) + '"' + (stock <= 0 || cartQuantity >= stock ? " disabled" : "") + '>+</button></div></div>' +
      '<button type="button" class="btn quick-view-add" id="quick-view-add" data-act="add" data-id="' + MH.esc(product.id) + '"' +
      (stock <= 0 || MH.qtyOf(product.id) >= stock ? " disabled" : "") + ">Add to Cart</button></div></section></div>";
    root.hidden = false;
    if (!quickViewScrollLocked) {
      quickViewScrollY = window.scrollY || window.pageYOffset || 0;
      quickViewBodyStyles = {
        position: document.body.style.position,
        top: document.body.style.top,
        width: document.body.style.width,
        overflow: document.body.style.overflow
      };
      document.body.classList.add("lock");
      document.body.style.position = "fixed";
      document.body.style.top = "-" + quickViewScrollY + "px";
      document.body.style.width = "100%";
      document.body.style.overflow = "hidden";
      quickViewScrollLocked = true;
    }

    var image = document.getElementById("quick-view-image");
    if (image) {
      image.addEventListener("load", function () {
        image.classList.add("is-loaded");
        var imageStage = document.getElementById("quick-view-image-stage");
        if (imageStage) imageStage.classList.remove("is-loading");
      });
      if (image.complete && image.naturalWidth) {
        image.classList.add("is-loaded");
        var loadedStage = document.getElementById("quick-view-image-stage");
        if (loadedStage) loadedStage.classList.remove("is-loading");
      }
    }
    var stage = document.getElementById("quick-view-image-stage");
    if (stage) {
      stage.addEventListener("pointerdown", onQuickImagePointerDown);
      stage.addEventListener("pointermove", onQuickImagePointerMove);
      stage.addEventListener("pointerup", onQuickImagePointerEnd);
      stage.addEventListener("pointercancel", onQuickImagePointerEnd);
    }
    window.requestAnimationFrame(function () {
      var close = root.querySelector("[data-quick-close]");
      if (close && quickViewOpen) close.focus();
    });
  }

  function setQuickImageZoom(scale, x, y) {
    quickImageZoom = Math.max(1, Math.min(4, scale));
    quickImageX = quickImageZoom === 1 ? 0 : (x || 0);
    quickImageY = quickImageZoom === 1 ? 0 : (y || 0);
    var stage = document.getElementById("quick-view-image-stage");
    if (stage && quickImageZoom > 1) {
      var maxX = stage.clientWidth * (quickImageZoom - 1) / 2;
      var maxY = stage.clientHeight * (quickImageZoom - 1) / 2;
      quickImageX = Math.max(-maxX, Math.min(maxX, quickImageX));
      quickImageY = Math.max(-maxY, Math.min(maxY, quickImageY));
    }
    var image = document.getElementById("quick-view-image");
    if (image) image.style.transform = "translate(" + quickImageX + "px, " + quickImageY + "px) scale(" + quickImageZoom + ")";
    var control = document.getElementById("quick-view-zoom");
    if (control) {
      control.setAttribute("aria-pressed", quickImageZoom > 1 ? "true" : "false");
      control.setAttribute("aria-label", quickImageZoom > 1 ? "Zoom out product image" : "Zoom product image");
    }
  }

  function onQuickImagePointerDown(event) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    quickImagePointers[event.pointerId] = { x: event.clientX, y: event.clientY };
    if (event.target.setPointerCapture) event.target.setPointerCapture(event.pointerId);
    if (Object.keys(quickImagePointers).length === 2) {
      var points = Object.keys(quickImagePointers).map(function (id) { return quickImagePointers[id]; });
      quickImagePinchStart = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      quickImagePinchZoom = quickImageZoom;
      quickImageDragStart = null;
    } else {
      quickImageDragStart = { x: event.clientX, y: event.clientY, offsetX: quickImageX, offsetY: quickImageY };
    }
    quickImageMoved = false;
  }

  function onQuickImagePointerMove(event) {
    if (!quickImagePointers[event.pointerId]) return;
    quickImagePointers[event.pointerId] = { x: event.clientX, y: event.clientY };
    var ids = Object.keys(quickImagePointers);
    if (ids.length > 1 && quickImagePinchStart) {
      var points = ids.map(function (id) { return quickImagePointers[id]; });
      var distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      setQuickImageZoom(quickImagePinchZoom * distance / quickImagePinchStart, quickImageX, quickImageY);
      quickImageMoved = true;
    } else if (quickImageZoom > 1 && quickImageDragStart) {
      var dx = event.clientX - quickImageDragStart.x;
      var dy = event.clientY - quickImageDragStart.y;
      if (Math.abs(dx) + Math.abs(dy) > 8) quickImageMoved = true;
      setQuickImageZoom(quickImageZoom, quickImageDragStart.offsetX + dx, quickImageDragStart.offsetY + dy);
    }
  }

  function onQuickImagePointerEnd(event) {
    delete quickImagePointers[event.pointerId];
    quickImagePinchStart = 0;
    var remaining = Object.keys(quickImagePointers);
    quickImageDragStart = remaining.length && quickImageZoom > 1
      ? { x: quickImagePointers[remaining[0]].x, y: quickImagePointers[remaining[0]].y, offsetX: quickImageX, offsetY: quickImageY }
      : null;
    if (!remaining.length && quickImageMoved) {
      quickImageSuppressClick = true;
      window.setTimeout(function () { quickImageSuppressClick = false; }, 0);
    }
  }

  function updateQuickViewAvailability() {
    if (!quickViewOpen) return;
    var product = MH.products().filter(function (item) { return item.id === quickViewProductId; })[0];
    if (!product) { closeQuickView(); return; }
    var stock = Math.max(0, Math.floor(Number(product.stock) || 0));
    var quantity = MH.qtyOf(product.id);
    var stockNode = document.getElementById("quick-view-stock");
    var addButton = document.getElementById("quick-view-add");
    var quantityNode = document.getElementById("quick-view-cart-qty");
    var decreaseButton = document.querySelector("#quick-view-cart-quantity [data-act='dec']");
    var increaseButton = document.querySelector("#quick-view-cart-quantity [data-act='inc']");
    if (stockNode) {
      stockNode.className = "quick-view-stock " + stockClass(stock);
      stockNode.textContent = stockLabel(stock);
    }
    if (quantityNode) quantityNode.textContent = String(quantity);
    if (decreaseButton) decreaseButton.disabled = quantity <= 0;
    if (increaseButton) increaseButton.disabled = stock <= 0 || quantity >= stock;
    if (addButton) addButton.disabled = stock <= 0 || quantity >= stock;
  }

  function closeQuickView() {
    if (!quickViewOpen) return;
    quickViewOpen = false;
    var root = document.getElementById("quick-view-root");
    var modal = document.getElementById("quick-view-modal");
    if (modal) modal.classList.add("is-closing");
    window.clearTimeout(quickViewCloseTimer);
    quickViewCloseTimer = window.setTimeout(function () {
      root.hidden = true;
      root.innerHTML = "";
      if (quickViewScrollLocked) {
        document.body.style.position = quickViewBodyStyles.position;
        document.body.style.top = quickViewBodyStyles.top;
        document.body.style.width = quickViewBodyStyles.width;
        document.body.style.overflow = quickViewBodyStyles.overflow;
        document.body.classList.remove("lock");
        quickViewScrollLocked = false;
      }
      var focusTarget = quickViewLastFocus;
      if (!focusTarget || !focusTarget.isConnected) {
        var triggers = document.querySelectorAll("[data-quick-view]");
        for (var i = 0; i < triggers.length; i++) {
          if (triggers[i].dataset.quickView === quickViewProductId) { focusTarget = triggers[i]; break; }
        }
      }
      if (focusTarget && focusTarget.isConnected && typeof focusTarget.focus === "function") focusTarget.focus({ preventScroll: true });
      else {
        var catalogHeading = document.querySelector("#catalog h2");
        if (catalogHeading) { catalogHeading.setAttribute("tabindex", "-1"); catalogHeading.focus({ preventScroll: true }); }
      }
      var scrollBehavior = document.documentElement.style.scrollBehavior;
      document.documentElement.style.scrollBehavior = "auto";
      window.scrollTo(0, quickViewScrollY);
      window.requestAnimationFrame(function () { document.documentElement.style.scrollBehavior = scrollBehavior; });
      quickViewLastFocus = null;
    }, 190);
  }

  function renderGrid() {
    renderCategories();
    var list = visibleProducts();
    var grid = document.getElementById("grid");
    document.getElementById("result-count").textContent = list.length + (list.length === 1 ? " product" : " products");
    grid.innerHTML = list.length
      ? list.map(card).join("")
      : '<p class="empty">No products match your search. Try another term or category.</p>';
  }

  function renderChrome() {
    var shop = MH.settings().shopName || "M.H Chocolate Shop";
    document.title = shop + " — Premium Wholesale Chocolate";
    document.querySelectorAll("[data-shop]").forEach(function (node) { node.textContent = shop; });
    var shelf = document.getElementById("shelf-count");
    if (shelf) shelf.textContent = String(MH.products().length);
    var info = MH.totals();
    document.getElementById("cart-count").textContent = String(info.qty);
    document.getElementById("float-count").textContent = String(info.qty);
    document.getElementById("float-total").textContent = MH.money(info.amount);
    document.getElementById("cart-count").hidden = info.qty === 0;
    document.getElementById("float-cart").setAttribute(
      "aria-label",
      "Continue order: " + info.qty + (info.qty === 1 ? " item" : " items") + ", total " + MH.money(info.amount)
    );
  }

  function renderSummary() {
    var box = document.getElementById("order-summary");
    if (!box) return;
    var info = MH.totals();
    var stickySummary = document.getElementById("order-sticky-summary");
    if (stickySummary) {
      stickySummary.hidden = info.qty === 0;
      stickySummary.innerHTML = '<div><span>' + (orderStep === "review" || orderReview ? "Items" : "Total items") + '</span><strong>' + info.qty + '</strong></div>' +
        '<div class="sticky-total"><span>Total</span><strong>' + MH.esc(MH.money(info.amount)) + '</strong></div>';
    }
    var continueButton = document.getElementById("continue-to-review");
    if (continueButton) continueButton.disabled = info.qty === 0;
    if (!info.qty) {
      if (orderJustCompleted) {
        var shop = MH.settings().shopName || "M.H Chocolate Shop";
        box.innerHTML = '<div class="note order-done" role="status"><strong>Order sent!</strong> Your cart is now empty. Thank you for ordering from ' + MH.esc(shop) + '.</div>';
      } else {
        box.innerHTML = '<p class="empty">Your cart is empty. Add a chocolate to start an order.</p>';
      }
      var send = document.getElementById("send-order");
      if (send) send.disabled = true;
      return;
    }
    var pendingHtml = MH.hasPendingOrder()
      ? '<div class="order-confirm" role="region" aria-label="Confirm WhatsApp order">' +
        '<p class="order-confirm-title">Did you send this order on WhatsApp?</p>' +
        '<p class="order-confirm-text">Confirm if you completed the order to empty your cart, or keep these items if you did not send it.</p>' +
        '<div class="order-confirm-actions">' +
        '<button type="button" class="btn" data-act="confirm-sent">Yes, Order Sent</button>' +
        '<button type="button" class="btn secondary" data-act="keep-cart">No, Keep in Cart</button>' +
        '</div></div>'
      : "";
    var rows = info.items.map(function (item) {
      var src = MH.safeSrc(item.image);
      var image = src
        ? '<img class="cart-thumb" src="' + MH.esc(src) + '" alt="' + MH.esc(item.name) + '" loading="lazy" decoding="async">'
        : '<span class="cart-thumb cart-thumb-fallback" aria-hidden="true">🍫</span>';
      return '<article class="cart-line" data-cart-item="' + MH.esc(item.id) + '">' + image +
        '<div class="cart-line-content"><div class="cart-item-copy"><b>' + MH.esc(item.name) + '</b><span>' + MH.esc(MH.money(item.price)) + ' each</span></div>' +
        '<div class="cart-line-actions"><div class="cart-stepper">' +
        '<button type="button" data-act="dec" data-id="' + MH.esc(item.id) + '" aria-label="Decrease quantity of ' + MH.esc(item.name) + '">−</button>' +
        '<b class="cart-quantity" aria-live="polite">' + item.qty + '</b>' +
        '<button type="button" data-act="inc" data-id="' + MH.esc(item.id) + '" aria-label="Increase quantity of ' + MH.esc(item.name) + '"' + (item.qty >= item.stock ? " disabled" : "") + '>+</button>' +
        '</div><b class="cart-line-total">' + MH.esc(MH.money(item.qty * item.price)) + '</b>' +
        '<button type="button" class="cart-remove" data-act="remove" data-id="' + MH.esc(item.id) + '" aria-label="Remove ' + MH.esc(item.name) + ' from cart">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-.8 13H6.8L6 7m4 4v5m4-5v5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
        '</button></div></div></article>';
    }).join("");
    box.innerHTML = pendingHtml + '<div class="cart-lines">' + rows + '</div>';
    var send = document.getElementById("send-order");
    if (send) send.disabled = false;
  }

  function renderOrderReview(order) {
    var review = document.getElementById("order-review");
    if (!review) return;
    var close = document.querySelector("#order-modal .order-close");
    if (close) close.remove();
    var person = order.customer;
    var mapUrl = safeMapLink(person.mapLink);
    var mapQuery = person.latitude && person.longitude
      ? String(person.latitude) + "," + String(person.longitude)
      : "";
    var mapCoordinates = mapUrl && !mapQuery
      ? mapUrl.replace(/%2C/ig, ",").match(/(?:@|[?&](?:q|query)=)(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/i)
      : null;
    if (mapCoordinates) mapQuery = mapCoordinates[1] + "," + mapCoordinates[2];
    var mapPreviewUrl = mapUrl
      ? "https://maps.google.com/maps?q=" + encodeURIComponent(mapQuery) + "&z=15&output=embed"
      : "";
    var sharedPrompt = orderShared
      ? '<div class="order-confirm" role="region" aria-label="Confirm WhatsApp order">' +
        '<p class="order-confirm-title">Did you send this order on WhatsApp?</p>' +
          '<p class="order-confirm-text">Confirm only after you have tapped Send in the shop chat.</p>' +
        '<div class="order-confirm-actions">' +
        '<button type="button" class="btn" data-act="confirm-sent">Yes, Order Sent</button>' +
        '<button type="button" class="btn secondary" data-act="keep-cart">No, Keep in Cart</button>' +
        '</div></div>'
      : "";
    var address = person.address || (mapUrl ? "Shared location" : "");
    var addressLines = address.split(/\r?\n/).filter(Boolean).map(function (line) {
      return '<span>' + MH.esc(line) + '</span>';
    }).join("");

    review.innerHTML =
      '<header class="final-checkout-header">' +
        '<div><button type="button" class="final-checkout-back" data-act="back-to-review">← Review Order</button>' +
          '<p>Verify products before placing order</p></div>' +
      '</header>' +
      '<section class="final-order-items" aria-label="Ordered products">' +
        '<div class="final-section-heading"><h3>Ordered items</h3><span>' + order.qty + (order.qty === 1 ? " item" : " items") + '</span></div>' +
        '<div class="review-items final-review-items">' + orderItemMarkup(order.items) + '</div>' +
      '</section>' +
      '<section class="final-order-summary" aria-label="Order summary">' +
        '<h3>Order Summary</h3>' +
        '<div><span>Items Total</span><strong>' + MH.esc(MH.money(order.amount)) + '</strong></div>' +
        '<div><span>Delivery</span><strong class="final-delivery-free">Free</strong></div>' +
        '<div class="final-summary-total"><span>Total</span><strong>' + MH.esc(MH.money(order.amount)) + '</strong></div>' +
      '</section>' +
      sharedPrompt +
      '<section class="review-contact-card" aria-label="Customer contact details">' +
        '<div><span>👤 Customer</span><strong>' + MH.esc(person.name) + '</strong></div>' +
        '<div><span>📞 Phone</span><strong>' + MH.esc(person.phone) + '</strong></div>' +
      '</section>' +
      '<section class="review-location-card" aria-label="Delivery location">' +
        '<div class="review-location-heading"><strong><span aria-hidden="true">📍</span> Delivery location</strong>' +
          '<span class="review-location-badge ' + (mapUrl ? "is-verified" : "") + '">' +
            (mapUrl ? "● Location verified" : "Address provided") + '</span></div>' +
        '<div class="review-location-layout' + (mapPreviewUrl ? " has-map" : "") + '"><div class="review-location-copy">' +
          '<p class="review-location-address"><span aria-hidden="true">🏠</span><span>' +
            (addressLines || '<span>Delivery address not provided</span>') + '</span></p>' +
          (mapUrl ? '<a class="review-location-view" href="' + MH.esc(mapUrl) + '" target="_blank" rel="noopener noreferrer">View on Google Maps <span aria-hidden="true">↗</span></a>' : '') +
        '</div>' +
        (mapPreviewUrl
          ? '<div class="review-map-preview"><iframe title="Shared delivery location map" src="' + MH.esc(mapPreviewUrl) + '" loading="lazy" referrerpolicy="no-referrer"></iframe></div>'
          : '') + '</div>' +
      '</section>' +
      '<section class="review-invoice-header final-order-meta" aria-label="Order details">' +
        '<div class="final-order-meta-line">' +
          '<div class="review-invoice-brand"><span aria-hidden="true">🏪</span><strong>' + MH.esc(MH.settings().shopName) + '</strong></div>' +
          '<strong class="review-order-id">#' + MH.esc(order.orderId) + '</strong>' +
        '</div>' +
        '<div class="final-order-datetime"><span>' + MH.esc(order.date) + '</span><span>' + MH.esc(order.time) + '</span></div>' +
      '</section>' +
      '<div class="final-secondary-actions">' +
        (orderPdfUrl
          ? '<a id="download-order-pdf" class="final-invoice-link" href="' + MH.esc(orderPdfUrl) + '" download="' + MH.esc(order.orderId) + '.pdf">📄 Download Invoice PDF</a>'
          : '<p class="order-pdf-error" role="status">' + MH.esc(orderPdfError || "Invoice PDF is unavailable.") + '</p>') +
        '<button class="order-edit-btn" type="button" data-act="edit-order">Edit delivery details</button>' +
      '</div>';
    var header = review.querySelector(".final-checkout-header");
    if (close && header) header.appendChild(close);
  }

  function orderItemMarkup(items) {
    return items.map(function (item) {
      var src = MH.safeSrc(item.image);
      var image = src
        ? '<img class="cart-thumb" src="' + MH.esc(src) + '" alt="' + MH.esc(item.name) + '" loading="lazy" decoding="async">'
        : '<span class="cart-thumb cart-thumb-fallback" aria-hidden="true">🍫</span>';
      return '<article class="cart-line review-order-item">' + image +
        '<div class="cart-line-content"><div class="cart-item-copy"><b>' + MH.esc(item.name) + '</b>' +
        (item.variant ? '<span class="review-item-variant">' + MH.esc(item.variant) + '</span>' +
          '<span class="checkout-unit-price">' + MH.esc(MH.money(item.price)) + ' × ' + item.qty + '</span>' : '') + '</div>' +
        '<div class="review-item-details"><span>Qty: ' + item.qty + '</span>' +
        '<strong>' + MH.esc(MH.money(item.qty * item.price)) + '</strong></div></div></article>';
    }).join("");
  }

  function renderOrderItemReview() {
    var items = MH.totals().items;
    var list = document.getElementById("order-item-review-list");
    var count = document.getElementById("order-item-review-count");
    if (list) list.innerHTML = orderItemMarkup(items);
    if (count) count.textContent = String(items.length);
  }

  function pdfText(value) {
    return String(value == null ? "" : value).replace(/₹/g, "INR ").replace(/[^\x20-\x7E]/g, "?");
  }

  function pdfMoney(amount) {
    var currency = MH.settings().currency || "INR";
    if (currency === "₹") currency = "INR";
    return pdfText(currency).trim() + " " +
      new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(Number(amount) || 0);
  }

  function safeMapLink(value) {
    var link = String(value || "");
    return /^https:\/\/(maps\.google\.com|maps\.app\.goo\.gl|www\.google\.com\/maps)(?:[/?#]|$)/i.test(link) ? link : "";
  }

  function createOrderPdf(order) {
    var JsPDF = window.jspdf && window.jspdf.jsPDF;
    if (!JsPDF) throw new Error("The PDF invoice library did not load. Check your connection and refresh.");

    var pageWidth = 360;
    var pageHeight = 640;
    var doc = new JsPDF({ orientation: "portrait", unit: "pt", format: [pageWidth, pageHeight] });
    var margin = 20;
    var contentWidth = pageWidth - margin * 2;
    var colors = {
      chocolate: [45, 27, 20],
      gold: [166, 130, 25],
      goldLight: [228, 197, 106],
      cream: [255, 248, 232],
      paper: [250, 247, 240],
      ink: [45, 27, 20],
      muted: [122, 98, 86],
      line: [225, 216, 203],
      white: [255, 255, 255]
    };
    var y = 0;

    function text(value, x, top, size, color, weight, align) {
      doc.setFont("helvetica", weight || "normal");
      doc.setFontSize(size);
      doc.setTextColor(color[0], color[1], color[2]);
      var options = align ? { align: align } : {};
      var safeValue = Array.isArray(value) ? value.map(pdfText) : pdfText(value);
      doc.text(safeValue, x, top, options);
    }

    function drawHeader(continued) {
      doc.setFillColor(colors.chocolate[0], colors.chocolate[1], colors.chocolate[2]);
      doc.rect(0, 0, pageWidth, continued ? 58 : 78, "F");
      text("M.H CHOCOLATE SHOP", margin, 30, 15, colors.cream, "bold");
      text(continued ? "ORDER INVOICE - CONTINUED" : "ARTISAN CHOCOLATE HOUSE", margin, 47, 8, colors.goldLight, "normal");
      text("ORDER INVOICE", pageWidth - margin, 30, 8, colors.goldLight, "bold", "right");
      if (!continued) {
        doc.setFillColor(colors.gold[0], colors.gold[1], colors.gold[2]);
        doc.roundedRect(margin, 62, 42, 3, 1, 1, "F");
      }
    }

    function addContinuationPage() {
      doc.addPage([pageWidth, pageHeight], "portrait");
      drawHeader(true);
      y = 74;
    }

    function ensureSpace(height) {
      if (y + height > pageHeight - 40) addContinuationPage();
    }

    function drawItemsHeader(label) {
      ensureSpace(24);
      text(label, margin, y + 10, 9, colors.gold, "bold");
      y += 18;
    }

    drawHeader(false);
    y = 94;
    doc.setFillColor(colors.paper[0], colors.paper[1], colors.paper[2]);
    doc.roundedRect(margin, y, contentWidth, 54, 7, 7, "F");
    text("ORDER ID", margin + 11, y + 16, 7, colors.muted, "bold");
    text(order.orderId, margin + 11, y + 34, 10, colors.ink, "bold");
    text(order.date, pageWidth - margin - 11, y + 17, 8, colors.ink, "bold", "right");
    text(order.time, pageWidth - margin - 11, y + 34, 8, colors.muted, "normal", "right");
    y += 64;

    var customer = order.customer;
    var locationUrl = safeMapLink(customer.mapLink);
    var address = customer.address || (locationUrl ? "Shared location" : "Address not provided");
    var storeNameLines = doc.splitTextToSize(pdfText(customer.shopName), contentWidth - 24);
    var contactLines = doc.splitTextToSize(pdfText(customer.name), contentWidth - 24);
    var customerHeight = 40 + storeNameLines.length * 12 + contactLines.length * 11;
    ensureSpace(customerHeight + 8);
    doc.setDrawColor(colors.line[0], colors.line[1], colors.line[2]);
    doc.setFillColor(colors.white[0], colors.white[1], colors.white[2]);
    doc.roundedRect(margin, y, contentWidth, customerHeight, 7, 7, "FD");
    text("SHOP / CUSTOMER", margin + 12, y + 16, 8, colors.gold, "bold");
    text(storeNameLines, margin + 12, y + 32, 9, colors.ink, "bold");
    text(contactLines, margin + 12, y + 32 + storeNameLines.length * 12, 8, colors.muted, "normal");
    text("Phone: " + customer.phone, margin + 12, y + 32 + storeNameLines.length * 12 + contactLines.length * 11, 8, colors.muted, "normal");
    y += customerHeight + 8;

    var addressLines = doc.splitTextToSize(pdfText(address), contentWidth - 24);
    var addressHeight = 34 + addressLines.length * 11 + (locationUrl ? 17 : 0);
    ensureSpace(addressHeight + 8);
    doc.setFillColor(colors.white[0], colors.white[1], colors.white[2]);
    doc.roundedRect(margin, y, contentWidth, addressHeight, 7, 7, "FD");
    text("DELIVERY ADDRESS", margin + 12, y + 16, 8, colors.gold, "bold");
    text(addressLines, margin + 12, y + 31, 8, colors.ink, "normal");
    if (locationUrl) {
      var linkLabel = "Open delivery location in Google Maps";
      var linkX = margin + 12;
      var linkY = y + 32 + addressLines.length * 11 + 8;
      text(linkLabel, linkX, linkY, 8, [45, 95, 150], "bold");
      doc.link(linkX, linkY - 9, doc.getTextWidth(linkLabel), 12, { url: locationUrl });
    }

    y += addressHeight + 12;
    drawItemsHeader("ORDER ITEMS");
    order.items.forEach(function (item, index) {
      var nameLines = doc.splitTextToSize(pdfText(item.name), contentWidth - 54);
      var rowHeight = Math.max(50, 36 + nameLines.length * 11);
      if (y + rowHeight > pageHeight - 40) {
        addContinuationPage();
        drawItemsHeader("ORDER ITEMS (CONTINUED)");
      }
      doc.setFillColor(index % 2 === 0 ? colors.paper[0] : colors.white[0], index % 2 === 0 ? colors.paper[1] : colors.white[1], index % 2 === 0 ? colors.paper[2] : colors.white[2]);
      doc.roundedRect(margin, y, contentWidth, rowHeight, 6, 6, "F");
      text(String(index + 1).padStart(2, "0"), margin + 10, y + 17, 8, colors.gold, "bold");
      text(nameLines, margin + 36, y + 17, 9, colors.ink, "bold");
      text("Qty " + item.qty + " x " + pdfMoney(item.price), margin + 10, y + rowHeight - 9, 8, colors.muted, "normal");
      text(pdfMoney(item.qty * item.price), pageWidth - margin - 10, y + rowHeight - 9, 9, colors.ink, "bold", "right");
      doc.setDrawColor(colors.line[0], colors.line[1], colors.line[2]);
      doc.setLineWidth(0.5);
      y += rowHeight;
      doc.line(margin, y, pageWidth - margin, y);
      y += 6;
    });

    ensureSpace(102);
    y += 4;
    doc.setFillColor(colors.paper[0], colors.paper[1], colors.paper[2]);
    doc.roundedRect(margin, y, contentWidth, 96, 7, 7, "F");
    text("ORDER SUMMARY", margin + 12, y + 17, 8, colors.gold, "bold");
    text("Total products", margin + 12, y + 36, 8, colors.muted, "normal");
    text(String(order.items.length), pageWidth - margin - 12, y + 36, 8, colors.ink, "bold", "right");
    text("Total quantity", margin + 12, y + 52, 8, colors.muted, "normal");
    text(String(order.qty), pageWidth - margin - 12, y + 52, 8, colors.ink, "bold", "right");
    doc.setFillColor(colors.chocolate[0], colors.chocolate[1], colors.chocolate[2]);
    doc.roundedRect(margin + 6, y + 64, contentWidth - 12, 24, 5, 5, "F");
    text("GRAND TOTAL", margin + 14, y + 80, 8, colors.cream, "bold");
    text(pdfMoney(order.amount), pageWidth - margin - 14, y + 80, 10, colors.goldLight, "bold", "right");

    var pages = doc.getNumberOfPages();
    for (var page = 1; page <= pages; page++) {
      doc.setPage(page);
      doc.setDrawColor(colors.line[0], colors.line[1], colors.line[2]);
      doc.setLineWidth(0.6);
      doc.line(margin, pageHeight - 28, pageWidth - margin, pageHeight - 28);
      text("M.H Chocolate Shop | " + order.orderId, margin, pageHeight - 15, 6, colors.muted, "normal");
      text(page + "/" + pages, pageWidth - margin, pageHeight - 15, 6, colors.muted, "normal", "right");
    }
    return doc.output("blob");
  }

  function prepareOrderPdf(order) {
    if (orderPdfUrl) URL.revokeObjectURL(orderPdfUrl);
    orderPdfUrl = "";
    orderPdfError = "";
    try {
      orderPdfUrl = URL.createObjectURL(createOrderPdf(order));
    } catch (err) {
      orderPdfError = err.message || "Could not prepare the PDF invoice.";
    }
  }

  function setShareStatus(message, whatsappUrl) {
    var status = document.getElementById("order-share-status");
    var whatsappLink = document.getElementById("order-whatsapp-link");
    if (!status || !whatsappLink) return;
    status.textContent = message;
    status.hidden = !message;
    whatsappLink.hidden = !whatsappUrl;
    whatsappLink.href = whatsappUrl || "#";
  }

  function markOrderShared() {
    orderShared = true;
    MH.setPendingOrder(true);
    renderOrderReview(orderReview);
    var label = document.getElementById("send-order-label");
    if (label) label.textContent = "Open WhatsApp again";
  }

  function sendOrderToWhatsApp(order, error) {
    var whatsappUrl = MH.whatsappUrl(order);
    if (!whatsappUrl) {
      error.textContent = "The shop WhatsApp number is missing. Ask the shop to set it in admin settings.";
      return;
    }
    var whatsappLink = document.getElementById("order-whatsapp-link");
    if (whatsappLink) whatsappLink.href = whatsappUrl;
    markOrderShared();
    setShareStatus("WhatsApp is opening with the full order addressed to the shop. Tap Send in WhatsApp to place your order.", whatsappUrl);
    var chatWindow = window.open(whatsappUrl, "_blank");
    if (chatWindow) chatWindow.opener = null;
  }

  function renderLocationStatus(mapLink) {
    var status = document.getElementById("location-status");
    var safeLink = safeMapLink(mapLink);
    if (!status) return;
    status.innerHTML = safeLink
      ? '<div class="location-success-card"><strong>✅ Location Shared Successfully</strong><span>Location received for accurate delivery.</span><a href="' + MH.esc(safeLink) + '" target="_blank" rel="noopener noreferrer">View on Map</a></div>'
      : '<p class="location-help">Share a map location for faster delivery. Address is optional when location is shared.</p>';
  }

  function addressFieldsFromCustomer(person, savedAddress) {
    var fields = {
      area: String(person.street || ""),
      landmark: String(person.landmark || ""),
      town: "",
      pin: ""
    };
    var labels = {
      "area/market": "area",
      "area": "area",
      "road/landmark": "landmark",
      "landmark": "landmark",
      "road": "landmark",
      "town": "town",
      "pin code": "pin",
      "pin": "pin",
      "pincode": "pin"
    };
    var foundLabel = false;
    String(savedAddress || "").split(/\r?\n/).forEach(function (line) {
      var match = line.match(/^\s*([^:]+):\s*(.*?)\s*$/);
      if (!match) return;
      var key = match[1].trim().toLowerCase();
      if (!labels[key]) return;
      fields[labels[key]] = match[2];
      foundLabel = true;
    });
    if (!foundLabel && !fields.area) fields.area = String(savedAddress || "");
    return fields;
  }

  function composeDeliveryAddress(fields) {
    return [
      fields.area && "Area/Market: " + fields.area.trim(),
      fields.landmark && "Landmark: " + fields.landmark.trim(),
      fields.town && "Town: " + fields.town.trim(),
      fields.pin && "PIN Code: " + fields.pin.trim()
    ].filter(Boolean).join("\n");
  }

  function openOrder() {
    orderOpen = true;
    orderStep = "cart";
    orderReview = null;
    orderShared = false;
    var root = document.getElementById("modal-root");
    var person = MH.customer();
    var savedMapLink = safeMapLink(person.mapLink);
    var savedAddress = String(person.address || "");
    if (savedMapLink && savedAddress === "Google Maps: " + savedMapLink) savedAddress = "";
    var addressFields = addressFieldsFromCustomer(person, savedAddress);

    root.hidden = false;
    root.innerHTML = '<div class="modal" id="order-modal"><form class="sheet order-sheet" id="order-form" novalidate>' +
      '<button type="button" class="close order-close" data-act="close" aria-label="Close order and return to shop">×<span>Close</span></button>' +
      '<p class="eyebrow order-eyebrow"><span class="eyebrow-dot"></span> WHOLESALE CHECKOUT</p>' +
      '<h2 id="checkout-step-title">Your order</h2><p class="sheet-lead" id="checkout-step-lead">Review your items before adding delivery details.</p>' +
      '<div id="order-details-step"><div id="order-cart-step"><div id="order-summary"></div></div>' +
      '<div id="order-item-review-step" hidden><section class="review-items-section" aria-label="Review order items">' +
        '<h3>Order items <span id="order-item-review-count">0</span></h3><div class="review-items" id="order-item-review-list"></div>' +
      '</section></div><div id="order-delivery-step" hidden>' +
      '<section class="delivery-card business-details-card" aria-labelledby="delivery-info-title">' +
        '<div class="delivery-section-heading"><span class="delivery-section-icon">01</span><div><h3 id="delivery-info-title">Delivery Information</h3><p>Shop and customer details for order confirmation.</p></div></div>' +
        '<div class="delivery-fields-grid">' +
          '<label class="field"><span>Shop Name <b>*</b></span><input id="cust-store-name" name="shopName" autocomplete="organization" required placeholder="ABC Sweets & Snacks" value="' + MH.esc(person.shopName || "") + '"></label>' +
          '<label class="field"><span>Customer Name <b>*</b></span><input id="cust-name" name="name" autocomplete="name" required placeholder="Your full name" value="' + MH.esc(person.name || "") + '"></label>' +
          '<label class="field"><span>Mobile Number <b>*</b></span>' +
            '<input id="cust-phone" name="phone" type="tel" inputmode="numeric" pattern="[6-9][0-9]{9}" minlength="10" maxlength="10" autocomplete="tel-national" aria-describedby="phone-hint" required placeholder="10-digit mobile number" value="' + MH.esc(normalizeIndianMobile(person.phone)) + '">' +
            '<span class="field-hint phone-field-hint" id="phone-hint" role="status" aria-live="polite" aria-atomic="true">Enter your 10-digit Indian mobile number</span></label>' +
        '</div>' +
      '</section>' +
      '<section class="delivery-card location-options-card" aria-labelledby="delivery-location-title">' +
        '<div class="delivery-section-heading"><span class="delivery-section-icon">02</span><div><h3 id="delivery-location-title">Delivery Location</h3><p>Share a map pin or type your full delivery address.</p></div></div>' +
        '<div class="location-option recommended-option"><div class="location-option-heading"><span>OPTION 1 · RECOMMENDED</span><h4>🗺️ Share Live Location</h4></div>' +
          '<button type="button" class="btn map-share-btn location-share-btn" id="get-location-btn">📍 Share Current Location</button>' +
          '<div id="location-status" class="location-status" role="status" aria-live="polite"></div>' +
          '<input type="hidden" id="cust-map-link" name="mapLink" value="' + MH.esc(savedMapLink) + '">' +
          '<input type="hidden" id="cust-latitude" name="latitude" value="' + MH.esc(person.latitude || "") + '">' +
          '<input type="hidden" id="cust-longitude" name="longitude" value="' + MH.esc(person.longitude || "") + '">' +
        '</div>' +
        '<div class="delivery-or"><span>OR</span></div>' +
        '<div class="address-entry-panel">' +
          '<div class="address-entry-heading"><span aria-hidden="true">✦</span><div><strong>Enter Delivery Address</strong><small>Add clear directions so we can deliver with confidence.</small></div></div>' +
          '<div class="address-fields-grid">' +
            '<label class="field"><span>Area / Market</span><input id="cust-area" name="area" autocomplete="address-level3" placeholder="e.g. Kaliachak Main Market" value="' + MH.esc(addressFields.area) + '"></label>' +
            '<label class="field"><span>Landmark</span><input id="cust-landmark" name="landmark" autocomplete="off" placeholder="e.g. Near Bus Stand" value="' + MH.esc(addressFields.landmark) + '"></label>' +
            '<label class="field"><span>Town / City / Village</span><input id="cust-town" name="town" autocomplete="address-level2" placeholder="e.g. Malda" value="' + MH.esc(addressFields.town) + '"></label>' +
            '<label class="field"><span>PIN Code</span><input id="cust-pin" name="pin" inputmode="numeric" autocomplete="postal-code" maxlength="6" placeholder="e.g. 732201" value="' + MH.esc(addressFields.pin) + '"></label>' +
          '</div>' +
          '<p class="address-example">A nearby market and landmark help us find your shop quickly.</p>' +
        '</div>' +
      '</section>' +
      '<aside class="better-delivery-card"><strong>🚚 Better Delivery</strong><ul>' +
        '<li>Share a map location for faster delivery.</li><li>Address is optional when a location is shared.</li><li>Our delivery team will contact you before dispatch.</li>' +
      '</ul></aside>' +
      '<div class="order-trust-grid order-form-trust" aria-label="Shop assurances">' +
        '<span>📦 Bulk orders supported</span><span>⚡ Fast confirmation</span>' +
        '<span>🔒 Secure ordering</span><span>💬 WhatsApp updates</span>' +
      '</div></div></div>' +
      '<section class="order-review" id="order-review" aria-live="polite" hidden></section>' +
      '<div class="order-action-bar"><p class="form-error" id="order-error" role="alert"></p>' +
      '<p class="order-share-status" id="order-share-status" role="status" hidden></p>' +
      '<a class="btn secondary order-whatsapp-link" id="order-whatsapp-link" target="_blank" rel="noopener noreferrer" hidden>Open WhatsApp chat to send order</a>' +
      '<div class="order-nav-actions"><button type="button" class="checkout-back" id="back-to-cart" data-act="back-to-cart" hidden>← Back to Cart</button></div>' +
      '<div class="order-sticky-summary" id="order-sticky-summary" aria-live="polite"></div>' +
      '<button type="button" class="btn full checkout-next" id="continue-to-review" data-act="continue-to-review">Review Order</button>' +
      '<button type="button" class="btn full checkout-next" id="continue-to-delivery" data-act="continue-to-delivery" hidden>Continue to Delivery Details</button>' +
      '<button type="submit" class="btn full wa-btn btn-shimmer" id="send-order" hidden>' +
        '<svg class="wa-icon" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>' +
        '<span id="send-order-label">Continue to Checkout</span>' +
        '<span class="wa-pulse"></span>' +
      '</button></div>' +
      '</form></div>';

    document.body.classList.add("lock");
    renderSummary();
    setOrderStep("cart");
    renderLocationStatus(savedMapLink);

    var locBtn = document.getElementById("get-location-btn");
    if (locBtn) {
      locBtn.addEventListener("click", function() {
        if (!navigator.geolocation) {
          var status = document.getElementById("location-status");
          if (status) status.innerHTML = '<p class="location-error">Location sharing is not supported on this browser. You can enter an address instead.</p>';
          return;
        }
        locBtn.disabled = true;
        locBtn.textContent = "Getting your location...";
        navigator.geolocation.getCurrentPosition(function(pos) {
          var latitude = pos.coords.latitude.toFixed(6);
          var longitude = pos.coords.longitude.toFixed(6);
          var link = "https://maps.google.com/?q=" + latitude + "," + longitude;
          document.getElementById("cust-map-link").value = link;
          document.getElementById("cust-latitude").value = latitude;
          document.getElementById("cust-longitude").value = longitude;
          renderLocationStatus(link);
          locBtn.disabled = false;
          locBtn.textContent = "📍 Share Current Location";
          MH.saveCustomer(readCustomerFromForm());
        }, function() {
          var status = document.getElementById("location-status");
          if (status) status.innerHTML = '<p class="location-error">Location access was not granted. You can enter a delivery address instead.</p>';
          locBtn.disabled = false;
          locBtn.textContent = "📍 Share Current Location";
        }, { timeout: 10000, enableHighAccuracy: false, maximumAge: 60000 });
      });
    }

    var phoneInput = document.getElementById("cust-phone");
    if (phoneInput) {
      updatePhoneFeedback(phoneInput, false);
      phoneInput.addEventListener("input", function() {
        var digits = normalizeIndianMobile(this.value);
        this.value = digits;
        updatePhoneFeedback(this, true);
        MH.saveCustomer(readCustomerFromForm());
      });
      phoneInput.addEventListener("paste", function(event) {
        var clipboard = event.clipboardData || window.clipboardData;
        if (!clipboard) return;
        event.preventDefault();
        var start = this.selectionStart == null ? this.value.length : this.selectionStart;
        var end = this.selectionEnd == null ? start : this.selectionEnd;
        var pasted = normalizeIndianMobile(clipboard.getData("text"));
        this.value = normalizeIndianMobile(this.value.slice(0, start) + pasted + this.value.slice(end));
        var cursor = Math.min(start + pasted.length, this.value.length);
        this.setSelectionRange(cursor, cursor);
        updatePhoneFeedback(this, true);
        MH.saveCustomer(readCustomerFromForm());
      });
      phoneInput.addEventListener("blur", function() {
        updatePhoneFeedback(this, true);
      });
    }

    if (MH.hasPendingOrder()) {
      var sheet = root.querySelector(".sheet");
      if (sheet) sheet.scrollTop = 0;
    }
  }

  function closeOrder() {
    orderOpen = false;
    orderJustCompleted = false;
    orderReview = null;
    orderShared = false;
    var root = document.getElementById("modal-root");
    root.hidden = true;
    root.innerHTML = "";
    document.body.classList.remove("lock");
  }

  function setOrderStep(step) {
    orderStep = step;
    var cartStep = document.getElementById("order-cart-step");
    var itemReviewStep = document.getElementById("order-item-review-step");
    var deliveryStep = document.getElementById("order-delivery-step");
    var detailsStep = document.getElementById("order-details-step");
    var finalReviewStep = document.getElementById("order-review");
    var title = document.getElementById("checkout-step-title");
    var lead = document.getElementById("checkout-step-lead");
    var back = document.getElementById("back-to-cart");
    var reviewNext = document.getElementById("continue-to-review");
    var deliveryNext = document.getElementById("continue-to-delivery");
    var send = document.getElementById("send-order");
    var isCartStep = step === "cart";
    var isItemReviewStep = step === "review";
    var isDeliveryStep = step === "delivery";
    var isFinalCheckout = step === "checkout" || !!orderReview;
    var isNavCloseStep = isItemReviewStep || isDeliveryStep || isFinalCheckout;
    if (cartStep) cartStep.hidden = !isCartStep;
    if (itemReviewStep) itemReviewStep.hidden = !isItemReviewStep;
    if (deliveryStep) deliveryStep.hidden = !isDeliveryStep;
    if (detailsStep) detailsStep.hidden = isFinalCheckout;
    if (finalReviewStep) finalReviewStep.hidden = !isFinalCheckout;
    if (title) title.textContent = isCartStep
      ? "Your order"
      : (isItemReviewStep ? "Review order" : (isDeliveryStep ? "Delivery details" : "Final checkout"));
    if (lead) lead.textContent = isCartStep
      ? "Review your items before adding delivery details."
      : (isItemReviewStep
        ? "Check your selected products and quantities before entering delivery details."
        : "Tell us where to deliver your bulk order. Share a location or enter an address.");
    if (lead) lead.hidden = isFinalCheckout;
    if (back) back.hidden = isCartStep || isFinalCheckout;
    if (back) back.textContent = isItemReviewStep
      ? "← Back to Cart"
      : (isDeliveryStep ? "← Back to Review" : "← Back to Delivery Details");
    if (reviewNext) reviewNext.hidden = !isCartStep;
    if (deliveryNext) deliveryNext.hidden = !isItemReviewStep;
    if (send) send.hidden = !isDeliveryStep && !isFinalCheckout;
    var sendLabel = document.getElementById("send-order-label");
    if (sendLabel) sendLabel.textContent = isFinalCheckout ? "Confirm Bulk Order" : "Continue to Checkout";
    var stickyLabel = document.querySelector("#order-sticky-summary > div > span");
    if (stickyLabel) stickyLabel.textContent = isItemReviewStep || isFinalCheckout ? "Items" : "Total items";
    var sheet = document.querySelector("#order-modal .order-sheet");
    if (sheet) {
      sheet.classList.toggle("is-reviewing", isFinalCheckout);
      sheet.classList.toggle("is-item-review", isItemReviewStep);
      sheet.classList.toggle("is-delivery-step", isDeliveryStep);
      sheet.classList.toggle("has-nav-close", isNavCloseStep);
      var close = sheet.querySelector(".order-close");
      var navActions = sheet.querySelector(".order-nav-actions");
      if (close && navActions && isNavCloseStep) {
        navActions.appendChild(close);
      } else if (close) {
        var eyebrow = sheet.querySelector(".order-eyebrow");
        if (eyebrow) sheet.insertBefore(close, eyebrow);
      }
    }
    if (isItemReviewStep) renderOrderItemReview();
  }

  function pulse() {
    var button = document.getElementById("float-cart");
    button.classList.remove("pop");
    void button.offsetWidth;
    button.classList.add("pop");
  }

  function changeQty(act, id) {
    orderJustCompleted = false;
    MH.setPendingOrder(false);
    var before = MH.totals().qty;
    if (act === "add" || act === "inc") {
      var added = MH.add(id);
      if (added && MH.totals().qty > before) pulse();
    } else if (act === "dec") {
      MH.setQty(id, MH.qtyOf(id) - 1);
    } else if (act === "remove") {
      MH.remove(id);
    }
    renderChrome();
    renderGrid();
    updateQuickViewAvailability();
    if (orderOpen) renderSummary();
  }

  function normalizeIndianMobile(value) {
    return indianMobileDigits(value).slice(0, 10);
  }

  function indianMobileDigits(value) {
    var digits = String(value || "").replace(/[^0-9]/g, "");
    if (digits.length === 12 && digits.slice(0, 2) === "91") digits = digits.slice(2);
    return digits;
  }

  function validateIndianMobile(value) {
    var digits = indianMobileDigits(value);
    if (!digits) return { valid: false, message: "Please enter your mobile number" };
    if (digits.length !== 10) return { valid: false, message: "Mobile number must contain 10 digits" };
    if (!/^[6-9][0-9]{9}$/.test(digits)) return { valid: false, message: "Please enter a valid Indian mobile number" };
    return { valid: true, message: "✓ Mobile number looks good" };
  }

  function updatePhoneFeedback(input, showEmptyMessage) {
    if (!input) return validateIndianMobile("");
    var result = validateIndianMobile(input.value);
    var isEmpty = !normalizeIndianMobile(input.value);
    var showError = !result.valid && (!isEmpty || showEmptyMessage);
    var hint = document.getElementById("phone-hint");
    if (hint) {
      hint.textContent = isEmpty && !showEmptyMessage
        ? "Enter your 10-digit Indian mobile number"
        : result.message;
      hint.classList.toggle("is-valid", result.valid);
      hint.classList.toggle("is-invalid", showError);
    }
    input.classList.toggle("phone-valid", result.valid);
    input.classList.toggle("phone-invalid", showError);
    if (result.valid || showError) input.setAttribute("aria-invalid", result.valid ? "false" : "true");
    else input.removeAttribute("aria-invalid");
    return result;
  }

  function readCustomerFromForm() {
    var mapLink = (document.getElementById("cust-map-link") || {}).value || "";
    var addressFields = {
      area: (document.getElementById("cust-area") || {}).value || "",
      landmark: (document.getElementById("cust-landmark") || {}).value || "",
      town: (document.getElementById("cust-town") || {}).value || "",
      pin: (document.getElementById("cust-pin") || {}).value || ""
    };
    return {
      name: (document.getElementById("cust-name") || {}).value || "",
      phone: normalizeIndianMobile((document.getElementById("cust-phone") || {}).value),
      address: composeDeliveryAddress(addressFields),
      addressMode: mapLink ? "map" : "manual",
      mapLink: mapLink,
      shopName: (document.getElementById("cust-store-name") || {}).value || "",
      street: addressFields.area.trim(),
      landmark: addressFields.landmark.trim(),
      latitude: (document.getElementById("cust-latitude") || {}).value || "",
      longitude: (document.getElementById("cust-longitude") || {}).value || ""
    };
  }

  function syncPendingOrderPrompt() {
    if (!MH.hasPendingOrder()) return;
    if (MH.totals().qty <= 0) {
      MH.setPendingOrder(false);
      return;
    }
    if (!orderOpen) {
      openOrder();
    } else if (!document.querySelector("#order-summary .order-confirm")) {
      renderSummary();
      var sheet = document.querySelector("#order-modal .sheet");
      if (sheet) sheet.scrollTop = 0;
    }
  }

  function sendOrder(event) {
    event.preventDefault();
    var error = document.getElementById("order-error");
    var phoneInput = document.getElementById("cust-phone");
    var phoneValidation = updatePhoneFeedback(phoneInput, true);
    if (!phoneValidation.valid) {
      error.textContent = phoneValidation.message;
      if (phoneInput) {
        phoneInput.value = normalizeIndianMobile(phoneInput.value);
        phoneInput.focus();
        phoneInput.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }
    if (phoneInput) phoneInput.value = normalizeIndianMobile(phoneInput.value);
    var person = readCustomerFromForm();
    MH.saveCustomer(person);
    var addressOk = !!safeMapLink(person.mapLink) || !!person.address.trim();
    if (!person.shopName.trim()) {
      error.textContent = "Please enter your shop name.";
      return;
    }
    if (!person.name.trim()) {
      error.textContent = "Please enter the customer's name.";
      return;
    }
    if (!addressOk) {
      error.textContent = "Please share your location or enter a delivery address.";
      return;
    }
    if (!MH.totals().qty) {
      error.textContent = "Add at least one product before sending the order.";
      return;
    }
    if (!orderReview) {
      var now = new Date();
      var totals = MH.totals();
      var dateId = [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, "0"),
        String(now.getDate()).padStart(2, "0")
      ].join("");
      orderReview = {
        orderId: "MH-" + dateId + "-" + String(Math.floor(1000 + Math.random() * 9000)),
        date: new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(now),
        time: new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(now),
        customer: Object.assign({}, person),
        items: totals.items.map(function (item) {
          var product = MH.products().filter(function (candidate) { return candidate.id === item.id; })[0];
          return {
            id: item.id,
            name: item.name,
            price: item.price,
            qty: item.qty,
            image: item.image,
            variant: product ? (product.description || product.category) : ""
          };
        }),
        qty: totals.qty,
        amount: totals.amount
      };
      prepareOrderPdf(orderReview);
      setOrderStep("checkout");
      renderOrderReview(orderReview);
      document.querySelector("#order-modal .sheet").scrollTop = 0;
      error.textContent = "";
      return;
    }
    error.textContent = "";
    orderJustCompleted = false;
    sendOrderToWhatsApp(orderReview, error);
  }

  function onClick(event) {
    var quickClose = event.target.closest("[data-quick-close]");
    if (quickClose) { closeQuickView(); return; }
    if (event.target.id === "quick-view-modal") { closeQuickView(); return; }
    var quickImageButton = event.target.closest("#quick-view-zoom");
    if (quickImageButton) {
      if (quickImageSuppressClick) { quickImageSuppressClick = false; return; }
      setQuickImageZoom(quickImageZoom > 1 ? 1 : 2.4, 0, 0);
      return;
    }
    var quickThumbnail = event.target.closest("[data-quick-image]");
    if (quickThumbnail && quickViewOpen) {
      var index = Number(quickThumbnail.dataset.quickImage);
      var activeProduct = MH.products().filter(function (item) { return item.id === quickViewProductId; })[0];
      var sources = quickViewImages(activeProduct);
      if (isFinite(index) && sources[index]) {
        var image = document.getElementById("quick-view-image");
        var stage = document.getElementById("quick-view-image-stage");
        if (image && image.src !== new URL(sources[index], document.baseURI).href) {
          image.classList.remove("is-loaded");
          image.src = sources[index];
          if (stage) stage.classList.add("is-loading");
          image.addEventListener("load", function () {
            image.classList.add("is-loaded");
            if (stage) stage.classList.remove("is-loading");
          }, { once: true });
        }
        document.querySelectorAll(".quick-view-thumbnail").forEach(function (thumbnail) {
          var selected = Number(thumbnail.dataset.quickImage) === index;
          thumbnail.classList.toggle("is-active", selected);
          thumbnail.setAttribute("aria-pressed", selected ? "true" : "false");
        });
        setQuickImageZoom(1, 0, 0);
      }
      return;
    }
    var quickTrigger = event.target.closest("[data-quick-view]");
    if (quickTrigger) {
      renderQuickView(quickTrigger.dataset.quickView, quickTrigger);
      return;
    }
    var button = event.target.closest("[data-act], [data-cat]");
    if (!button) {
      if (event.target.id === "order-modal") closeOrder();
      return;
    }
    if (button.dataset.cat) {
      category = button.dataset.cat;
      renderGrid();
      document.getElementById("catalog").scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    var act = button.dataset.act;
    if (act === "close") closeOrder();
    else if (act === "continue-to-review") {
      if (MH.totals().qty) {
        setOrderStep("review");
        document.getElementById("order-error").textContent = "";
        document.querySelector("#order-modal .sheet").scrollTop = 0;
      }
    }
    else if (act === "continue-to-delivery") {
      if (MH.totals().qty) {
        setOrderStep("delivery");
        document.getElementById("order-error").textContent = "";
        document.querySelector("#order-modal .sheet").scrollTop = 0;
      }
    } else if (act === "back-to-review") {
      orderReview = null;
      orderShared = false;
      setShareStatus("", "");
      setOrderStep("review");
      renderSummary();
      document.getElementById("order-error").textContent = "";
      document.querySelector("#order-modal .sheet").scrollTop = 0;
    } else if (act === "back-to-cart") {
      if (orderReview) {
        orderReview = null;
        orderShared = false;
        setShareStatus("", "");
        setOrderStep("delivery");
      } else if (orderStep === "delivery") {
        setOrderStep("review");
      } else {
        setOrderStep("cart");
      }
      renderSummary();
      document.getElementById("order-error").textContent = "";
      document.querySelector("#order-modal .sheet").scrollTop = 0;
    }
    else if (act === "edit-order") {
      orderReview = null;
      setOrderStep("delivery");
      document.getElementById("order-error").textContent = "";
      setShareStatus("", "");
    }
    else if (act === "confirm-sent") {
      orderJustCompleted = true;
      orderShared = false;
      orderReview = null;
      MH.completeOrder();
      closeOrder();
      refreshAll();
    } else if (act === "keep-cart") {
      orderShared = false;
      MH.setPendingOrder(false);
      refreshAll();
      if (orderReview) renderOrderReview(orderReview);
      document.getElementById("send-order-label").textContent = "Confirm Bulk Order";
      setShareStatus("Your cart is unchanged. Send the order whenever you are ready.", "");
    } else if (button.dataset.id && act === "remove" && orderOpen) {
      var line = button.closest(".cart-line");
      if (line && !line.classList.contains("is-removing")) {
        line.classList.add("is-removing");
        line.querySelectorAll("button").forEach(function (control) { control.disabled = true; });
        window.setTimeout(function () {
          if (orderOpen && line.isConnected) changeQty(act, button.dataset.id);
        }, 180);
      }
    } else if (button.dataset.id) changeQty(act, button.dataset.id);
  }

  function refreshAll() {
    renderChrome();
    renderGrid();
    updateQuickViewAvailability();
    if (orderOpen) renderSummary();
  }

  document.addEventListener("DOMContentLoaded", function () {
    MH.ensure();
    MH.onChange(refreshAll);
    document.getElementById("year").textContent = String(new Date().getFullYear());
    document.getElementById("search-form").addEventListener("submit", function (event) { event.preventDefault(); });
    document.getElementById("search").addEventListener("input", function (event) {
      query = event.target.value;
      renderGrid();
    });
    document.getElementById("view-order").addEventListener("click", openOrder);
    document.getElementById("hero-order").addEventListener("click", openOrder);
    document.getElementById("bag-btn").addEventListener("click", openOrder);
    document.getElementById("float-cart").addEventListener("click", openOrder);
    document.body.addEventListener("click", onClick);
    document.getElementById("modal-root").addEventListener("submit", sendOrder);
    document.getElementById("modal-root").addEventListener("input", function (event) {
      if (!event.target.closest("#order-form")) return;
      MH.saveCustomer(readCustomerFromForm());
    });
    document.addEventListener("keydown", function (event) {
      if (quickViewOpen && event.key === "Escape") {
        closeQuickView();
        return;
      }
      if (quickViewOpen && event.key === "Tab") {
        var dialog = document.querySelector("#quick-view-modal .quick-view-dialog");
        var focusable = dialog ? Array.prototype.slice.call(dialog.querySelectorAll("button:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])")).filter(function (node) {
          return !node.hidden && node.getClientRects().length;
        }) : [];
        if (!focusable.length) {
          event.preventDefault();
          if (dialog) dialog.focus();
        } else if (!dialog.contains(document.activeElement)) {
          event.preventDefault();
          focusable[event.shiftKey ? focusable.length - 1 : 0].focus();
        } else if (event.shiftKey && document.activeElement === focusable[0]) {
          event.preventDefault();
          focusable[focusable.length - 1].focus();
        } else if (!event.shiftKey && document.activeElement === focusable[focusable.length - 1]) {
          event.preventDefault();
          focusable[0].focus();
        }
      }
      if (event.key === "Escape" && orderOpen) closeOrder();
    });
    document.addEventListener("error", function (event) {
      var image = event.target;
      if (!image || image.tagName !== "IMG") return;
      if (image.closest(".quick-view-image-stage")) {
        var stage = image.closest(".quick-view-image-stage");
        stage.classList.remove("is-loading");
        var zoomButton = document.getElementById("quick-view-zoom");
        if (zoomButton) zoomButton.disabled = true;
        var placeholder = document.createElement("span");
        placeholder.className = "quick-view-image-fallback";
        placeholder.textContent = "Product image unavailable";
        image.replaceWith(placeholder);
        return;
      }
      if (image.classList.contains("cart-thumb")) {
        var fallback = document.createElement("span");
        fallback.className = "cart-thumb cart-thumb-fallback";
        fallback.setAttribute("aria-hidden", "true");
        fallback.textContent = "🍫";
        image.replaceWith(fallback);
        return;
      }
      if (!image.closest(".card-media")) return;
      var fallback = document.createElement("div");
      fallback.className = "ph";
      fallback.textContent = image.dataset.fallback || "MH";
      image.replaceWith(fallback);
    }, true);
    refreshAll();
    MH.loadRemoteData(false);
    syncPendingOrderPrompt();
  });

  window.addEventListener("pageshow", syncPendingOrderPrompt);
  window.addEventListener("focus", syncPendingOrderPrompt);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") syncPendingOrderPrompt();
  });

  window.MHStorefront = {
    refresh: refreshAll,
    openOrder: openOrder
  };
})();
