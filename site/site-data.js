(function () {
  'use strict';

  const data = {
    companyName: 'BP Solutions',
    ownerName: 'Benedikt Pirker',
    email: 'office@bp-solutions.at',
    country: 'Österreich',
    website: 'https://www.bp-solutions.at',
    businessPurpose: 'IT-Dienstleistungen, KI-Beratung und App-Entwicklung für kleine und mittlere Unternehmen.',
    legalAddressNotice: 'Vollständige Anbieteradresse bitte vor Veröffentlichung ergänzen.',
    vatNotice: 'Falls vorhanden, bitte vor Veröffentlichung ergänzen.',
    chamberNotice: 'Zuständige Wirtschaftskammer und Fachgruppe bitte vor Veröffentlichung ergänzen.',
    authorityNotice: 'Zuständige Aufsichtsbehörde bitte vor Veröffentlichung ergänzen.'
  };

  window.BP_SITE = data;

  function applySiteData() {
    document.querySelectorAll('[data-site-company]').forEach(el => {
      el.textContent = data.companyName;
    });

    document.querySelectorAll('[data-site-owner]').forEach(el => {
      el.textContent = data.ownerName;
    });

    document.querySelectorAll('[data-site-business-purpose]').forEach(el => {
      el.textContent = data.businessPurpose;
    });

    document.querySelectorAll('[data-site-email]').forEach(el => {
      el.textContent = data.email;
      if (el.tagName === 'A') el.href = `mailto:${data.email}`;
    });

    document.querySelectorAll('[data-site-email-href]').forEach(el => {
      if (el.tagName === 'A') el.href = `mailto:${data.email}`;
    });

    document.querySelectorAll('[data-site-address-block]').forEach(el => {
      el.innerHTML = `<strong>${data.companyName}</strong><br>${data.country}<br>${data.legalAddressNotice}`;
    });

    document.querySelectorAll('[data-site-privacy-controller]').forEach(el => {
      el.innerHTML = `<strong>${data.companyName}</strong><br>${data.country}<br>${data.legalAddressNotice}<br>E-Mail: <a href="mailto:${data.email}">${data.email}</a>`;
    });

    document.querySelectorAll('[data-site-vat]').forEach(el => {
      el.textContent = data.vatNotice;
    });

    document.querySelectorAll('[data-site-chamber]').forEach(el => {
      el.textContent = data.chamberNotice;
    });

    document.querySelectorAll('[data-site-authority]').forEach(el => {
      el.textContent = data.authorityNotice;
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applySiteData);
  } else {
    applySiteData();
  }
})();
