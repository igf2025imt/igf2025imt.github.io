document.addEventListener('DOMContentLoaded', () => {
  // Smooth reveal for elements
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) e.target.classList.add('visible');
    });
  }, { threshold: 0.12 });
  document.querySelectorAll('.fade-in').forEach(el => io.observe(el));

  // Carousel
  const carousel = document.getElementById('carousel');
  const imgs = carousel ? Array.from(carousel.querySelectorAll('.carousel-frame img')) : [];
  let idx = 0;
  const show = (i) => imgs.forEach((img, j) => { img.style.display = j === i ? 'block' : 'none'; });
  if (imgs.length) {
    show(0);
    const prev = document.getElementById('prevBtn');
    const next = document.getElementById('nextBtn');
    if (prev) prev.addEventListener('click', () => { idx = (idx - 1 + imgs.length) % imgs.length; show(idx); });
    if (next) next.addEventListener('click', () => { idx = (idx + 1) % imgs.length; show(idx); });
    let autoplay = setInterval(() => { idx = (idx + 1) % imgs.length; show(idx); }, 4500);
    [prev, next, carousel].forEach(el => { if (!el) return; el.addEventListener('mouseenter', () => clearInterval(autoplay)); el.addEventListener('mouseleave', () => { autoplay = setInterval(() => { idx = (idx + 1) % imgs.length; show(idx); }, 4500); }); });
  }

  // Navbar shrink on scroll
  const header = document.querySelector('header');
  window.addEventListener('scroll', () => {
    if (window.scrollY > 20) header.classList.add('header'); else header.classList.remove('header');
  });

  // Mobile nav toggle
  const toggle = document.getElementById('navToggle');
  const links = document.querySelector('.nav-links');
  if (toggle) toggle.addEventListener('click', () => links.classList.toggle('mobile-show'));

  // FAQ accordion with animated expand/collapse
  document.querySelectorAll('.faq-question').forEach(btn => {
    const ans = btn.nextElementSibling;
    if (!ans) return;
    // initialize
    ans.style.maxHeight = '0px';
    btn.setAttribute('aria-expanded', 'false');
    btn.addEventListener('click', () => {
      const expanded = btn.getAttribute('aria-expanded') === 'true';
      if (expanded) {
        btn.setAttribute('aria-expanded', 'false');
        ans.style.maxHeight = '0px';
        ans.classList.remove('open');
      } else {
        // close other open items (accordion behavior)
        document.querySelectorAll('.faq-question[aria-expanded="true"]').forEach(openBtn => {
          openBtn.setAttribute('aria-expanded', 'false');
          const openAns = openBtn.nextElementSibling;
          if (openAns) { openAns.style.maxHeight = '0px'; openAns.classList.remove('open'); }
        });
        btn.setAttribute('aria-expanded', 'true');
        ans.classList.add('open');
        ans.style.maxHeight = ans.scrollHeight + 'px';
      }
    });
    // ensure collapse on transition end if closed
    ans.addEventListener('transitionend', () => {
      if (btn.getAttribute('aria-expanded') !== 'true') ans.classList.remove('open');
    });
  });

  // Helper to submit forms via proxy
  async function postTo(path, form) {
    const data = Object.fromEntries(new FormData(form).entries());
    const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    const body = await res.json().catch(()=> ({}));
    return { ok: res.ok, status: res.status, body };
  }

  // phone normalization helper
  function normalizePhoneValue(v){
    if(!v) return '';
    let s = v.trim();
    s = s.replace(/[^+0-9]/g,'');
    if(s.startsWith('0')) s = '+234' + s.slice(1);
    if(!s.startsWith('+') && /^[0-9]{7,}$/.test(s)) s = '+234' + s;
    return s;
  }

  function attachPhoneHandlers(form){
    const phone = form.querySelector('input[name="Phone"]');
    if(!phone) return;
    phone.addEventListener('blur', ()=>{ phone.value = normalizePhoneValue(phone.value); });
    phone.addEventListener('input', ()=>{ phone.value = phone.value.replace(/[^+0-9]/g,''); });
  }

  // Registration form -> proxy -> Tally 3lQ8DB
  const reg = document.getElementById('registerForm');
  if (reg) {
    attachPhoneHandlers(reg);
    reg.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        // ensure phone normalized
        const p = reg.querySelector('input[name="Phone"]'); if(p) p.value = normalizePhoneValue(p.value);
        const res = await postTo('/api/register', reg);
        const msg = document.getElementById('formMessage');
        const ferr = document.getElementById('formError');
        if (!res.ok){
          if (res.body && res.body.errors){
            ferr.innerHTML = Object.values(res.body.errors).map(s=>`<div>${s}</div>`).join('');
          } else if (res.body && res.body.error) {
            ferr.textContent = res.body.error;
          } else {
            ferr.textContent = 'Submission failed. Please try again.';
          }
          ferr.classList.remove('hidden');
          if (msg) msg.classList.add('hidden');
          return;
        }
        if (msg) msg.classList.remove('hidden');
        if (ferr) ferr.classList.add('hidden');
        reg.reset();
      } catch (err) { console.error(err); }
    });
  }

  // Contact form -> proxy -> Tally wg2X6N
  const contact = document.getElementById('contactForm');
  if (contact) {
    attachPhoneHandlers(contact);
    contact.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const p = contact.querySelector('input[name="Phone"]'); if(p) p.value = normalizePhoneValue(p.value);
        const res = await postTo('/api/contact', contact);
        const msg = document.getElementById('contactMessage');
        const cerr = document.getElementById('contactError');
        if (!res.ok){
          if (res.body && res.body.errors){ cerr.innerHTML = Object.values(res.body.errors).map(s=>`<div>${s}</div>`).join(''); }
          else if (res.body && res.body.error) { cerr.textContent = res.body.error; }
          else { cerr.textContent = 'Submission failed. Please try again.'; }
          cerr.classList.remove('hidden');
          if (msg) msg.classList.add('hidden');
          return;
        }
        if (msg) msg.classList.remove('hidden');
        if (cerr) cerr.classList.add('hidden');
        contact.reset();
      } catch (err) { console.error(err); }
    });
  }

  // small tweak: make footer/company link clickable
  document.querySelectorAll('footer img').forEach(img=>{ img.style.cursor='pointer'; img.addEventListener('click', ()=> window.location.href='/'); });
});
