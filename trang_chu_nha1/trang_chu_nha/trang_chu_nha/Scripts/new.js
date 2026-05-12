(function NewPage(){
  'use strict';

  const state = { gallery: [], activeIndex: 0 };

  function fmt(v){ return (v||0).toLocaleString('vi-VN') + '₫'; }

  function setText(id, t){ var el = document.getElementById(id); if(el) el.textContent = t; }

  function load(){
    // seed gallery (8 images)
    state.gallery = [
      {title:'Denim Core', img:'/Content/image/car1.png', text:'Bản tin: Denim Core – form mới, chất liệu bền bỉ.'},
      {title:'Utility Pack', img:'/Content/image/car2.png', text:'Phong cách utility/cargo cho mùa mới.'},
      {title:'Night Out', img:'/Content/image/car3.png', text:'Gợi ý outfit night-out, phối đen tối giản.'},
      {title:'Capsule Limited', img:'/Content/image/car4.png', text:'Capsule giới hạn – số lượng có hạn.'},
      {title:'Pop-up Event', img:'/Content/image/barr6.png', text:'Sự kiện pop-up sắp diễn ra tại SG.'},
      {title:'Collab Teaser', img:'/Content/image/barr7.png', text:'Teaser hợp tác đặc biệt.'},
      {title:'Sale Teaser', img:'/Content/image/barr8.png', text:'Ưu đãi giữa mùa sắp mở.'},
      {title:'Coming Soon', img:'/Content/image/barr9.png', text:'Đếm ngược cho đợt phát hành kế tiếp.'}
    ];
    state.activeIndex = 0;

    return Promise.resolve();
  }

  function render(){ renderThumbRail(); renderHero(); renderDetail(); }

  function renderThumbRail(){
    const rail = document.getElementById('thumbRail'); if(!rail) return;
    rail.innerHTML = state.gallery.map((g,idx)=> `
      <div class="gallery-card ${idx===state.activeIndex?'active':''}" data-i="${idx}">
        <img class="gallery-img" src="${g.img}" alt="${g.title}">
        <div class="gallery-title">${g.title}</div>
      </div>`).join('');
    rail.querySelectorAll('.gallery-card').forEach(card=>{
      card.addEventListener('click',()=>{ state.activeIndex = Number(card.getAttribute('data-i'))||0; renderThumbRail(); renderHero(); renderDetail(); });
    });
  }

  function renderHero(){
    const hero = document.getElementById('heroImage'); if(!hero) return;
    const g = state.gallery[state.activeIndex] || state.gallery[0];
    hero.src = g?.img || '';
    hero.alt = g?.title || 'Hero';
  }

  function renderDetail(){
    const box = document.getElementById('galleryDetail'); if(!box) return;
    const g = state.gallery[state.activeIndex] || state.gallery[0];
    if(!g){ box.innerHTML = ''; return; }
    box.innerHTML = `
      <h3 class="detail-title">${g.title}</h3>
      <p class="detail-text">${g.text}</p>
    `;
  }

  function renderNews(){
    const list = document.getElementById('newsList'); if(!list) return;
    const filter = (document.getElementById('newsFilter')?.value||'');
    const data = filter ? state.news.filter(n=>n.type===filter) : state.news;
    list.innerHTML = data.map(n => `
      <article class="news-card">
        <img class="news-thumb" src="${n.img}" alt="${n.title}">
        <div class="news-body">
          <div class="news-meta">${n.time} • ${n.type.toUpperCase()}</div>
          <h3 class="news-title">${n.title}</h3>
          <p class="news-desc">${n.desc}</p>
          <div class="news-tags">
            ${n.type==='collection'?'<span class="badge new">COMING SOON</span>':''}
            ${n.type==='promo'?'<span class="badge">SALE</span>':''}
            ${n.type==='voucher'?'<span class="badge">VOUCHER</span>':''}
          </div>
        </div>
      </article>`).join('');
  }

  function renderTimeline(){
    const box = document.getElementById('timelineList'); if(!box) return;
    box.innerHTML = state.timeline.map(t=> `
      <div class="tl-card">
        <div class="tl-date">${t.date}</div>
        <div class="tl-title">${t.title}</div>
        <div class="tl-note">${t.note}</div>
      </div>`).join('');
  }

  function renderPromos(){
    const grid = document.getElementById('promoGrid'); if(!grid) return;
    grid.innerHTML = state.promos.map(p=> `
      <div class="promo-card">
        <div class="promo-banner"></div>
        <div class="promo-body">
          <div class="promo-title">${p.title}</div>
          <div class="promo-desc">${p.desc}</div>
          <a class="btn primary" href="/Home/SanPham">Mua ngay</a>
        </div>
      </div>`).join('');
  }

  function renderVouchers(){
    const grid = document.getElementById('voucherGrid'); if(!grid) return;
    grid.innerHTML = state.vouchers.map(v=> `
      <div class="voucher-card">
        <div class="voucher-code">${v.code}</div>
        <div class="voucher-desc">${v.desc}</div>
        <button class="btn primary voucher-cta" data-copy="${v.code}">Sao chép mã</button>
      </div>`).join('');
    grid.querySelectorAll('[data-copy]').forEach(b=>{
      b.addEventListener('click', ()=> { copyText(b.getAttribute('data-copy')); alert('Đã sao chép mã: '+b.getAttribute('data-copy')); });
    });
  }

  function copyText(t){
    try{ navigator.clipboard.writeText(t); }catch(e){
      const ta = document.createElement('textarea'); ta.value=t; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
    }
  }

  function card(i){
    const badges = (i.tags||[]).map(t=> `<span class="badge ${t}">${t.toUpperCase()}</span>`).join('');
    return `
      <div class="new-card">
        <img class="new-img" src="${i.image}" alt="${i.name}">
        <div class="new-body">
          <div class="new-name">${i.name}</div>
          <div class="new-price">${fmt(i.price)}</div>
          <div class="new-meta">${badges}<span class="badge">Size ${i.size}</span></div>
          <div class="card-actions">
            <button class="btn primary" data-buy data-id="${i.id}">Thêm vào giỏ</button>
            <button class="btn secondary" data-view data-id="${i.id}">Xem nhanh</button>
          </div>
        </div>
      </div>`;
  }

  function addToCart(id){
    // use AddToCart API if available
    fetch('/Home/ProductJson/'+encodeURIComponent(id))
      .then(r=>r.json())
      .then(d=>{
        if(!d || !d.success){ throw new Error('not found'); }
        return fetch('/Home/AddToCart', {
          method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'},
          body: `productId=${encodeURIComponent(d.id)}&quantity=1&size=M`
        });
      })
      .then(r=>r.json())
      .then(x=>{ alert(x.message||'Đã thêm vào giỏ'); })
      .catch(()=>{ alert('Không thể thêm vào giỏ'); });
  }

  function bindControls(){ /* no-op for now */ }

  // Ensure static HTML thumbs also work before JS render
  document.addEventListener('click', function(e){
    const el = e.target.closest('.gallery-card');
    if(!el) return;
    const idx = Number(el.getAttribute('data-i'))||0;
    state.activeIndex = idx;
    // Update hero and active class
    const g = state.gallery[idx] || state.gallery[0];
    const hero = document.getElementById('heroImage');
    if (g && hero){ hero.src = g.img; hero.alt = g.title; }
    document.querySelectorAll('.gallery-card').forEach(c=> c.classList.remove('active'));
    el.classList.add('active');
    renderDetail();
  }, true);

  function init(){
    bindControls();
    load().then(render);
  }

  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', init); else init();
})();



