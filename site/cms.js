/* ============================================================
   BP Solutions — CMS-Loader (Progressive Hydration)
   Holt Inhalte aus /api/public und ersetzt Texte/Listen im
   bestehenden HTML. Schlägt die API fehl, bleibt das statische
   HTML als Fallback unverändert stehen.
   ============================================================ */
(function () {
  'use strict';

  const API = '/api/public';

  async function getJSON(url) {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // Setzt Textinhalt nur, wenn ein Wert vorhanden ist (sonst Fallback behalten).
  function setText(sel, value, root) {
    if (value == null || value === '') return;
    (root || document).querySelectorAll(sel).forEach(el => { el.textContent = value; });
  }
  function setHTML(sel, html, root) {
    if (html == null) return;
    (root || document).querySelectorAll(sel).forEach(el => { el.innerHTML = html; });
  }

  // Aktualisiert vorhandene Kacheln/Schritte in Reihenfolge (bewahrt das Design).
  function hydrateInPlace(containerSel, itemSel, items, apply) {
    const container = document.querySelector(containerSel);
    if (!container || !Array.isArray(items) || items.length === 0) return;
    const nodes = container.querySelectorAll(itemSel);
    items.forEach((item, i) => { if (nodes[i]) apply(nodes[i], item); });
  }

  function applyText(node, sel, value) {
    const el = node.querySelector(sel);
    if (el && value != null && value !== '') el.textContent = value;
  }

  /* ─────────── Startseite / Reise ─────────── */
  async function hydrateHome() {
    const [site, page, projectsRes, servicesRes] = await Promise.allSettled([
      getJSON(API + '/site/'),
      getJSON(API + '/pages/?slug=home'),
      getJSON(API + '/projects/'),
      getJSON(API + '/services/'),
    ]);

    // Settings (E-Mail überall)
    if (site.status === 'fulfilled') {
      const s = site.value.settings || {};
      const email = s.site && s.site.email;
      if (email) {
        document.querySelectorAll('[data-site-email]').forEach(el => {
          el.textContent = email;
          if (el.tagName === 'A') el.href = 'mailto:' + email;
        });
        document.querySelectorAll('.kontakt-mail').forEach(el => {
          el.textContent = email; el.href = 'mailto:' + email;
        });
      }
    }

    // Seiteninhalte
    if (page.status === 'fulfilled') {
      const blocks = (page.value.page && page.value.page.blocks) || {};
      const hero = (blocks.hero && blocks.hero.content) || {};
      const ueber = (blocks.ueber && blocks.ueber.content) || {};
      const kontakt = (blocks.kontakt && blocks.kontakt.content) || {};

      // Hero
      if (hero.badge) setHTML('#s0 .intro-badge', '<span class="badge-dot"></span>' + esc(hero.badge));
      if (hero.name) setHTML('#s0 .intro-hi', esc(hero.name) + ' <span class="wave">👋</span>');
      setText('#s0 .intro-sub', hero.subtitle);

      // Über mich
      if (ueber.eyebrow) setHTML('#s1 .panel-eyebrow', '<span class="ch">01</span> · ' + esc(ueber.eyebrow));
      setText('#s1 .panel-h', ueber.heading);
      setText('#s1 .panel-lede', ueber.lede);
      if (Array.isArray(ueber.werdegang) && ueber.werdegang.length) {
        setHTML('#s1 .timeline', ueber.werdegang.map(step => (
          '<div class="tl-step"><div class="tl-node"></div>' +
          '<div class="tl-phase">' + esc(step.phase) + '</div>' +
          '<div class="tl-title">' + esc(step.title) + '</div>' +
          '<div class="tl-desc">' + esc(step.desc) + '</div></div>'
        )).join(''));
      }

      // Kontakt
      setText('#s5 .panel-h', kontakt.heading);
      setText('#s5 .panel-lede', kontakt.lede);
      if (Array.isArray(kontakt.facts) && kontakt.facts.length) {
        setHTML('#s5 .kontakt-facts', kontakt.facts.map(f => (
          '<div class="kf"><strong>' + esc(f.label) + '</strong>' + esc(f.value) + '</div>'
        )).join(''));
      }
    }

    // Projekte (Aktiv / Vergangen) — Text in vorhandenen Kacheln aktualisieren
    if (projectsRes.status === 'fulfilled') {
      const projects = projectsRes.value.projects || [];
      const aktiv = projects.filter(p => (p.category || '').toLowerCase() === 'aktiv');
      const vergangen = projects.filter(p => (p.category || '').toLowerCase() === 'vergangen');

      hydrateInPlace('#s3 .proj-grid', '.proj-tile', aktiv, (node, p) => {
        applyText(node, '.tile-name', p.title);
        applyText(node, '.tile-desc', p.summary);
        if (p.external_url) {
          const link = node.querySelector('.tile-link');
          if (link) link.href = p.external_url;
        }
      });

      hydrateInPlace('#s2 .past-grid', '.past-tile', vergangen, (node, p) => {
        applyText(node, '.past-name', p.title);
        applyText(node, '.past-desc', p.summary);
      });
    }

    // Leistungen — Text in vorhandenen Kacheln aktualisieren
    if (servicesRes.status === 'fulfilled') {
      const services = servicesRes.value.services || [];
      hydrateInPlace('#s4 .leist-grid', '.leist-tile', services, (node, s) => {
        applyText(node, '.leist-h', s.title);
        applyText(node, '.leist-desc', s.description);
      });
    }
  }

  function renderCvEntries(items) {
    return items.map(it => (
      '<div class="cv-entry"><div class="cv-year">' + esc(it.year) + '</div>' +
      '<div><div class="cv-role">' + esc(it.role) + '</div>' +
      '<div class="cv-org">' + esc(it.org) + '</div>' +
      '<div class="cv-desc">' + esc(it.desc) + '</div></div></div>'
    )).join('');
  }

  /* ─────────── Lebenslauf ─────────── */
  async function hydrateLebenslauf() {
    const [site, page] = await Promise.allSettled([
      getJSON(API + '/site/'),
      getJSON(API + '/pages/?slug=lebenslauf'),
    ]);

    if (site.status === 'fulfilled') {
      const email = site.value.settings && site.value.settings.site && site.value.settings.site.email;
      if (email) {
        document.querySelectorAll('[data-site-email]').forEach(el => {
          el.textContent = email;
          if (el.tagName === 'A') el.href = 'mailto:' + email;
        });
        document.querySelectorAll('.kontakt-mail').forEach(el => {
          el.textContent = email; el.href = 'mailto:' + email;
        });
      }
    }

    if (page.status !== 'fulfilled') return;
    const blocks = (page.value.page && page.value.page.blocks) || {};
    const profil = (blocks.profil && blocks.profil.content) || {};
    const ausbildung = (blocks.ausbildung && blocks.ausbildung.content) || {};
    const beruf = (blocks.beruf && blocks.beruf.content) || {};
    const skills = (blocks.skills && blocks.skills.content) || {};

    if (Array.isArray(profil.text) && profil.text.length) {
      setHTML('#s1 .profil-text', profil.text.map(p => '<p>' + esc(p) + '</p>').join(''));
    }
    if (Array.isArray(profil.facts) && profil.facts.length) {
      setHTML('#s1 .cv-facts', profil.facts.map(f => (
        '<div class="cv-fact"><div class="k">' + esc(f.label) + '</div><div class="v">' + esc(f.value) + '</div></div>'
      )).join(''));
    }
    if (Array.isArray(ausbildung.items) && ausbildung.items.length) {
      setHTML('#s2 .cv-list', renderCvEntries(ausbildung.items));
    }
    if (Array.isArray(beruf.items) && beruf.items.length) {
      setHTML('#s3 .cv-list', renderCvEntries(beruf.items));
    }
    if (Array.isArray(skills.cats) && skills.cats.length) {
      setHTML('#s4 .skill-cats', skills.cats.map(c => (
        '<div class="skill-cat"><div class="skill-cat-h">' + esc(c.title) + '</div>' +
        '<div class="skill-chips">' + (c.chips || []).map(ch => '<span class="chip">' + esc(ch) + '</span>').join('') + '</div></div>'
      )).join(''));
    }
  }

  function detectAndHydrate() {
    let run = null;
    if (document.querySelector('#s1 .timeline')) {
      run = hydrateHome;              // Startseite: Werdegang-Timeline
    } else if (document.querySelector('#s2 .cv-list')) {
      run = hydrateLebenslauf;        // Lebenslauf: CV-Listen
    }
    if (run) run().catch(err => console.warn('[cms] Hydration übersprungen:', err.message));
  }

  // Für Tests aus der Konsole aufrufbar
  window.CMS = { hydrateHome, hydrateLebenslauf, detectAndHydrate };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', detectAndHydrate);
  } else {
    detectAndHydrate();
  }
})();
