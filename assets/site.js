
  const WORKER_URL = 'https://payment-handler.bernardliatme.workers.dev';

  /* ── PROCEDURAL CONNECTED LINE-ART WAVE SIMULATION ── */
  const canvas = document.getElementById('waveCanvas');
  const ctx = canvas.getContext('2d');

  let width, height;
  function resizeCanvas() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  let time = 0;
  const waveLayers = [
    { base: 0.15, amp: 45, freq: 0.0018, speed: 0.007, width: 1.4, alpha: 0.5 },
    { base: 0.22, amp: 55, freq: 0.0014, speed: 0.005, width: 1.6, alpha: 0.7 },
    { base: 0.30, amp: 65, freq: 0.0012, speed: 0.009, width: 1.8, alpha: 0.9 },
    { base: 0.38, amp: 50, freq: 0.0016, speed: 0.006, width: 1.3, alpha: 0.6 },
    { base: 0.50, amp: 75, freq: 0.0011, speed: 0.008, width: 2.0, alpha: 1.0 },
    { base: 0.58, amp: 60, freq: 0.0015, speed: 0.005, width: 1.5, alpha: 0.7 },
    { base: 0.68, amp: 70, freq: 0.0013, speed: 0.007, width: 1.7, alpha: 0.85 },
    { base: 0.78, amp: 85, freq: 0.0009, speed: 0.004, width: 2.2, alpha: 0.95 },
    { base: 0.88, amp: 60, freq: 0.0017, speed: 0.008, width: 1.4, alpha: 0.6 }
  ];

  function drawWaves() {
    ctx.clearRect(0, 0, width, height);
    time += 1;

    waveLayers.forEach((layer, idx) => {
      ctx.beginPath();
      ctx.lineWidth = layer.width;
      ctx.strokeStyle = `rgba(24, 24, 27, ${layer.alpha * 0.42})`;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const baseY = height * layer.base;

      for (let x = -50; x <= width + 50; x += 15) {
        const y = baseY +
          Math.sin(x * layer.freq + time * layer.speed) * layer.amp +
          Math.cos(x * (layer.freq * 1.6) - time * (layer.speed * 0.8)) * (layer.amp * 0.45) +
          Math.sin(x * 0.0005 + time * 0.002) * 20;

        if (x === -50) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    });

    requestAnimationFrame(drawWaves);
  }
  drawWaves();

  /* ── NAVIGATION (one HTML file per page) ── */
  function showPage(id) {
    window.location.href = (id === 'home' ? 'index' : id) + '.html';
  }
  function goToPricing() {
    const section = document.getElementById('pricing-section');
    if (section) section.scrollIntoView({ block: 'start' });
    else window.location.href = 'croupier.html#pricing';
  }
  /* Keeps old links such as /#pricing working */
  (function () {
    const hash = window.location.hash.slice(1).toLowerCase();
    const onHome = !!document.getElementById('home');
    if (hash === 'pricing' || hash === 'trial' || hash === 'start-trial') goToPricing();
    else if (onHome && ['privacy', 'terms', 'shortlists', 'white-label'].includes(hash)) showPage(hash);
    else if (onHome && hash === 'slack') document.getElementById('slack-section')?.scrollIntoView();
  })();

  /* ── ADD TO SLACK CONVERSION TRACKING ── */
  document.addEventListener('click', function (e) {
    const link = e.target.closest('[data-slack-cta]');
    if (!link) return;
    if (typeof gtag === 'function') {
      gtag('event', 'add_to_slack_click', { cta_location: link.dataset.slackCta });
    }
  });

  /* ── GA4 EVENT TRACKING ──
     Measures real visitors vs. scanners/bots and the signup funnel.
     Mark these as key events in GA4 Admin > Events:
     trial_signup_complete, generate_lead, human_interaction, add_to_slack_click */
  function track(name, params) {
    try { if (typeof gtag === 'function') gtag('event', name, params || {}); } catch (e) {}
  }

  (function () {
    // 1) human_interaction: fires once per page load on the first real
    //    pointer / key / scroll / touch. Email link scanners and most bots
    //    never produce this, so it separates people from noise.
    const humanEvents = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    let humanFired = false;
    function markHuman() {
      if (humanFired) return;
      humanFired = true;
      track('human_interaction');
      humanEvents.forEach(function (ev) { window.removeEventListener(ev, markHuman, { capture: true }); });
    }
    humanEvents.forEach(function (ev) {
      window.addEventListener(ev, markHuman, { capture: true, passive: true });
    });

    // 2) cta_click: every button/CTA with its text and where it sits.
    //    (Add to Slack buttons keep their own add_to_slack_click event.)
    document.addEventListener('click', function (e) {
      const el = e.target.closest('.btn-pill-primary, .btn-pill-outline, .nav-btn-black, .btn-price, .btn-sm-ink, .btn-sm-outline, .learn-more-pill, a[href^="mailto:"]');
      if (!el || el.closest('[data-slack-cta]')) return;
      const section = el.closest('section[id], .page');
      track('cta_click', {
        cta_text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60),
        cta_location: section ? (section.id || 'page') : 'nav',
        cta_type: (el.tagName === 'A' && el.getAttribute('href').indexOf('mailto:') === 0) ? 'email' : 'button'
      });
    }, true);

    // 3) pricing_view: pricing section actually scrolled into view (once).
    const pricing = document.getElementById('pricing-section');
    if (pricing && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver(function (entries) {
        if (entries.some(function (en) { return en.isIntersecting; })) {
          track('pricing_view');
          io.disconnect();
        }
      }, { threshold: 0.25 });
      io.observe(pricing);
    }

  })();

  /* ── TOAST FEEDBACK ENGINE ── */
  function showToast(msg) {
    let t = document.getElementById('global-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'global-toast';
      t.className = 'toast-notification';
      document.body.appendChild(t);
    }
    t.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#4ADE80" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
      <span>${msg}</span>
    `;
    t.classList.add('show');
    setTimeout(() => { t.classList.remove('show'); }, 3200);
  }

  /* ── DEMO CANDIDATE SCORER ── */
  function runDemo() {
    const title = document.getElementById('demoJobTitle')?.value.trim() || 'Senior Backend Engineer';
    const skillsInput = document.getElementById('demoSkills')?.value.trim() || 'Python, AWS, Distributed Systems';
    const exp = document.getElementById('demoExperience')?.value.trim() || '5+ years';
    const location = document.getElementById('demoLocation')?.value.trim() || 'San Francisco Bay Area';

    const userSkills = skillsInput.split(',').map(s => s.trim()).filter(Boolean);

    const container = document.getElementById('resultsContainer');
    container.innerHTML = `
      <div style="padding:40px 0;text-align:center;">
        <span class="section-eyebrow">The Croupier Scouting pool...</span>
        <div style="font-size:13px;color:var(--ink-tertiary);margin-top:8px;">Running Fidmark fine-tuned model for "${title}" in ${location}</div>
      </div>
    `;

    setTimeout(() => {
      const demoProfiles = [
        {
          name: 'Sarah Chen',
          title: title,
          company: 'Upstart',
          years: 8,
          skills: userSkills.length ? userSkills : ['Python', 'AWS', 'Kubernetes'],
          score: 94,
          verdict: 'Hire',
          reason: `Strong ${exp} alignment with production expertise in ${(userSkills.slice(0, 2).join(' & ')) || 'cloud infra'}. Led team of 6 engineers.`
        },
        {
          name: 'Michael Rodriguez',
          title: `Lead ${title.replace(/Senior|Staff|Lead/gi, '').trim() || 'Engineer'}`,
          company: 'Stripe',
          years: 6,
          skills: userSkills.length ? [...userSkills.slice(0, 2), 'PostgreSQL', 'Redis'] : ['Node.js', 'Python', 'PostgreSQL', 'Redis'],
          score: 88,
          verdict: 'Hire',
          reason: `High velocity systems background in ${location}. Excellent transactional scale and architectural depth.`
        },
        {
          name: 'James Kim',
          title: `Staff ${title.replace(/Senior|Staff|Lead/gi, '').trim() || 'Architect'}`,
          company: 'Persona',
          years: 10,
          skills: userSkills.length ? [...userSkills.slice(0, 1), 'Java', 'Docker', 'Kubernetes'] : ['Java', 'React', 'AWS', 'Kubernetes'],
          score: 82,
          verdict: 'Hire',
          reason: `Senior breadth across languages; strong match for ${exp} target scope.`
        },
        {
          name: 'Emily Thompson',
          title: `Full Stack ${title.replace(/Senior|Staff|Lead/gi, '').trim() || 'Developer'}`,
          company: 'Notion',
          years: 5,
          skills: ['TypeScript', 'React', 'Node.js', ...(userSkills.slice(0, 1))],
          score: 74,
          verdict: 'Maybe',
          reason: `Solid full-stack candidate; meets basic ${exp} requirement but slightly lighter on specialized infrastructure tooling.`
        }
      ];

      container.innerHTML = demoProfiles.map((c, i) => {
        const badgeClass = c.score >= 80 ? 'badge-hire' : 'badge-maybe';
        return `
          <div class="eval-card" style="margin-bottom:14px;">
            <div class="eval-top">
              <div>
                <div class="eval-name">${c.name}</div>
                <div class="eval-role">${c.title} · ${c.company} · ${c.years}y exp</div>
              </div>
              <span class="badge-pill ${badgeClass}">${c.verdict} · ${c.score}/100</span>
            </div>
            <div class="eval-reason">${c.reason}</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;margin-bottom:12px;">
              ${c.skills.map(s => `<span style="font-family:var(--font-mono);font-size:10.5px;background:var(--bg-paper);border:1px solid var(--border-ink);padding:2px 8px;border-radius:4px;">${s}</span>`).join('')}
            </div>
            <div class="eval-actions">
              <button class="btn-sm-ink" onclick="showToast('Candidate ${c.name} approved to ATS!')">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px;"><polyline points="20 6 9 17 4 12"></polyline></svg>
                Approve to ATS
              </button>
              <button class="btn-sm-outline" onclick="showToast('Opening dossier for ${c.name}...')">View Dossier</button>
            </div>
          </div>
        `;
      }).join('');
    }, 800);
  }

  /* ── FREE TRIAL SIGNUP (no card) ──
     Small email-capture modal → POSTs to the Worker's /api/start-trial →
     on success, shows a "check your email" confirmation instead of
     dropping the visitor straight into the dashboard. The token was
     just emailed to them, so this confirms where to find it rather than
     silently unlocking the console with a token they haven't seen. */
  function startFreeTrial(plan) {
    track('trial_signup_start', { plan: plan });
    const modal = document.createElement('div');
    modal.id = 'trial-modal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(24,24,27,0.55);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;backdrop-filter:blur(8px);';
    modal.innerHTML = `
      <div style="background:#FFFFFF;border:1.5px solid #18181B;max-width:400px;width:100%;padding:32px;border-radius:24px;box-shadow:var(--shadow-float);">
        <span class="section-eyebrow">Free Trial · No Card Required</span>
        <h2 style="font-family:var(--font-serif);font-size:22px;font-weight:600;margin:8px 0 6px;">Start your free trial</h2>
        <p style="font-size:13px;color:var(--ink-secondary);margin-bottom:18px;">Up to 1,000 candidates or 3 days, whichever comes first. We'll email your access token.</p>
        <label class="form-label">Email</label>
        <input type="email" id="trialEmailInput" class="form-input" placeholder="you@company.com" style="margin-bottom:16px;">
        <div id="trialModalError" style="display:none;color:#BE123C;font-size:12.5px;margin-bottom:12px;"></div>
        <button class="btn-pill-primary" style="width:100%;justify-content:center;margin-bottom:10px;" onclick="submitFreeTrial('${plan}')">
          Get my free trial token
        </button>
        <button class="btn-pill-outline" style="width:100%;justify-content:center;" onclick="document.getElementById('trial-modal').remove()">
          Cancel
        </button>
      </div>
    `;
    document.body.appendChild(modal);
    document.getElementById('trialEmailInput')?.focus();
  }

  async function submitFreeTrial(plan) {
    const input = document.getElementById('trialEmailInput');
    const errEl = document.getElementById('trialModalError');
    const email = input ? input.value.trim() : '';

    if (!email || !email.includes('@')) {
      errEl.textContent = 'Please enter a valid email address.';
      errEl.style.display = 'block';
      return;
    }

    document.getElementById('trial-modal')?.remove();
    showLoading('Starting your free trial...');
    try {
      const r = await fetch(`${WORKER_URL}/api/start-trial`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, plan })
      });
      const d = await r.json();
      closeLoading();
      if (d.success && d.token) {
        localStorage.setItem('fidmarkToken', d.token);
        track('trial_signup_complete', { plan: plan });
        track('generate_lead', { currency: 'USD', value: 0, plan: plan });
        showCheckEmailModal(email);
      } else {
        track('trial_signup_error', { reason: 'api' });
        alert(d.error || 'Could not start your trial. Please try again or contact sales@asqsys.com');
      }
    } catch (e) {
      closeLoading();
      track('trial_signup_error', { reason: 'network' });
      alert('Error starting trial. Please contact sales@asqsys.com');
    }
  }

  /* ── CHECK-YOUR-EMAIL CONFIRMATION ──
     Shown right after a successful /api/start-trial call. Tells the
     visitor their token is on its way to their inbox and how to use it
     once it arrives, instead of silently logging them into the console
     with a token they never actually saw. */
  function showCheckEmailModal(email) {
    const modal = document.createElement('div');
    modal.id = 'check-email-modal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(24,24,27,0.55);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;backdrop-filter:blur(8px);';
    modal.innerHTML = `
      <div style="background:#FFFFFF;border:1.5px solid #18181B;max-width:400px;width:100%;padding:32px;border-radius:24px;box-shadow:var(--shadow-float);text-align:center;">
        <div style="width:52px;height:52px;border-radius:50%;background:var(--accent-green-bg);border:1.5px solid #18181B;display:flex;align-items:center;justify-content:center;margin:0 auto 16px;">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#15803D" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 5L2 7"/></svg>
        </div>
        <span class="section-eyebrow">Check Your Inbox</span>
        <h2 style="font-family:var(--font-serif);font-size:22px;font-weight:600;margin:8px 0 6px;">We've sent your access token</h2>
        <p style="font-size:13.5px;color:var(--ink-secondary);margin-bottom:22px;">Your free trial token is on its way to <strong>${email}</strong>. Open the email, copy your token, and paste it into the "Unlock The Croupier Console" box below to get started.</p>
        <button class="btn-pill-primary" style="width:100%;justify-content:center;" onclick="document.getElementById('check-email-modal').remove(); document.getElementById('croupierToken') ? document.getElementById('croupierToken').focus() : (window.location.href='croupier.html');">
          Got it
        </button>
      </div>
    `;
    document.body.appendChild(modal);
  }

  // Maps our internal plan keys to their Stripe price IDs — used both by
  // the "skip trial, subscribe now" links on pricing cards and by the
  // dashboard's "Upgrade now" button once a free trial is running.
  const PLAN_TO_PRICE_ID = {
    starter: 'price_1UX48URvu0WlomstX2x4pkZ2',
    growth: 'price_1UX44zRvu0Wlomstkg2vu6HD',
    scale: 'price_1UX448Rvu0Wlomsthz9RrDrE',
    enterprise: 'price_1T9UO1Rvu0WlomstDwHIdo8B'
  };

  /* ── STRIPE CHECKOUT ── */
  async function openStripeCheckout(product) {
    try {
      track('begin_checkout', { plan_price_id: product });
      showLoading('Creating secure session...');
      const r = await fetch(`${WORKER_URL}/api/create-checkout`, {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ product })
      });
      const d = await r.json();
      closeLoading();
      if (d.url) window.location.href = d.url;
      else alert('Failed to create checkout session.');
    } catch(e) {
      closeLoading();
      alert('Error initiating checkout. Please contact sales@asqsys.com');
    }
  }

  /* ── TOKEN VALIDATION & DASHBOARD MODAL ── */
  async function validateTokenOnPage(product) {
    const el = document.getElementById('croupierToken');
    const token = el ? el.value.trim() : '';
    if (!token) { alert('Please enter your access token.'); return; }
    try {
      showLoading('Validating token...');
      const r = await fetch(`${WORKER_URL}/api/validate-token`, {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ token })
      });
      const result = await r.json();
      closeLoading();
      if (result.valid) {
        localStorage.setItem('fidmarkToken', token);
        track('console_unlock', { product: product });
        showDashboard(product, token);
      } else {
        alert(result.message || 'Invalid access token. Please check format (DEALERS/TRIAL-XXXXXX)');
      }
    } catch(e) {
      closeLoading();
      alert('Error during authentication.');
    }
  }

  async function showDashboard(product, token) {
    showLoading('Loading workspace...');
    try {
      const r = await fetch(`${WORKER_URL}/api/get-usage`, {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ token })
      });
      const d = await r.json();
      closeLoading();
      const usage = d.usage || {};
      const pct = Math.min(100, ((usage.candidates_found / (usage.limit || 1000)) * 100)).toFixed(1);

      // Cancellation already scheduled? Show a clear status line instead of
      // silently letting them think everything's normal.
      const cancelNotice = d.cancelling
        ? `<div style="background:#FEF3C7;border:1.5px solid #18181B;border-radius:12px;padding:10px 14px;margin-bottom:16px;font-size:12.5px;color:#92400E;">
             Cancellation scheduled — access continues until ${d.cancels_at ? new Date(d.cancels_at).toLocaleDateString() : 'the end of this billing period'}.
           </div>`
        : '';

      const trialNotice = d.no_card
        ? `<div style="background:#E0F2FE;border:1.5px solid #18181B;border-radius:12px;padding:10px 14px;margin-bottom:16px;font-size:12.5px;color:#075985;">
             <div style="margin-bottom:8px;">Free trial — ${(usage.candidates_found||0).toLocaleString()}/${(usage.limit||1000).toLocaleString()} candidates used${d.trial_ends_at ? `, ends ${new Date(d.trial_ends_at).toLocaleDateString()}` : ''}. Whichever hits first locks the account until you upgrade.</div>
             <button onclick="document.getElementById('dashboard-modal').remove(); openStripeCheckout('${PLAN_TO_PRICE_ID[d.plan] || PLAN_TO_PRICE_ID.starter}')" style="background:#18181B;color:#FFFFFF;font-size:12px;font-weight:600;padding:6px 14px;border-radius:999px;border:none;cursor:pointer;">
               Upgrade now
             </button>
           </div>`
        : '';

      const modal = document.createElement('div');
      modal.id = 'dashboard-modal';
      modal.style.cssText = 'position:fixed;inset:0;background:rgba(24,24,27,0.55);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;backdrop-filter:blur(8px);';
      modal.innerHTML = `
        <div style="background:#FFFFFF;border:1.5px solid #18181B;max-width:440px;width:100%;padding:36px;border-radius:24px;box-shadow:var(--shadow-float);">
          <span class="section-eyebrow">Fidmark Workspace</span>
          <h2 style="font-family:var(--font-serif);font-size:24px;font-weight:600;margin:8px 0 20px;">The Croupier Console</h2>

          ${cancelNotice}
          ${trialNotice}

          <div style="background:var(--bg-paper);border:1.5px solid #18181B;border-radius:12px;padding:16px;margin-bottom:20px;">
            <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:6px;">
              <span>Monthly Usage</span>
              <strong>${(usage.candidates_found||0).toLocaleString()} / ${(usage.limit||1000).toLocaleString()}</strong>
            </div>
            <div style="height:6px;background:#E4E1D8;border-radius:3px;overflow:hidden;">
              <div style="height:100%;background:#18181B;width:${pct}%;"></div>
            </div>
          </div>

          <a href="https://croupier-site.vercel.app/" target="_blank" class="btn-pill-primary" style="width:100%;justify-content:center;margin-bottom:10px;">
            Open The Croupier
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
          </a>
          <button onclick="openBillingPortal('${token}')" class="btn-pill-outline" style="width:100%;justify-content:center;margin-bottom:10px;">
            Manage subscription
          </button>
          <button onclick="document.getElementById('dashboard-modal').remove()" class="btn-pill-outline" style="width:100%;justify-content:center;">
            Close
          </button>
        </div>
      `;
      document.body.appendChild(modal);
    } catch(e) {
      closeLoading();
      alert('Error loading dashboard.');
    }
  }

  /* ── STRIPE BILLING PORTAL (cancel, switch plan, update card) ──
     Works for every plan — Stripe resolves the customer's live
     subscription server-side via /api/create-portal-session. */
  async function openBillingPortal(token) {
    try {
      showLoading('Opening billing portal...');
      const r = await fetch(`${WORKER_URL}/api/create-portal-session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token })
      });
      const d = await r.json();
      closeLoading();
      if (d.success && d.url) {
        window.location.href = d.url;
      } else {
        alert(d.error || 'Could not open billing portal. Please contact sales@asqsys.com');
      }
    } catch (e) {
      closeLoading();
      alert('Error opening billing portal. Please contact sales@asqsys.com');
    }
  }

  function showLoading(msg) {
    const m = document.createElement('div');
    m.id = 'loading-modal';
    m.style.cssText = 'position:fixed;inset:0;background:rgba(24,24,27,0.4);z-index:9999;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(4px);';
    m.innerHTML = `<div style="font-family:var(--font-mono);font-size:12px;font-weight:600;background:#FFFFFF;border:1.5px solid #18181B;padding:12px 24px;border-radius:999px;">${msg}</div>`;
    document.body.appendChild(m);
  }
  function closeLoading() { document.getElementById('loading-modal')?.remove(); }
