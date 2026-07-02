import { createClient } from '@supabase/supabase-js';

// ===== DOM References =====
const sliders = {
  sightseeing: document.getElementById('slider-sightseeing'),
  shopping:    document.getElementById('slider-shopping'),
  experience:  document.getElementById('slider-experience'),
  food:        document.getElementById('slider-food'),
};

const fills = {
  sightseeing: document.getElementById('fill-sightseeing'),
  shopping:    document.getElementById('fill-shopping'),
  experience:  document.getElementById('fill-experience'),
  food:        document.getElementById('fill-food'),
};

const vals = {
  sightseeing: document.getElementById('val-sightseeing'),
  shopping:    document.getElementById('val-shopping'),
  experience:  document.getElementById('val-experience'),
  food:        document.getElementById('val-food'),
};

const totalBar   = document.getElementById('style-total-bar');
const totalValue = document.getElementById('style-total-value');
const totalHint  = document.getElementById('style-total-hint');

const generateBtn     = document.getElementById('generate-btn');
const resultsSection  = document.getElementById('results-section');
const summaryGrid     = document.getElementById('summary-grid');
const panelsContainer = document.getElementById('panels-container');

// Form inputs
const tripTitle       = document.getElementById('trip-title');
const tripDestination = document.getElementById('trip-destination');
const tripStart       = document.getElementById('trip-start');
const tripEnd         = document.getElementById('trip-end');
const tripPeople      = document.getElementById('trip-people');
const tripBudget      = document.getElementById('trip-budget');

// Modal DOM (Day preference)
const modalOverlay      = document.getElementById('modal-overlay');
const modalTitle        = document.getElementById('modal-title');
const modalSubtitle     = document.getElementById('modal-subtitle');
const modalCloseBtn     = document.getElementById('modal-close-btn');
const modalCancelBtn    = document.getElementById('modal-cancel-btn');
const modalSubmitBtn    = document.getElementById('modal-submit-btn');
const chipGroup         = document.getElementById('chip-group');
const weatherChipGroup  = document.getElementById('weather-chip-group');
const modalProgramCount = document.getElementById('modal-program-count');
const programCountBadge = document.getElementById('program-count-badge');
const modalRequirements = document.getElementById('modal-requirements');

// Modal DOM (Saved trips)
const tripsModalOverlay  = document.getElementById('trips-modal-overlay');
const tripsModalCloseBtn = document.getElementById('trips-modal-close-btn');
const tripsModalBody     = document.getElementById('trips-modal-body');

// Buttons
const saveTripBtn  = document.getElementById('save-trip-btn');
const loadTripsBtn = document.getElementById('load-trips-btn');

// ===== State =====
let currentModalDayNumber = null;
let currentTripId = null;
const generatedPlans = {};

// ===== Load API keys (.env first, then LocalStorage fallback) =====
const ENV_SUPABASE_URL = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_URL) || '';
const ENV_SUPABASE_KEY = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_ANON_KEY) || '';

const storedSupabaseUrl = ENV_SUPABASE_URL || localStorage.getItem('supabaseUrl') || '';
const storedSupabaseKey = ENV_SUPABASE_KEY || localStorage.getItem('supabaseKey') || '';
const storedGeminiKey = localStorage.getItem('geminiKey') || '';

if (storedGeminiKey) document.getElementById('api-key').value = storedGeminiKey;

// Save to LocalStorage when changed
document.getElementById('api-key').addEventListener('change', (e) => localStorage.setItem('geminiKey', e.target.value.trim()));

// ===== Supabase Client Helper =====
function getSupabaseClient() {
  const url = storedSupabaseUrl.trim();
  const key = storedSupabaseKey.trim();
  if (!url || !key) return null;
  
  // Use npm imported createClient
  try {
    return createClient(url, key);
  } catch (err) {
    console.error('Supabase client creation failed:', err);
    // Fallback to window global if available
    if (window.supabase?.createClient) {
      return window.supabase.createClient(url, key);
    }
    return null;
  }
}

// ===== Budget formatting =====
tripBudget.addEventListener('input', () => {
  let raw = tripBudget.value.replace(/[^0-9]/g, '');
  if (raw) {
    tripBudget.value = Number(raw).toLocaleString('ko-KR');
  }
});

// ===== Style Sliders Logic =====
function updateSliderUI() {
  let total = 0;
  for (const key of Object.keys(sliders)) {
    const v = parseInt(sliders[key].value, 10);
    vals[key].textContent = v + '%';
    fills[key].style.width = v + '%';
    total += v;
  }

  totalValue.textContent = total + '%';

  if (total === 100) {
    totalBar.className = 'style-total-bar valid';
    totalValue.className = 'style-total-value valid';
    totalHint.style.opacity = '0';
  } else {
    totalBar.className = 'style-total-bar invalid';
    totalValue.className = 'style-total-value invalid';
    totalHint.style.opacity = '1';
  }
}

for (const key of Object.keys(sliders)) {
  sliders[key].addEventListener('input', updateSliderUI);
}

// ===== Set default dates =====
(function setDefaultDates() {
  const today = new Date();
  const nextWeek = new Date(today);
  nextWeek.setDate(today.getDate() + 7);
  const endDate = new Date(nextWeek);
  endDate.setDate(nextWeek.getDate() + 3);

  tripStart.value = formatDate(nextWeek);
  tripEnd.value = formatDate(endDate);
})();

function formatDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDisplayDate(dateStr) {
  const d = new Date(dateStr);
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const dow = days[d.getDay()];
  return `${m}월 ${day}일 (${dow})`;
}

// ===== Calculate trip days =====
function calculateDays(start, end) {
  const s = new Date(start);
  const e = new Date(end);
  const diffMs = e - s;
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
  return diffDays + 1;
}

function getNightsLabel(days) {
  const nights = days - 1;
  return `${nights}박 ${days}일`;
}

// ===== Validation =====
function validate() {
  const errors = [];

  if (!tripTitle.value.trim()) errors.push('여행 제목을 입력해 주세요.');
  if (!tripDestination.value.trim()) errors.push('여행 장소를 입력해 주세요.');
  if (!tripStart.value) errors.push('출발일을 선택해 주세요.');
  if (!tripEnd.value) errors.push('도착일을 선택해 주세요.');

  if (tripStart.value && tripEnd.value) {
    const days = calculateDays(tripStart.value, tripEnd.value);
    if (days < 1) errors.push('도착일은 출발일과 같거나 이후여야 합니다.');
    if (days > 30) errors.push('여행 기간은 최대 30일까지 지원합니다.');
  }

  const ppl = parseInt(tripPeople.value, 10);
  if (!ppl || ppl < 1) errors.push('인원수를 올바르게 입력해 주세요.');

  let total = 0;
  for (const key of Object.keys(sliders)) {
    total += parseInt(sliders[key].value, 10);
  }
  if (total !== 100) errors.push('여행 스타일 합계가 100%가 되어야 합니다.');

  return errors;
}

// ===== Generate Panels =====
generateBtn.addEventListener('click', () => {
  const errors = validate();
  if (errors.length > 0) {
    alert(errors.join('\n'));
    return;
  }

  // Reset state for new trip
  currentTripId = null;
  Object.keys(generatedPlans).forEach((k) => delete generatedPlans[k]);

  buildResultsUI();
});

function buildResultsUI() {
  const days = calculateDays(tripStart.value, tripEnd.value);
  const budgetRaw = tripBudget.value.replace(/[^0-9]/g, '');
  const budgetFormatted = budgetRaw ? Number(budgetRaw).toLocaleString('ko-KR') + '원' : '미정';

  // Build summary
  summaryGrid.innerHTML = '';
  const summaryItems = [
    { label: '여행 제목', value: tripTitle.value.trim() },
    { label: '여행 장소', value: tripDestination.value.trim() },
    { label: '여행 기간', value: getNightsLabel(days) },
    { label: '출발일', value: formatDisplayDate(tripStart.value) },
    { label: '도착일', value: formatDisplayDate(tripEnd.value) },
    { label: '인원수', value: tripPeople.value + '명' },
    { label: '예산', value: budgetFormatted },
    { label: '스타일', value: `관광 ${sliders.sightseeing.value}% · 쇼핑 ${sliders.shopping.value}% · 체험 ${sliders.experience.value}% · 식도락 ${sliders.food.value}%` },
  ];

  for (const item of summaryItems) {
    const div = document.createElement('div');
    div.className = 'summary-item';
    if (item.label === '스타일') div.style.gridColumn = '1 / -1';
    div.innerHTML = `
      <span class="summary-item-label">${item.label}</span>
      <span class="summary-item-value">${item.value}</span>
    `;
    summaryGrid.appendChild(div);
  }

  // Build day panels
  panelsContainer.innerHTML = '';
  const startDate = new Date(tripStart.value);

  for (let i = 0; i < days; i++) {
    const currentDate = new Date(startDate);
    currentDate.setDate(startDate.getDate() + i);
    const dateStr = formatDisplayDate(formatDate(currentDate));
    const dayNum = i + 1;

    const panel = document.createElement('div');
    panel.className = 'day-panel';
    panel.style.animationDelay = `${0.05 + i * 0.05}s`;

    panel.innerHTML = `
      <div class="day-panel-header">
        <div class="day-info">
          <div class="day-badge">
            <span class="day-badge-label">Day</span>
            <span class="day-badge-number">${dayNum}</span>
          </div>
          <div>
            <div class="day-title">${dayNum}일차</div>
            <div class="day-date">${dateStr}</div>
          </div>
        </div>
        <button class="ai-generate-btn" data-day="${dayNum}" onclick="openDayModal(${dayNum})">
          <span class="sparkle">✨</span>
          Gemini AI로 일정 만들기
        </button>
      </div>
      <div class="day-panel-body" id="day-body-${dayNum}">
        <div class="empty-state">
          <div class="empty-state-icon">📝</div>
          <div class="empty-state-text">AI 버튼을 눌러 이 날의 일정을 생성하세요</div>
        </div>
      </div>
    `;

    panelsContainer.appendChild(panel);

    // If we have saved plan data, render it
    if (generatedPlans[dayNum] && generatedPlans[dayNum].programs) {
      renderStructuredPlanFromData(dayNum, generatedPlans[dayNum]);
    }
  }

  // Show results
  resultsSection.classList.add('visible');

  setTimeout(() => {
    document.getElementById('summary-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 100);
}

// ================================================================
// ===== MODAL LOGIC (Day Preference) =====
// ================================================================

chipGroup.addEventListener('click', (e) => {
  const chip = e.target.closest('.chip');
  if (!chip) return;
  chip.classList.toggle('selected');
});

weatherChipGroup.addEventListener('click', (e) => {
  const chip = e.target.closest('.chip');
  if (!chip) return;
  weatherChipGroup.querySelectorAll('.chip').forEach((c) => c.classList.remove('selected'));
  chip.classList.add('selected');
});

modalProgramCount.addEventListener('input', () => {
  programCountBadge.textContent = modalProgramCount.value + '개';
});

function openDayModal(dayNumber) {
  const apiKey = document.getElementById('api-key').value.trim();
  if (!apiKey) {
    alert('Gemini API Key를 입력해 주세요.');
    return;
  }

  currentModalDayNumber = dayNumber;

  const startDate = new Date(tripStart.value);
  const currentDate = new Date(startDate);
  currentDate.setDate(startDate.getDate() + (dayNumber - 1));
  const dateStr = formatDisplayDate(formatDate(currentDate));

  modalTitle.textContent = `${dayNumber}일차 일정 설정`;
  modalSubtitle.textContent = dateStr;

  chipGroup.querySelectorAll('.chip').forEach((c) => c.classList.remove('selected'));
  weatherChipGroup.querySelectorAll('.chip').forEach((c) => c.classList.remove('selected'));
  modalProgramCount.value = 5;
  programCountBadge.textContent = '5개';
  modalRequirements.value = '';

  modalOverlay.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  modalOverlay.classList.remove('active');
  document.body.style.overflow = '';
  currentModalDayNumber = null;
}

modalCloseBtn.addEventListener('click', closeModal);
modalCancelBtn.addEventListener('click', closeModal);
modalOverlay.addEventListener('click', (e) => { if (e.target === modalOverlay) closeModal(); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (modalOverlay.classList.contains('active')) closeModal();
    if (tripsModalOverlay.classList.contains('active')) closeTripsModal();
  }
});

// ================================================================
// ===== SUBMIT: Generate day plan via Gemini API =====
// ================================================================

modalSubmitBtn.addEventListener('click', () => {
  if (!currentModalDayNumber) return;

  const dayNumber = currentModalDayNumber;
  const apiKey = document.getElementById('api-key').value.trim();
  const model = document.getElementById('model-select').value;

  const selectedPreferences = [];
  chipGroup.querySelectorAll('.chip.selected').forEach((c) => {
    selectedPreferences.push(c.dataset.value);
  });

  const selectedWeather = weatherChipGroup.querySelector('.chip.selected')?.dataset.value || '정보 없음';
  const programCount = parseInt(modalProgramCount.value, 10);
  const additionalReqs = modalRequirements.value.trim();

  closeModal();

  const body = document.getElementById(`day-body-${dayNumber}`);
  body.innerHTML = `
    <div class="loading-container">
      <div class="loading-spinner"></div>
      <div class="loading-text">
        Gemini AI가 ${dayNumber}일차 일정을 생성하고 있습니다<span class="loading-dots"></span>
      </div>
    </div>
  `;

  const travelData = {
    title: tripTitle.value.trim(),
    destination: tripDestination.value.trim(),
    startDate: tripStart.value,
    endDate: tripEnd.value,
    people: tripPeople.value,
    budget: tripBudget.value.replace(/[^0-9]/g, ''),
    style: {
      sightseeing: parseInt(sliders.sightseeing.value, 10),
      shopping: parseInt(sliders.shopping.value, 10),
      experience: parseInt(sliders.experience.value, 10),
      food: parseInt(sliders.food.value, 10),
    },
    totalDays: calculateDays(tripStart.value, tripEnd.value),
    currentDay: dayNumber,
  };

  const currentDate = new Date(travelData.startDate);
  currentDate.setDate(currentDate.getDate() + (dayNumber - 1));
  const currentDateStr = formatDisplayDate(formatDate(currentDate));

  const preferencesText = selectedPreferences.length > 0
    ? selectedPreferences.join(', ')
    : '특별한 선호 없음';

  const additionalReqsText = additionalReqs
    ? `\n- 추가 요구사항: ${additionalReqs}`
    : '';

  const prompt = `너는 15년 경력의 여행 전문 가이드로 전 세계 모든 곳을 여행하며 많은 경험을 쌓았고, 이 경험을 바탕으로 완벽한 여행 일정을 작성할 수 있는 여행 전문가야.

아래 여행 정보를 바탕으로 ${dayNumber}일차(${currentDateStr}) 상세 일정을 정확히 ${programCount}개의 프로그램으로 만들어 줘.

[여행 기초 정보]
- 여행 제목: ${travelData.title}
- 여행 장소: ${travelData.destination}
- 전체 여행 기간: ${getNightsLabel(travelData.totalDays)} (${formatDisplayDate(travelData.startDate)} ~ ${formatDisplayDate(travelData.endDate)})
- 현재 요청: 전체 ${travelData.totalDays}일 중 ${dayNumber}일차
- 인원: ${travelData.people}명
- 총 예산: ${Number(travelData.budget).toLocaleString('ko-KR')}원
- 전체 여행 스타일: 관광 ${travelData.style.sightseeing}%, 쇼핑 ${travelData.style.shopping}%, 체험 ${travelData.style.experience}%, 식도락 ${travelData.style.food}%

[${dayNumber}일차 맞춤 설정]
- 이 날의 여행 취향: ${preferencesText}
- 예상 날씨: ${selectedWeather}
- 프로그램 개수: ${programCount}개${additionalReqsText}

[응답 형식 - 반드시 아래 JSON 형식으로만 응답해]
아래 JSON 배열 형식으로만 응답하고, JSON 외의 텍스트는 절대 포함하지 마.
코드 블록(\`\`\`)도 사용하지 마. 순수 JSON만 반환해.

[
  {
    "time": "09:00",
    "period": "오전",
    "place": "장소 이름",
    "description": "이 장소에 대한 간단한 설명 (2~3문장)",
    "cost": "예상 비용 (예: 1인 15,000원)",
    "transport": "이동 수단 (예: 도보 10분, 지하철 2정거장)",
    "category": "카테고리 (관광/맛집/카페/쇼핑/체험/힐링/포토/문화 중 하나)"
  }
]

정확히 ${programCount}개의 프로그램을 시간순으로 정렬해서 반환해.
날씨(${selectedWeather})를 고려하여 실내/실외 활동 비율을 적절히 조절해 줘.`;

  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  fetch(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.8,
        maxOutputTokens: 4096,
      },
    }),
  })
    .then((res) => {
      if (!res.ok) {
        return res.json().then((err) => {
          throw new Error(err.error?.message || `API 오류 (${res.status})`);
        });
      }
      return res.json();
    })
    .then((data) => {
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
      if (!text) throw new Error('AI 응답이 비어 있습니다.');

      // Parse and store the plan data
      const planData = {
        weather: selectedWeather,
        preferences: preferencesText,
        programCount,
        requirements: additionalReqs,
        programs: null,
      };

      try {
        let jsonStr = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
        const programs = JSON.parse(jsonStr);
        if (Array.isArray(programs)) {
          planData.programs = programs;
        }
      } catch { /* will use fallback rendering */ }

      // Store in state
      generatedPlans[dayNumber] = planData;

      if (planData.programs) {
        renderStructuredPlanFromData(dayNumber, planData);
      } else {
        renderFallbackPlan(dayNumber, text);
      }

      // Auto-save if Supabase is configured
      if (getSupabaseClient()) {
        saveTripData(false); // background save, no toast
      }
    })
    .catch((err) => {
      body.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">⚠️</div>
          <div class="empty-state-text" style="color: #fb7185;">오류: ${escapeHtml(err.message)}</div>
        </div>
      `;
    });
});

// ================================================================
// ===== RENDER: Structured Itinerary =====
// ================================================================

function renderStructuredPlanFromData(dayNumber, planData) {
  const body = document.getElementById(`day-body-${dayNumber}`);
  const programs = planData.programs;
  const weather = planData.weather || '';
  const preferences = planData.preferences || '';

  const periodOrder = ['오전', '점심', '오후', '저녁', '야간'];
  const periodEmoji = { '오전': '🌅', '점심': '☀️', '오후': '🌤️', '저녁': '🌆', '야간': '🌙' };
  const grouped = {};

  for (const prog of programs) {
    const period = prog.period || '오전';
    if (!grouped[period]) grouped[period] = [];
    grouped[period].push(prog);
  }

  let html = `<div class="itinerary-content">`;

  html += `<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:20px;">`;
  html += `<span class="itinerary-tag" style="color:var(--accent-cyan);background:rgba(34,211,238,0.1);border:1px solid rgba(34,211,238,0.2);">🌤️ ${escapeHtml(weather)}</span>`;
  if (preferences && preferences !== '특별한 선호 없음') {
    preferences.split(', ').forEach((pref) => {
      html += `<span class="itinerary-tag category">🎯 ${escapeHtml(pref)}</span>`;
    });
  }
  html += `</div>`;

  for (const period of periodOrder) {
    if (!grouped[period]) continue;

    html += `
      <div class="itinerary-time-block">
        <div class="itinerary-time-dot"></div>
        <div class="itinerary-time-label">${periodEmoji[period] || '📍'} ${period}</div>
    `;

    for (const prog of grouped[period]) {
      const categoryEmojis = {
        '관광': '🏛️', '맛집': '🍜', '카페': '☕', '쇼핑': '🛍️',
        '체험': '🎭', '힐링': '🌿', '포토': '📸', '문화': '📜',
      };
      const catEmoji = categoryEmojis[prog.category] || '📍';

      html += `
        <div class="itinerary-card">
          <div class="itinerary-card-header">
            <span class="itinerary-place-name">${catEmoji} ${escapeHtml(prog.place || '')}</span>
            <span class="itinerary-time">${escapeHtml(prog.time || '')}</span>
          </div>
          <div class="itinerary-description">${escapeHtml(prog.description || '')}</div>
          <div class="itinerary-meta">
            <span class="itinerary-tag cost">💰 ${escapeHtml(prog.cost || '무료')}</span>
            <span class="itinerary-tag transport">🚶 ${escapeHtml(prog.transport || '')}</span>
            <span class="itinerary-tag category">${catEmoji} ${escapeHtml(prog.category || '')}</span>
          </div>
        </div>
      `;
    }

    html += `</div>`;
  }

  html += `</div>`;

  body.innerHTML = html;
  body.style.display = 'block';
  body.style.alignItems = 'flex-start';
  body.style.justifyContent = 'flex-start';
}

function renderFallbackPlan(dayNumber, markdownText) {
  const body = document.getElementById(`day-body-${dayNumber}`);
  let html = escapeHtml(markdownText);

  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/^### (.+)$/gm, '<h4 style="color:var(--accent-indigo-light);margin:16px 0 8px;font-size:0.95rem;">$1</h4>');
  html = html.replace(/^## (.+)$/gm, '<h3 style="color:var(--text-accent);margin:20px 0 10px;font-size:1.05rem;">$1</h3>');
  html = html.replace(/^# (.+)$/gm, '<h2 style="color:var(--text-primary);margin:20px 0 12px;font-size:1.15rem;">$1</h2>');
  html = html.replace(/^[-*] (.+)$/gm, '<li style="margin:4px 0;padding-left:4px;">$1</li>');
  html = html.replace(/((<li[^>]*>.*<\/li>\s*)+)/g, '<ul style="list-style:disc;padding-left:20px;margin:8px 0;">$1</ul>');
  html = html.replace(/\n/g, '<br/>');
  html = html.replace(/(<br\/>){3,}/g, '<br/><br/>');

  body.innerHTML = `
    <div style="width:100%;font-size:0.9rem;line-height:1.7;color:var(--text-secondary);">
      ${html}
    </div>
  `;
  body.style.display = 'block';
  body.style.alignItems = 'flex-start';
  body.style.justifyContent = 'flex-start';
}

// ================================================================
// ===== TOAST NOTIFICATIONS =====
// ================================================================

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const icons = { success: '✅', error: '❌', info: 'ℹ️' };

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${icons[type] || icons.info}</span>
    <span>${escapeHtml(message)}</span>
  `;

  container.appendChild(toast);

  // Remove after animation
  setTimeout(() => {
    if (toast.parentNode) toast.remove();
  }, 3200);
}// ----- Save Trip -----
async function saveTripData(showMsg = true) {
  const client = getSupabaseClient();
  if (!client) {
    showToast('Supabase 설정이 올바르지 않습니다. .env 파일을 확인해 주세요.', 'error');
    return;
  }

  const errors = validate();
  if (errors.length > 0) {
    showToast('여행 정보를 먼저 올바르게 입력하세요: ' + errors.join(', '), 'error');
    return;
  }

  saveTripBtn.disabled = true;
  if (showMsg) saveTripBtn.textContent = '💾 저장 중...';

  try {
    const budgetRaw = tripBudget.value.replace(/[^0-9]/g, '');

    const tripData = {
      title: tripTitle.value.trim(),
      destination: tripDestination.value.trim(),
      start_date: tripStart.value,
      end_date: tripEnd.value,
      people: parseInt(tripPeople.value, 10),
      budget: budgetRaw ? parseInt(budgetRaw, 10) : 0,
      style_sightseeing: parseInt(sliders.sightseeing.value, 10),
      style_shopping: parseInt(sliders.shopping.value, 10),
      style_experience: parseInt(sliders.experience.value, 10),
      style_food: parseInt(sliders.food.value, 10),
    };

    let tripId = currentTripId;

    if (tripId) {
      // Update existing trip
      const { error } = await client.from('trips').update(tripData).eq('id', tripId);
      if (error) throw error;

      // Delete old day plans
      await client.from('day_plans').delete().eq('trip_id', tripId);
    } else {
      // Insert new trip
      const { data, error } = await client.from('trips').insert(tripData).select('id').single();
      if (error) throw error;
      tripId = data.id;
      currentTripId = tripId;
    }

    // Insert day plans
    const dayPlansToInsert = [];
    const startDate = new Date(tripStart.value);

    for (const [dayNumStr, plan] of Object.entries(generatedPlans)) {
      const dayNum = parseInt(dayNumStr, 10);
      const dayDate = new Date(startDate);
      dayDate.setDate(startDate.getDate() + (dayNum - 1));

      dayPlansToInsert.push({
        trip_id: tripId,
        day_number: dayNum,
        day_date: formatDate(dayDate),
        weather: plan.weather || null,
        preferences: plan.preferences || null,
        program_count: plan.programCount || null,
        requirements: plan.requirements || null,
        programs: plan.programs || [],
      });
    }

    if (dayPlansToInsert.length > 0) {
      const { error } = await client.from('day_plans').insert(dayPlansToInsert);
      if (error) throw error;
    }

    const planCount = dayPlansToInsert.length;
    if (showMsg) {
      showToast(`여행이 저장되었습니다! (일정 ${planCount}개)`, 'success');
    } else {
      showToast(`💾 Supabase에 자동 저장되었습니다.`, 'success');
    }
  } catch (err) {
    console.error('Save error:', err);
    showToast(`Supabase 저장 실패: ${err.message}`, 'error');
  } finally {
    saveTripBtn.disabled = false;
    saveTripBtn.textContent = '💾 여행 저장';
  }
}

saveTripBtn.addEventListener('click', () => saveTripData(true));

// ----- Saved Trips Modal -----
function openTripsModal() {
  tripsModalOverlay.classList.add('active');
  document.body.style.overflow = 'hidden';
  loadTripsList();
}

function closeTripsModal() {
  tripsModalOverlay.classList.remove('active');
  document.body.style.overflow = '';
}

loadTripsBtn.addEventListener('click', () => {
  const client = getSupabaseClient();
  if (!client) {
    showToast('Supabase URL과 Anon Key를 먼저 입력하세요.', 'error');
    return;
  }
  openTripsModal();
});

tripsModalCloseBtn.addEventListener('click', closeTripsModal);
tripsModalOverlay.addEventListener('click', (e) => {
  if (e.target === tripsModalOverlay) closeTripsModal();
});

// ----- Load Trips List -----
async function loadTripsList() {
  const client = getSupabaseClient();
  if (!client) return;

  tripsModalBody.innerHTML = `
    <div class="loading-container">
      <div class="loading-spinner"></div>
      <div class="loading-text">저장된 여행을 불러오는 중...</div>
    </div>
  `;

  try {
    const { data: trips, error } = await client
      .from('trips')
      .select('*, day_plans(count)')
      .order('created_at', { ascending: false });

    if (error) throw error;

    if (!trips || trips.length === 0) {
      tripsModalBody.innerHTML = `
        <div class="empty-state" style="padding:40px">
          <div class="empty-state-icon">📭</div>
          <div class="empty-state-text">저장된 여행이 없습니다.<br>여행을 만들고 저장해 보세요!</div>
        </div>
      `;
      return;
    }

    let html = '';
    for (const trip of trips) {
      const days = calculateDays(trip.start_date, trip.end_date);
      const planCount = trip.day_plans?.[0]?.count || 0;
      const createdDate = new Date(trip.created_at);
      const createdStr = `${createdDate.getFullYear()}.${String(createdDate.getMonth()+1).padStart(2,'0')}.${String(createdDate.getDate()).padStart(2,'0')}`;

      html += `
        <div class="saved-trip-card" data-trip-id="${trip.id}">
          <div class="saved-trip-icon">✈️</div>
          <div class="saved-trip-info">
            <div class="saved-trip-title">${escapeHtml(trip.title)}</div>
            <div class="saved-trip-meta">
              <span class="saved-trip-meta-tag">📍 ${escapeHtml(trip.destination)}</span>
              <span class="saved-trip-meta-tag">📅 ${getNightsLabel(days)}</span>
              <span class="saved-trip-meta-tag">📋 일정 ${planCount}개</span>
              <span class="saved-trip-meta-tag">🕐 ${createdStr}</span>
            </div>
          </div>
          <div class="saved-trip-actions">
            <button class="trip-action-btn load" title="불러오기" onclick="loadTrip('${trip.id}')">📥</button>
            <button class="trip-action-btn delete" title="삭제" onclick="deleteTrip('${trip.id}')">🗑️</button>
          </div>
        </div>
      `;
    }

    tripsModalBody.innerHTML = html;
  } catch (err) {
    tripsModalBody.innerHTML = `
      <div class="empty-state" style="padding:40px">
        <div class="empty-state-icon">⚠️</div>
        <div class="empty-state-text" style="color:#fb7185;">오류: ${escapeHtml(err.message)}</div>
      </div>
    `;
  }
}

// ----- Load Specific Trip -----
async function loadTrip(tripId) {
  const client = getSupabaseClient();
  if (!client) return;

  closeTripsModal();

  try {
    // Fetch trip
    const { data: trip, error: tripError } = await client
      .from('trips')
      .select('*')
      .eq('id', tripId)
      .single();

    if (tripError) throw tripError;

    // Fetch day plans
    const { data: dayPlans, error: plansError } = await client
      .from('day_plans')
      .select('*')
      .eq('trip_id', tripId)
      .order('day_number', { ascending: true });

    if (plansError) throw plansError;

    // Populate form
    tripTitle.value = trip.title;
    tripDestination.value = trip.destination;
    tripStart.value = trip.start_date;
    tripEnd.value = trip.end_date;
    tripPeople.value = trip.people;
    tripBudget.value = trip.budget ? Number(trip.budget).toLocaleString('ko-KR') : '';

    sliders.sightseeing.value = trip.style_sightseeing;
    sliders.shopping.value = trip.style_shopping;
    sliders.experience.value = trip.style_experience;
    sliders.food.value = trip.style_food;
    updateSliderUI();

    // Set state
    currentTripId = tripId;
    Object.keys(generatedPlans).forEach((k) => delete generatedPlans[k]);

    // Populate generated plans from DB
    for (const plan of dayPlans) {
      generatedPlans[plan.day_number] = {
        weather: plan.weather,
        preferences: plan.preferences,
        programCount: plan.program_count,
        requirements: plan.requirements,
        programs: plan.programs,
      };
    }

    // Build UI
    buildResultsUI();

    showToast(`"${trip.title}" 여행을 불러왔습니다!`, 'success');
  } catch (err) {
    console.error('Load error:', err);
    showToast(`불러오기 실패: ${err.message}`, 'error');
  }
}

// ----- Delete Trip -----
async function deleteTrip(tripId) {
  if (!confirm('이 여행을 정말 삭제하시겠습니까?\n관련된 모든 일정도 함께 삭제됩니다.')) return;

  const client = getSupabaseClient();
  if (!client) return;

  try {
    const { error } = await client.from('trips').delete().eq('id', tripId);
    if (error) throw error;

    // Clear state if it was the current trip
    if (currentTripId === tripId) {
      currentTripId = null;
    }

    showToast('여행이 삭제되었습니다.', 'info');
    loadTripsList(); // Refresh list
  } catch (err) {
    console.error('Delete error:', err);
    showToast(`삭제 실패: ${err.message}`, 'error');
  }
}

// ===== Utility: escape HTML =====
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ===== Expose functions for inline onclick handlers (due to script type="module") =====
window.openDayModal = openDayModal;
window.loadTrip = loadTrip;
window.deleteTrip = deleteTrip;

