/* ============================================================
   BP Solutions — Main Script
   ============================================================ */

'use strict';

document.addEventListener('DOMContentLoaded', () => {
  initNav();
  initSmoothScroll();
  initContactForm();
  initScrollAnimations();
  initFooterYear();
});

/* ============================================================
   Navigation
   ============================================================ */
function initNav() {
  const header    = document.getElementById('header');
  const hamburger = document.getElementById('hamburger');
  const navDrawer = document.getElementById('navDrawer');

  if (!hamburger || !navDrawer || !header) return;

  hamburger.addEventListener('click', () => {
    const isOpen = navDrawer.classList.contains('open');
    setMenuOpen(!isOpen);
  });

  /* Close on any mobile link click */
  navDrawer.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => setMenuOpen(false));
  });

  /* Close on outside click */
  document.addEventListener('click', e => {
    if (!header.contains(e.target) && !navDrawer.contains(e.target)) {
      setMenuOpen(false);
    }
  });

  /* Escape key */
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') setMenuOpen(false);
  });

  /* Scrolled state */
  const onScroll = () => {
    header.classList.toggle('is-scrolled', window.scrollY > 20);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  function setMenuOpen(open) {
    navDrawer.classList.toggle('open', open);
    hamburger.classList.toggle('is-active', open);
    hamburger.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
  }
}

/* ============================================================
   Smooth Scroll — offset by header height
   ============================================================ */
function initSmoothScroll() {
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', e => {
      const id = anchor.getAttribute('href');
      if (!id || id === '#') return;

      const target = document.querySelector(id);
      if (!target) return;

      e.preventDefault();

      const headerH = document.getElementById('header')?.offsetHeight ?? 64;
      const top = target.getBoundingClientRect().top + window.scrollY - headerH - 16;
      window.scrollTo({ top, behavior: 'smooth' });
    });
  });
}

/* ============================================================
   Contact Form — validation & mock submission
   ============================================================ */
function initContactForm() {
  const form       = document.getElementById('contactForm');
  const successBox = document.getElementById('formSuccess');
  const submitBtn  = document.getElementById('submitBtn');

  if (!form || !successBox) return;

  /* Live validation on blur */
  form.querySelectorAll('[required]').forEach(field => {
    field.addEventListener('blur',  () => validateField(field));
    field.addEventListener('input', () => clearError(field));
  });

  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!validateAll(form)) return;

    submitBtn.textContent = 'Wird gesendet …';
    submitBtn.disabled    = true;

    setTimeout(() => {
      form.hidden       = true;
      successBox.hidden = false;
      successBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 700);
  });
}

function validateAll(form) {
  let valid = true;
  form.querySelectorAll('[required]').forEach(field => {
    if (!validateField(field)) valid = false;
  });
  return valid;
}

function validateField(field) {
  const value   = field.value.trim();
  const errorEl = document.getElementById(field.id + 'Error');
  let   message = '';

  if (!value) {
    message = 'Dieses Feld ist erforderlich.';
  } else if (field.type === 'email' && !isValidEmail(value)) {
    message = 'Bitte eine gültige E-Mail-Adresse eingeben.';
  } else if (field.id === 'message' && value.length < 10) {
    message = 'Bitte beschreiben Sie Ihr Anliegen etwas ausführlicher.';
  }

  if (message) {
    field.classList.add('is-error');
    if (errorEl) errorEl.textContent = message;
    return false;
  }

  clearError(field);
  return true;
}

function clearError(field) {
  const errorEl = document.getElementById(field.id + 'Error');
  field.classList.remove('is-error');
  if (errorEl) errorEl.textContent = '';
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/* ============================================================
   Scroll Animations — IntersectionObserver with stagger
   ============================================================ */
function initScrollAnimations() {
  const elements = document.querySelectorAll('[data-anim]');
  if (!elements.length) return;

  /* Auto-stagger siblings within same parent */
  const parents = new Set(Array.from(elements).map(el => el.parentElement));
  parents.forEach(parent => {
    parent.querySelectorAll('[data-anim]').forEach((el, i) => {
      if (!el.dataset.delay) el.dataset.delay = i * 90;
    });
  });

  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const delay = Number(entry.target.dataset.delay ?? 0);
      setTimeout(() => entry.target.classList.add('visible'), delay);
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

  elements.forEach(el => observer.observe(el));
}

/* ============================================================
   Footer Year
   ============================================================ */
function initFooterYear() {
  const el = document.getElementById('currentYear');
  if (el) el.textContent = new Date().getFullYear();
}
