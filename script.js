// Bezawada Ruchulu Originals (BRO) - Interactive Script

// Google Apps Script Web App Endpoint URL (handles both Newsletter and We-Care Feedback)
const GOOGLE_SHEET_URL = "https://script.google.com/macros/s/AKfycbxI89I_XiuxP3phOxyNixQdYPoayANaolh9mSO8KINPLLY13rGElC7ZQWDUZ-YATdx-4Q/exec";

// Shopping Cart State
let cart = [];

// Initialize Cart on Load
document.addEventListener("DOMContentLoaded", () => {
  // Load Cart from LocalStorage
  const savedCart = localStorage.getItem("bro-cart");
  if (savedCart) {
    try {
      cart = JSON.parse(savedCart);
    } catch (e) {
      cart = [];
    }
  }

  // Initial render of cart & badge count
  renderCart();
  setupEventListeners();
  initFeedbackPopup();
  initAuth();
});

// Setup Event Listeners
function setupEventListeners() {
  // Cart Drawer Toggle
  const cartToggleBtn = document.getElementById("cartToggleBtn");
  const closeCartBtn = document.getElementById("closeCartBtn");
  const cartDrawerOverlay = document.getElementById("cartDrawerOverlay");

  if (cartToggleBtn) cartToggleBtn.addEventListener("click", openCart);
  if (closeCartBtn) closeCartBtn.addEventListener("click", closeCart);
  if (cartDrawerOverlay) cartDrawerOverlay.addEventListener("click", closeCart);

  // Add to Cart Buttons (Main list buttons & Quick small links)
  document.body.addEventListener("click", (e) => {
    // Quick mini add link / button click
    if (e.target.classList.contains("add-to-cart-quick") || e.target.classList.contains("add-to-cart-btn") || e.target.closest(".add-to-cart-quick") || e.target.closest(".add-to-cart-btn")) {
      const btn = e.target.closest(".add-to-cart-quick") || e.target.closest(".add-to-cart-btn");
      if (btn) {
        const id = btn.getAttribute("data-id");
        const name = btn.getAttribute("data-name");
        const price = parseFloat(btn.getAttribute("data-price"));
        const img = btn.getAttribute("data-img");
        const weight = btn.getAttribute("data-weight") || "";

        addToCart({ id, name, price, img, weight });
        openCart(); // Show cart after adding
      }
    }
  });

  // Cart Qty Adjustments and Delete
  const cartItemsContainer = document.getElementById("cartItemsContainer");
  if (cartItemsContainer) {
    cartItemsContainer.addEventListener("click", (e) => {
      const btn = e.target.closest(".qty-btn") || e.target.closest(".delete-item-btn");
      if (!btn) return;

      const itemId = btn.getAttribute("data-id");

      if (btn.classList.contains("qty-minus")) {
        updateQty(itemId, -1);
      } else if (btn.classList.contains("qty-plus")) {
        updateQty(itemId, 1);
      } else if (btn.classList.contains("delete-item-btn") || btn.closest(".delete-item-btn")) {
        removeFromCart(itemId);
      }
    });
  }

  // Checkout Button
  const checkoutBtn = document.getElementById("checkoutBtn");
  if (checkoutBtn) {
    checkoutBtn.addEventListener("click", checkoutWhatsApp);
  }



  // Live Search Filtering
  const searchInput = document.getElementById("searchInput");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      const term = e.target.value.toLowerCase().trim();
      filterProducts(term);
    });
  }

  // Mobile Nav Drawer Toggle
  const mobileNavToggle = document.getElementById("mobileNavToggle");
  const navMenu = document.getElementById("navMenu");
  if (mobileNavToggle && navMenu) {
    mobileNavToggle.addEventListener("click", () => {
      navMenu.classList.toggle("mobile-open");
      const isMobileOpen = navMenu.classList.contains("mobile-open");
      mobileNavToggle.innerHTML = isMobileOpen 
        ? '<span class="material-symbols-outlined">close</span>' 
        : '<span class="material-symbols-outlined">menu</span>';
    });

    // Close mobile nav when clicking on navigation links
    navMenu.addEventListener("click", (e) => {
      if (e.target.classList.contains("nav-link")) {
        navMenu.classList.remove("mobile-open");
        mobileNavToggle.innerHTML = '<span class="material-symbols-outlined">menu</span>';
        
        // Mark link as active
        document.querySelectorAll(".nav-link").forEach(link => link.classList.remove("active"));
        e.target.classList.add("active");
      }
    });
  }

  // Newsletter Form Google Sheet integration
  const newsletterForm = document.getElementById("newsletterForm");
  if (newsletterForm) {
    newsletterForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const emailInput = newsletterForm.querySelector(".newsletter-input");
      const consentCheckbox = document.getElementById("newsletterConsent");
      const submitBtn = newsletterForm.querySelector(".newsletter-btn");
      const email = emailInput.value.trim();
      
      if (!email) return;
      if (consentCheckbox && !consentCheckbox.checked) {
        alert("Please confirm consent to our Privacy & DPDP Policy to subscribe.");
        return;
      }

      submitBtn.disabled = true;
      emailInput.disabled = true;

      const scriptURL = GOOGLE_SHEET_URL;

      fetch(scriptURL, {
        method: "POST",
        mode: "no-cors",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email: email,
          consent_dpdp: true,
          consent_at: new Date().toISOString()
        })
      })
      .then(() => {
        alert("Thank you for subscribing to our newsletter!");
        newsletterForm.reset();
        
        // Trigger We-Care feedback popup after subscription
        setTimeout(() => {
          if (typeof window.showFeedbackPopup === "function") {
            sessionStorage.removeItem("bro-feedback-shown");
            window.showFeedbackPopup();
          }
        }, 800);
      })
      .catch((error) => {
        console.error("Error subscribing:", error);
        alert("Oops! Something went wrong. Please try again later.");
      })
      .finally(() => {
        submitBtn.disabled = false;
        emailInput.disabled = false;
      });
    });
  }

  // Sweets & Delicacies Carousel Controller (Option A: Tabs + Swiping)
  const carouselTrack = document.getElementById("sweetsCarouselTrack");
  const tabBtns = document.querySelectorAll(".carousel-tab-btn");
  
  if (carouselTrack && tabBtns.length > 0) {
    let currentSlide = 0;

    // Switch slide function
    const goToSlide = (slideIndex) => {
      currentSlide = slideIndex;
      carouselTrack.style.transform = `translateX(-${slideIndex * 100}%)`;
      
      // Update active tab styles
      tabBtns.forEach((btn, idx) => {
        if (idx === slideIndex) {
          btn.classList.add("active");
        } else {
          btn.classList.remove("active");
        }
      });
    };

    // Attach click listeners to tabs
    tabBtns.forEach(btn => {
      btn.addEventListener("click", () => {
        const slideIndex = parseInt(btn.getAttribute("data-slide"), 10);
        goToSlide(slideIndex);
      });
    });

    // Touch Swiping Logic
    let startX = 0;
    let endX = 0;
    const minSwipeDistance = 50; // pixels

    carouselTrack.addEventListener("touchstart", (e) => {
      startX = e.touches[0].clientX;
    }, { passive: true });

    carouselTrack.addEventListener("touchmove", (e) => {
      endX = e.touches[0].clientX;
    }, { passive: true });

    carouselTrack.addEventListener("touchend", () => {
      const swipeDistance = endX - startX;
      if (Math.abs(swipeDistance) > minSwipeDistance) {
        if (swipeDistance < 0 && currentSlide < 1) {
          // Swiped left -> next slide
          goToSlide(1);
        } else if (swipeDistance > 0 && currentSlide > 0) {
          // Swiped right -> prev slide
          goToSlide(0);
        }
      }
      // Reset coordinates
      startX = 0;
      endX = 0;
    });
  }
}

// Open / Close Cart Drawer
function openCart() {
  const cartDrawer = document.getElementById("cartDrawer");
  const overlay = document.getElementById("cartDrawerOverlay");
  if (cartDrawer && overlay) {
    cartDrawer.classList.add("open");
    overlay.style.display = "block";
  }
}

function closeCart() {
  const cartDrawer = document.getElementById("cartDrawer");
  const overlay = document.getElementById("cartDrawerOverlay");
  if (cartDrawer && overlay) {
    cartDrawer.classList.remove("open");
    overlay.style.display = "none";
  }
}

// Add Item to Cart State
function addToCart(newItem) {
  const existingItemIndex = cart.findIndex(item => item.id === newItem.id);

  if (existingItemIndex > -1) {
    cart[existingItemIndex].quantity += 1;
  } else {
    cart.push({
      id: newItem.id,
      name: newItem.name,
      price: newItem.price,
      img: newItem.img,
      weight: newItem.weight,
      quantity: 1
    });
  }

  saveCart();
  renderCart();
  animateCartIcon();
}

// Remove Item
function removeFromCart(itemId) {
  cart = cart.filter(item => item.id !== itemId);
  saveCart();
  renderCart();
}

// Update Quantity
function updateQty(itemId, delta) {
  const itemIndex = cart.findIndex(item => item.id === itemId);
  if (itemIndex > -1) {
    cart[itemIndex].quantity += delta;
    if (cart[itemIndex].quantity <= 0) {
      cart.splice(itemIndex, 1);
    }
    saveCart();
    renderCart();
  }
}

// Save to LocalStorage
function saveCart() {
  localStorage.setItem("bro-cart", JSON.stringify(cart));
}

// Render Shopping Cart Items & Summary
function renderCart() {
  const container = document.getElementById("cartItemsContainer");
  const cartCountBadge = document.getElementById("cartCountBadge");
  const cartSubtotal = document.getElementById("cartSubtotal");
  const freeDeliveryNotice = document.getElementById("freeDeliveryNotice");

  if (!container) return;

  // Clear previous items
  container.innerHTML = "";

  let totalCount = 0;
  let subtotal = 0;

  if (cart.length === 0) {
    container.innerHTML = '<p class="empty-cart-msg">Your bag is currently empty.</p>';
  } else {
    cart.forEach(item => {
      totalCount += item.quantity;
      subtotal += item.price * item.quantity;

      const itemEl = document.createElement("div");
      itemEl.classList.add("cart-item");
      itemEl.innerHTML = `
        <div class="cart-item-img-wrapper">
          <img class="cart-item-img" src="${item.img}" alt="${item.name}">
        </div>
        <div class="cart-item-info">
          <h4 class="cart-item-name">${item.name}</h4>
          ${item.weight ? `<p class="font-label-sm cart-item-weight">${item.weight}</p>` : ''}
          <p class="cart-item-price">₹${item.price}</p>
        </div>
        <div class="cart-item-controls">
          <button class="delete-item-btn" data-id="${item.id}" aria-label="Remove item">
            <span class="material-symbols-outlined">delete</span>
          </button>
          <div class="qty-control">
            <button class="qty-btn qty-minus" data-id="${item.id}">-</button>
            <span class="qty-val">${item.quantity}</span>
            <button class="qty-btn qty-plus" data-id="${item.id}">+</button>
          </div>
        </div>
      `;
      container.appendChild(itemEl);
    });
  }

  // Update Badge Count
  if (cartCountBadge) {
    cartCountBadge.textContent = totalCount;
  }

  // Update Subtotal
  if (cartSubtotal) {
    cartSubtotal.textContent = `₹${subtotal}`;
  }

  // Update Free Delivery Message
  if (freeDeliveryNotice) {
    if (subtotal === 0) {
      freeDeliveryNotice.textContent = "Add ₹1000 for Free Delivery";
    } else if (subtotal >= 1000) {
      freeDeliveryNotice.textContent = "🎉 You've unlocked Free Delivery!";
      freeDeliveryNotice.style.color = "var(--color-primary)";
    } else {
      const remaining = 1000 - subtotal;
      freeDeliveryNotice.textContent = `Add ₹${remaining} more for Free Delivery`;
      freeDeliveryNotice.style.color = "var(--color-secondary)";
    }
  }
}

// Cart Icon Micro-animation
function animateCartIcon() {
  const badge = document.getElementById("cartCountBadge");
  if (badge) {
    badge.style.transform = "scale(1.4)";
    setTimeout(() => {
      badge.style.transform = "scale(1)";
    }, 200);
  }
}

// Live Search Box Filtering Logic
function filterProducts(term) {
  // 1. Filter Podi (Spice Powders)
  const productCards = document.querySelectorAll(".product-card");
  productCards.forEach(card => {
    const searchTags = card.getAttribute("data-name") || "";
    if (searchTags.includes(term)) {
      card.style.display = card.classList.contains("catalog-row-item") ? "grid" : "flex";
    } else {
      card.style.display = "none";
    }
  });

  // 2. Filter Sweets
  const sweetCards = document.querySelectorAll(".sweet-card");
  sweetCards.forEach(card => {
    const searchTags = card.getAttribute("data-name") || "";
    if (searchTags.includes(term)) {
      card.style.display = card.classList.contains("catalog-row-item") ? "grid" : "flex";
    } else {
      card.style.display = "none";
    }
  });

  // 3. Filter Delicacy items
  const delicacyItems = document.querySelectorAll(".delicacy-item");
  delicacyItems.forEach(item => {
    const searchTags = item.getAttribute("data-name") || "";
    if (searchTags.includes(term)) {
      item.style.display = item.classList.contains("catalog-row-item") ? "grid" : "flex";
    } else {
      item.style.display = "none";
    }
  });
}

// Checkout Formulator (WhatsApp)
function checkoutWhatsApp() {
  if (cart.length === 0) {
    alert("Your cart is empty. Please add some products before checking out!");
    return;
  }

  let message = "Hello Bezawada Ruchulu Originals! I would like to place an order for the following items:\n\n";
  let total = 0;

  cart.forEach((item, index) => {
    const itemCost = item.price * item.quantity;
    total += itemCost;
    message += `${index + 1}. ${item.name} (${item.weight}) x ${item.quantity} - ₹${itemCost}\n`;
  });

  const deliveryCharge = total >= 1000 ? 0 : 200;
  message += `\nSubtotal: ₹${total}`;
  message += `\nDelivery Charge: ${deliveryCharge === 0 ? 'FREE' : `₹${deliveryCharge}`}`;
  message += `\nTotal Amount: ₹${total + deliveryCharge}`;
  message += "\n\n-------------------------\n";
  message += "Please deliver to the following details:\n";
  message += "Name:\n";
  message += "Address:\n";
  message += "Phone Number:\n";
  message += "Alternate Contact (Optional):";

  // URL Encode
  const encodedText = encodeURIComponent(message);
  const waURL = `https://wa.me/919061839999?text=${encodedText}`;

  // Open WhatsApp in new tab
  window.open(waURL, "_blank");
}

// Exit Intent & Mobile Inactivity Feedback Popup ("We-Care")
function initFeedbackPopup() {
  const overlay = document.getElementById("feedbackOverlay");
  const modal = document.getElementById("feedbackModal");
  const closeBtn = document.getElementById("feedbackCloseBtn");
  const form = document.getElementById("feedbackForm");
  const progressBar = document.getElementById("feedbackProgressBar");
  const timerLabel = document.getElementById("feedbackTimerLabel");
  
  // Navigation slides
  const slide1 = document.getElementById("feedbackSlide1");
  const slide2 = document.getElementById("feedbackSlide2");
  const nextBtn = document.getElementById("feedbackNextBtn");
  const backBtn = document.getElementById("feedbackBackBtn");
  
  // Anonymous warning dialog
  const anonOverlay = document.getElementById("anonDialogOverlay");
  const anonFillBtn = document.getElementById("anonDialogFillBtn");
  const anonSubmitBtn = document.getElementById("anonDialogSubmitBtn");

  if (!overlay || !modal || !form) return;

  let autoCloseInterval = null;
  let countdownRemaining = 5.0;
  let timerPaused = false;
  let anonDialogPrompted = false;

  // Expose function globally to invoke after newsletter subscription
  window.showFeedbackPopup = showFeedback;

  // Open the modal
  function showFeedback(force = false) {
    if (!force && sessionStorage.getItem("bro-feedback-shown")) return;
    sessionStorage.setItem("bro-feedback-shown", "true");
    
    form.reset();
    slide1.style.display = "block";
    slide2.style.display = "none";
    anonOverlay.style.display = "none";
    anonDialogPrompted = false;

    // Show popup
    overlay.classList.add("active");
    startAutoCloseTimer();
  }

  // Start 5s auto-close progress bar countdown
  function startAutoCloseTimer() {
    countdownRemaining = 5.0;
    progressBar.style.transform = "scaleX(1)";
    progressBar.style.display = "block";
    timerLabel.textContent = "Auto-closing in 5.0s...";
    timerPaused = false;
    
    const intervalMs = 100;
    autoCloseInterval = setInterval(() => {
      if (timerPaused) return;
      
      countdownRemaining -= (intervalMs / 1000);
      if (countdownRemaining <= 0) {
        countdownRemaining = 0;
        clearInterval(autoCloseInterval);
        closeFeedback();
      } else {
        progressBar.style.transform = `scaleX(${countdownRemaining / 5.0})`;
        timerLabel.textContent = `Auto-closing in ${countdownRemaining.toFixed(1)}s...`;
      }
    }, intervalMs);
  }

  // Pause the timer on interaction
  function pauseTimer() {
    if (timerPaused) return;
    timerPaused = true;
    clearInterval(autoCloseInterval);
    progressBar.style.display = "none";
    timerLabel.textContent = "Auto-close paused.";
  }

  // Close the popup
  function closeFeedback() {
    overlay.classList.remove("active");
    clearInterval(autoCloseInterval);
    timerPaused = true;
  }

  // Event listener: Mouse Exit Intent (desktop version, triggers when mouse leaves document towards window bounds)
  document.addEventListener("mouseleave", (e) => {
    if (window.innerWidth > 768) {
      if (e.clientY < 50 || e.clientY <= 0 || e.clientX <= 0 || e.clientX >= window.innerWidth) {
        showFeedback();
      }
    }
  });

  // Event listener: Mobile Inactivity Fallback (mobile version)
  // Auto triggers after 25s of session time on mobile screen sizes
  setTimeout(() => {
    if (window.innerWidth <= 768) {
      showFeedback();
    }
  }, 25000);

  // Click & hover events to close or pause timer
  closeBtn.addEventListener("click", closeFeedback);
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) {
      closeFeedback();
    }
  });

  // Touch and hover pauses countdown
  modal.addEventListener("mouseenter", pauseTimer);
  modal.addEventListener("touchstart", pauseTimer, { passive: true });
  modal.addEventListener("click", pauseTimer);
  form.addEventListener("focusin", pauseTimer);

  // Multi-step form navigation
  nextBtn.addEventListener("click", () => {
    // Validate Step 1 selection requirements
    const requiredInputs = slide1.querySelectorAll("[required]");
    let allValid = true;
    
    // Group required fields by name
    const radioNames = new Set();
    requiredInputs.forEach(input => {
      if (input.type === "radio") radioNames.add(input.name);
    });

    radioNames.forEach(name => {
      const selected = slide1.querySelector(`input[name="${name}"]:checked`);
      if (!selected) {
        allValid = false;
        // Visual indicator on unanswered row
        const radio = slide1.querySelector(`input[name="${name}"]`);
        if (radio) {
          const row = radio.closest(".question-row");
          if (row) {
            row.style.borderColor = "var(--color-error)";
            setTimeout(() => {
              row.style.borderColor = "rgba(114, 121, 113, 0.1)";
            }, 2000);
          }
        }
      }
    });

    if (!allValid) {
      alert("Please answer all multiple-choice questions before continuing!");
      return;
    }

    slide1.style.display = "none";
    slide2.style.display = "block";
  });

  backBtn.addEventListener("click", () => {
    slide2.style.display = "none";
    slide1.style.display = "block";
  });

  // Form Submission
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    pauseTimer();

    const name = document.getElementById("feedbackName").value.trim();
    const email = document.getElementById("feedbackEmail").value.trim();

    // Ask once if Name & Email are empty
    if (!name && !email && !anonDialogPrompted) {
      anonDialogPrompted = true;
      anonOverlay.style.display = "flex";
      return;
    }

    submitFormPayload();
  });

  // Prompt action handles
  anonFillBtn.addEventListener("click", () => {
    anonOverlay.style.display = "none";
    document.getElementById("feedbackName").focus();
  });

  anonSubmitBtn.addEventListener("click", () => {
    anonOverlay.style.display = "none";
    submitFormPayload();
  });

  // Post JSON details to Google Sheet App Webhook
  function submitFormPayload() {
    const sBtn = document.getElementById("feedbackSubmitBtn");
    sBtn.disabled = true;
    sBtn.textContent = "Saving...";

    const designEl = form.querySelector('input[name="web_design"]:checked');
    const searchEl = form.querySelector('input[name="web_search"]:checked');
    const speedEl = form.querySelector('input[name="web_speed"]:checked');
    const priceEl = form.querySelector('input[name="prod_pricing"]:checked');
    const varietyEl = form.querySelector('input[name="prod_variety"]:checked');
    const intentEl = form.querySelector('input[name="order_intent"]:checked');

    const payload = {
      type: "feedback",
      web_design: designEl ? designEl.value : "N/A",
      web_search: searchEl ? searchEl.value : "N/A",
      web_speed: speedEl ? speedEl.value : "N/A",
      prod_pricing: priceEl ? priceEl.value : "N/A",
      prod_variety: varietyEl ? varietyEl.value : "N/A",
      order_intent: intentEl ? intentEl.value : "N/A",
      comments: document.getElementById("feedbackComments").value.trim(),
      name: document.getElementById("feedbackName").value.trim() || "Anonymous",
      email: document.getElementById("feedbackEmail").value.trim() || "Anonymous"
    };

    fetch(GOOGLE_SHEET_URL, {
      method: "POST",
      mode: "no-cors",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    })
    .then(() => {
      alert("Thank you for your valuable feedback! We Care about your experience.");
      closeFeedback();
    })
    .catch((error) => {
      console.error("Error submitting feedback:", error);
      alert("Thank you for your feedback!");
      closeFeedback();
    });
  }
}

// ========================================================
// Multi-Tenant Authentication & Customer Account Manager
// ========================================================
function initAuth() {
  const authToggleBtn = document.getElementById("authToggleBtn");
  const authOverlay = document.getElementById("authModalOverlay");
  const authModal = document.getElementById("authModal");
  const authCloseBtn = document.getElementById("authCloseBtn");
  const authAlert = document.getElementById("authAlert");
  const authActiveDot = document.getElementById("authActiveDot");

  const tabSignInBtn = document.getElementById("tabSignInBtn");
  const tabRegisterBtn = document.getElementById("tabRegisterBtn");
  const authTabs = document.getElementById("authTabs");

  const signInView = document.getElementById("signInView");
  const registerView = document.getElementById("registerView");
  const accountView = document.getElementById("accountView");

  const signInForm = document.getElementById("signInForm");
  const registerForm = document.getElementById("registerForm");
  const signOutBtn = document.getElementById("signOutBtn");
  const syncOrdersBtn = document.getElementById("syncOrdersBtn");

  const switchToRegisterLink = document.getElementById("switchToRegisterLink");
  const switchToSignInLink = document.getElementById("switchToSignInLink");

  const toggleSignInPwd = document.getElementById("toggleSignInPwd");
  const toggleRegPwd = document.getElementById("toggleRegPwd");

  if (!authOverlay) return;

  let currentUser = null;

  // Check existing session
  checkSession();

  // Open / Close Modal
  if (authToggleBtn) {
    authToggleBtn.addEventListener("click", () => {
      openAuthModal();
    });
  }

  if (authCloseBtn) {
    authCloseBtn.addEventListener("click", closeAuthModal);
  }

  authOverlay.addEventListener("click", (e) => {
    if (e.target === authOverlay) {
      closeAuthModal();
    }
  });

  // Password Visibility Toggles
  if (toggleSignInPwd) {
    toggleSignInPwd.addEventListener("click", () => {
      const input = document.getElementById("signInPassword");
      const icon = toggleSignInPwd.querySelector("span");
      if (input.type === "password") {
        input.type = "text";
        icon.textContent = "visibility_off";
      } else {
        input.type = "password";
        icon.textContent = "visibility";
      }
    });
  }

  if (toggleRegPwd) {
    toggleRegPwd.addEventListener("click", () => {
      const input = document.getElementById("registerPassword");
      const icon = toggleRegPwd.querySelector("span");
      if (input.type === "password") {
        input.type = "text";
        icon.textContent = "visibility_off";
      } else {
        input.type = "password";
        icon.textContent = "visibility";
      }
    });
  }

  // Tab Switchers
  if (tabSignInBtn) {
    tabSignInBtn.addEventListener("click", () => switchTab("signInView"));
  }
  if (tabRegisterBtn) {
    tabRegisterBtn.addEventListener("click", () => switchTab("registerView"));
  }
  if (switchToRegisterLink) {
    switchToRegisterLink.addEventListener("click", () => switchTab("registerView"));
  }
  if (switchToSignInLink) {
    switchToSignInLink.addEventListener("click", () => switchTab("signInView"));
  }

  function openAuthModal() {
    clearAlert();
    authOverlay.classList.add("active");
    if (currentUser) {
      renderAccountView(currentUser);
    } else {
      switchTab("signInView");
    }
  }

  // Expose globally for centralized navigation menu
  window.openAuthModal = openAuthModal;
  window.closeAuthModal = closeAuthModal;

  function closeAuthModal() {
    authOverlay.classList.remove("active");
    clearAlert();
  }

  function switchTab(viewId) {
    clearAlert();
    if (viewId === "signInView") {
      tabSignInBtn.classList.add("active");
      tabRegisterBtn.classList.remove("active");
      signInView.style.display = "block";
      registerView.style.display = "none";
      accountView.style.display = "none";
      authTabs.style.display = "flex";
      document.getElementById("authTitle").textContent = "Welcome to BRO";
      document.getElementById("authSubtitle").textContent = "Sign in to access your authentic cart & orders";
    } else if (viewId === "registerView") {
      tabRegisterBtn.classList.add("active");
      tabSignInBtn.classList.remove("active");
      signInView.style.display = "none";
      registerView.style.display = "block";
      accountView.style.display = "none";
      authTabs.style.display = "flex";
      document.getElementById("authTitle").textContent = "Create an Account";
      document.getElementById("authSubtitle").textContent = "Register with Bezawada Ruchulu Originals";
    }
  }

  function showAlert(msg, type = "error") {
    authAlert.textContent = msg;
    authAlert.className = `auth-alert ${type}`;
    authAlert.style.display = "block";
  }

  function clearAlert() {
    authAlert.style.display = "none";
    authAlert.textContent = "";
  }

  // Check Token Session
  async function checkSession() {
    const token = localStorage.getItem("bro-auth-token");
    if (!token) {
      updateNavAuthState(false);
      return;
    }

    try {
      const res = await fetch("/api/auth/me", {
        headers: {
          "Authorization": `Bearer ${token}`,
          "x-tenant-id": "tenant_bro"
        }
      });

      if (res.ok) {
        const data = await res.json();
        if (data.success && data.user) {
          currentUser = data.user;
          updateNavAuthState(true, currentUser);
          return;
        }
      }
    } catch (e) {
      console.warn("Session verification error:", e);
    }

    // Invalid or expired token
    localStorage.removeItem("bro-auth-token");
    currentUser = null;
    updateNavAuthState(false);
  }

  function updateNavAuthState(isLoggedIn, user = null) {
    if (!authToggleBtn) return;
    const authIcon = document.getElementById("authIcon");
    let avatarBadge = document.getElementById("navAvatarBadge");

    if (isLoggedIn && user) {
      if (authActiveDot) authActiveDot.classList.add("active");
      const firstName = (user.name || "User").split(" ")[0];
      const initial = (user.name || "U").charAt(0).toUpperCase();

      if (authIcon) authIcon.style.display = "none";
      if (!avatarBadge) {
        avatarBadge = document.createElement("span");
        avatarBadge.id = "navAvatarBadge";
        avatarBadge.className = "nav-avatar-badge";
        authToggleBtn.insertBefore(avatarBadge, authActiveDot || null);
      }
      avatarBadge.innerHTML = `<span class="nav-avatar-circle">${initial}</span><span>${firstName}</span>`;
      avatarBadge.style.display = "inline-flex";
      authToggleBtn.setAttribute("title", `Signed in as ${user.name} (${user.role || "customer"})`);
    } else {
      if (authActiveDot) authActiveDot.classList.remove("active");
      if (authIcon) authIcon.style.display = "";
      if (avatarBadge) avatarBadge.style.display = "none";
      authToggleBtn.setAttribute("title", "Sign In / My Account");
    }
  }

  function renderAccountView(user) {
    authTabs.style.display = "none";
    signInView.style.display = "none";
    registerView.style.display = "none";
    accountView.style.display = "block";

    const isAdmin = user.role === "tenant_admin" || user.role === "admin";
    document.getElementById("authTitle").textContent = "My Account";
    document.getElementById("authSubtitle").textContent = isAdmin ? "Tenant Admin Portal" : "Customer Portal";

    document.getElementById("profileName").textContent = user.name || "Customer";
    document.getElementById("profileEmail").textContent = user.email || "";
    document.getElementById("profileRole").textContent = user.role || "customer";
    const profileTenant = document.getElementById("profileTenant");
    if (profileTenant) {
      profileTenant.textContent = user.tenant_id || "tenant_bro";
    }

    const initial = (user.name || "U").charAt(0).toUpperCase();
    document.getElementById("profileInitial").textContent = initial;

    // Populate Role-Based Menu
    const roleMenu = document.getElementById("roleBasedMenu");
    const activityPanel = document.getElementById("userActivityPanel");
    if (activityPanel) activityPanel.style.display = "none";

    if (roleMenu) {
      let menuHtml = "";
      if (isAdmin) {
        menuHtml += `
          <a href="admin-catalog.html" class="btn btn-primary" style="width:100%; text-align:center; display:flex; align-items:center; justify-content:center; gap:6px; text-decoration:none;">
            <span class="material-symbols-outlined" style="font-size:18px;">inventory_2</span>
            Catalog Management Studio
          </a>
        `;
      }
      menuHtml += `
        <button type="button" class="btn btn-secondary" id="viewActivityBtn" style="width:100%; display:flex; align-items:center; justify-content:center; gap:6px;">
          <span class="material-symbols-outlined" style="font-size:18px;">history</span>
          Track My Activity &amp; Saved Carts
        </button>
      `;
      roleMenu.innerHTML = menuHtml;

      const viewActivityBtn = document.getElementById("viewActivityBtn");
      if (viewActivityBtn) {
        viewActivityBtn.addEventListener("click", toggleUserActivity);
      }
    }
  }

  async function toggleUserActivity() {
    const panel = document.getElementById("userActivityPanel");
    const listEl = document.getElementById("userActivityList");
    if (!panel || !listEl) return;

    if (panel.style.display === "block") {
      panel.style.display = "none";
      return;
    }

    panel.style.display = "block";
    listEl.textContent = "Loading your encrypted activity...";

    const token = localStorage.getItem("bro-auth-token");
    if (!token) return;

    try {
      const res = await fetch("/api/data?limit=10", {
        headers: {
          "Authorization": `Bearer ${token}`,
          "x-tenant-id": "tenant_bro"
        }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        listEl.textContent = data.error || "Could not load activity.";
        return;
      }

      if (!data.records || data.records.length === 0) {
        listEl.innerHTML = '<div style="color:#5e6b61;">No saved activity yet. Click "Sync Cart &amp; Saved Items" to save your current cart.</div>';
        return;
      }

      listEl.innerHTML = data.records
        .slice()
        .reverse()
        .map(rec => {
          const when = rec.created_at ? new Date(rec.created_at).toLocaleString() : "";
          const items = rec.payload && Array.isArray(rec.payload.cart) ? rec.payload.cart : [];
          const summary = items.length > 0
            ? items.map(i => `${i.name} × ${i.qty}`).join(", ")
            : (rec.data_type || "Activity");
          return `
            <div style="padding:6px 0; border-bottom:1px solid #e2ece4;">
              <div style="font-weight:600; color:#0b2e17;">${rec.data_type || "record"} • ${when}</div>
              <div style="color:#4b554e;">${summary}</div>
            </div>
          `;
        })
        .join("");
    } catch (err) {
      listEl.textContent = "Unable to load activity right now.";
    }
  }

  // Handle Sign In Submit
  if (signInForm) {
    signInForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearAlert();

      const email = document.getElementById("signInEmail").value.trim();
      const password = document.getElementById("signInPassword").value;
      const submitBtn = document.getElementById("signInSubmitBtn");
      const btnText = submitBtn.querySelector(".btn-text");

      submitBtn.disabled = true;
      btnText.textContent = "Verifying...";

      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-tenant-id": "tenant_bro"
          },
          body: JSON.stringify({ email, password })
        });

        const data = await res.json();

        if (res.ok && data.success && data.token) {
          localStorage.setItem("bro-auth-token", data.token);
          if (data.user) {
            localStorage.setItem("bro-user-profile", JSON.stringify(data.user));
          }
          currentUser = data.user;
          updateNavAuthState(true, currentUser);
          if (typeof window.reloadAppNavMenu === "function") window.reloadAppNavMenu();
          showAlert("Sign in successful!", "success");
          setTimeout(() => {
            clearAlert();
            renderAccountView(currentUser);
          }, 800);
        } else {
          showAlert(data.error || "Invalid credentials. Please try again.");
        }
      } catch (err) {
        console.error("Login error:", err);
        showAlert("Unable to connect to the service. Please try again later.");
      } finally {
        submitBtn.disabled = false;
        btnText.textContent = "Sign In";
      }
    });
  }

  // Handle Register Submit
  if (registerForm) {
    registerForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearAlert();

      const name = document.getElementById("registerName").value.trim();
      const email = document.getElementById("registerEmail").value.trim();
      const phoneEl = document.getElementById("registerPhone");
      const phone = phoneEl ? phoneEl.value.trim() : "";
      const password = document.getElementById("registerPassword").value;
      const consentCheckbox = document.getElementById("registerConsent");
      const marketingCheckbox = document.getElementById("registerMarketingOptIn");
      const submitBtn = document.getElementById("registerSubmitBtn");
      const btnText = submitBtn.querySelector(".btn-text");

      if (consentCheckbox && !consentCheckbox.checked) {
        showAlert("Please accept the Privacy & DPDP Act Notice to create an account.");
        return;
      }

      if (password.length < 6) {
        showAlert("Password must be at least 6 characters.");
        return;
      }

      submitBtn.disabled = true;
      btnText.textContent = "Creating Account...";

      try {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-tenant-id": "tenant_bro"
          },
          body: JSON.stringify({
            name,
            email,
            phone,
            password,
            marketingOptIn: marketingCheckbox ? marketingCheckbox.checked : false,
            consentAccepted: consentCheckbox ? consentCheckbox.checked : true,
            source: "storefront"
          })
        });

        const data = await res.json();

        if (res.ok && data.success && data.token) {
          localStorage.setItem("bro-auth-token", data.token);
          if (data.user) {
            localStorage.setItem("bro-user-profile", JSON.stringify(data.user));
          }
          currentUser = data.user;
          updateNavAuthState(true, currentUser);
          if (typeof window.reloadAppNavMenu === "function") window.reloadAppNavMenu();
          showAlert("Account created successfully!", "success");
          setTimeout(() => {
            clearAlert();
            renderAccountView(currentUser);
          }, 900);
        } else {
          showAlert(data.error || "Registration failed. Please try again.");
        }
      } catch (err) {
        console.error("Register error:", err);
        showAlert("Server connection error. Please try again later.");
      } finally {
        submitBtn.disabled = false;
        btnText.textContent = "Create Account";
      }
    });
  }

  // Handle Sign Out
  if (signOutBtn) {
    signOutBtn.addEventListener("click", () => {
      localStorage.removeItem("bro-auth-token");
      currentUser = null;
      updateNavAuthState(false);
      if (typeof window.reloadAppNavMenu === "function") window.reloadAppNavMenu();
      showAlert("You have signed out.", "success");
      setTimeout(() => {
        closeAuthModal();
      }, 700);
    });
  }

  // Sync Cart to Encrypted Database
  if (syncOrdersBtn) {
    syncOrdersBtn.addEventListener("click", async () => {
      const token = localStorage.getItem("bro-auth-token");
      if (!token) return;

      syncOrdersBtn.disabled = true;
      const originalText = syncOrdersBtn.innerHTML;
      syncOrdersBtn.textContent = "Syncing...";

      try {
        const res = await fetch("/api/data", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`,
            "x-tenant-id": "tenant_bro"
          },
          body: JSON.stringify({
            dataType: "cart_sync",
            payload: {
              cart: cart,
              syncedAt: new Date().toISOString()
            }
          })
        });

        const data = await res.json();
        if (res.ok && data.success) {
          showAlert("Cart & preferences synchronized successfully!", "success");
        } else {
          showAlert(data.error || "Sync failed.");
        }
      } catch (err) {
        console.error("Sync error:", err);
        showAlert("Unable to synchronize right now. Please try again later.");
      } finally {
        syncOrdersBtn.disabled = false;
        syncOrdersBtn.innerHTML = originalText;
      }
    });
  }

  // Auto-open modal if requested via URL query parameter
  try {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get("auth") === "signin" || urlParams.get("auth") === "login") {
      openAuthModal();
    } else if (urlParams.get("auth") === "register") {
      openAuthModal();
      switchTab("registerView");
    }
  } catch (e) {}
}

