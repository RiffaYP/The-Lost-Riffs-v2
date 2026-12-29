// ---------------------------------------------------------------------------
// Vintage Underground Club Mini-Puzzle Modals
//   1. Green Room Setlist Clue note (reveals 3-digit guitar case code)
//   2. Guitar Hardcase 3-digit brass padlock keypad
//   3. FOH Patchbay 3-switch safe unplug panel
// ---------------------------------------------------------------------------
const CODES = ['416', '709', '318', '527', '804', '619']

export function createPuzzles({ onGuitarUnlock, onInterfaceUnlock, onClose }) {
  const caseCode = CODES[Math.floor(Math.random() * CODES.length)]

  const backdrop = document.createElement('div')
  backdrop.className =
    'fixed inset-0 z-50 hidden items-center justify-center bg-[#0d0906]/78 backdrop-blur-sm p-4'
  document.body.appendChild(backdrop)

  const modal = document.createElement('div')
  modal.className = 'club-panel w-full max-w-sm rounded-2xl p-6 text-center text-[#f4ead8]'
  backdrop.appendChild(modal)

  let activeMode = null // 'setlist' | 'guitar' | 'foh' | null
  let entered = ''
  let switches = [true, true, true] // all ON initially
  let unlocking = false

  function close() {
    if (!activeMode) return
    activeMode = null
    unlocking = false
    backdrop.classList.add('hidden')
    backdrop.classList.remove('flex')
    window.removeEventListener('keydown', onKeyDown)
    onClose?.()
  }

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close()
  })

  function show() {
    backdrop.classList.remove('hidden')
    backdrop.classList.add('flex')
    window.addEventListener('keydown', onKeyDown)
  }

  // --- 1. Setlist Clue Note ------------------------------------------------
  function openSetlistClue() {
    activeMode = 'setlist'
    unlocking = false
    modal.innerHTML = `
      <div class="rounded-lg border border-[#b4956a] bg-[#e6d6ba] p-5 text-left text-[#1f1712] shadow-inner">
        <div class="mb-2 flex items-baseline justify-between border-b border-[#8c704c] pb-1.5">
          <span class="club-display text-lg font-black">TONIGHT'S SETLIST</span>
          <span class="font-mono text-[10px] font-bold uppercase tracking-wider text-[#6e4c2e]">21:00</span>
        </div>
        <ol class="mb-4 list-decimal pl-5 font-mono text-sm font-semibold leading-relaxed">
          <li>Intro Riff (Warm-Up)</li>
          <li>Basement Fire</li>
          <li>Static Youth</li>
          <li>The Lost Riffs (Encore)</li>
        </ol>
        <div class="rounded border-2 border-dashed border-[#8f2e22] bg-[#efe3cd] px-3 py-2 text-center">
          <div class="font-mono text-[10px] font-bold uppercase tracking-widest text-[#8f2e22]">Scribbled Note</div>
          <div class="mt-0.5 font-mono text-xl font-black tracking-[0.28em] text-[#1d1410]">CASE CODE: ${caseCode}</div>
          <div class="text-[11px] italic text-[#5c4632]">"Don't lock yourself out again!" — Emma</div>
        </div>
      </div>
      <button data-close class="mt-4 w-full cursor-pointer rounded-full bg-[#e8a94c] py-2.5 text-xs font-black uppercase tracking-[0.2em] text-[#140e0a] hover:bg-[#ffd080]">Close (Esc)</button>
    `
    modal.querySelector('[data-close]').addEventListener('click', close)
    show()
  }

  // --- 2. Guitar Hardcase Brass Padlock ------------------------------------
  function renderPadlock(statusMsg = 'Find the 3-digit code on the Green Room coffee table', isError = false) {
    modal.innerHTML = `
      <p class="font-mono text-[10px] font-bold uppercase tracking-[0.26em] text-[#e8a94c]">Hardcase Padlock</p>
      <h3 class="club-display mb-3 text-2xl font-black text-[#f6ead4]">Guitar Case</h3>
      <div class="mx-auto mb-3 flex w-48 justify-center gap-3 rounded-xl border-2 border-[#9e743f] bg-[#140e0a] py-3 font-mono text-3xl font-black tracking-widest text-[#ffd080]">
        <span>${entered[0] ?? '•'}</span>
        <span>${entered[1] ?? '•'}</span>
        <span>${entered[2] ?? '•'}</span>
      </div>
      <p class="mb-4 min-h-[1.25rem] font-mono text-[11px] ${isError ? 'text-[#e05b4a]' : 'text-[#b8a790]'}">${statusMsg}</p>
      <div class="mx-auto mb-4 grid w-52 grid-cols-3 gap-2">
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9, 'CLR', 0, 'OK']
          .map((k) => {
            const cls =
              k === 'OK'
                ? 'border-[#e8a94c] bg-[#e8a94c] text-[#140e0a] font-black'
                : k === 'CLR'
                  ? 'border-[#6e563b] bg-[#2a1d14] text-[#e05b4a]'
                  : 'border-[#5a442d] bg-[#1e1610] text-[#f4ead8] hover:border-[#e8a94c]'
            return `<button data-key="${k}" class="h-11 cursor-pointer rounded-lg border font-mono text-sm font-bold transition active:scale-95 ${cls}">${k}</button>`
          })
          .join('')}
      </div>
      <button data-close class="cursor-pointer font-mono text-[11px] uppercase tracking-wider text-[#b8a790] hover:text-[#f4ead8]">Cancel (Esc)</button>
    `
    modal.querySelector('[data-close]').addEventListener('click', close)
    modal.querySelectorAll('[data-key]').forEach((btn) => {
      btn.addEventListener('click', () => handlePadKey(btn.dataset.key))
    })
  }

  function handlePadKey(k) {
    if (unlocking) return
    if (k === 'CLR') {
      entered = ''
      renderPadlock()
      return
    }
    if (k === 'OK') {
      if (entered === caseCode) {
        unlocking = true
        close()
        onGuitarUnlock?.()
      } else {
        entered = ''
        renderPadlock('Wrong code — check the setlist in the Green Room!', true)
      }
      return
    }
    if (entered.length < 3) {
      entered += String(k)
      renderPadlock()
      if (entered.length === 3 && entered === caseCode) {
        unlocking = true
        setTimeout(() => {
          if (activeMode === 'guitar') {
            close()
            onGuitarUnlock?.()
          }
        }, 180)
      }
    }
  }

  function openGuitarPadlock() {
    activeMode = 'guitar'
    unlocking = false
    entered = ''
    renderPadlock()
    show()
  }

  // --- 3. FOH Patchbay Safe Unplug -----------------------------------------
  function renderFoh() {
    const labels = ['CH 1 GAIN', 'CH 2 GAIN', '48V PHANTOM']
    const remaining = switches.filter(Boolean).length
    modal.innerHTML = `
      <p class="font-mono text-[10px] font-bold uppercase tracking-[0.26em] text-[#e8a94c]">FOH Patchbay</p>
      <h3 class="club-display mb-1 text-2xl font-black text-[#f6ead4]">Safe Unplug</h3>
      <p class="mb-4 text-xs text-[#cbbca6]">Flip all 3 switches <strong class="text-[#ffe0a8]">OFF</strong> before pulling the Audio Interface (${remaining} live).</p>
      <div class="mb-4 flex flex-col gap-2.5">
        ${labels
          .map((lbl, i) => {
            const on = switches[i]
            return `
            <button data-sw="${i}" class="flex cursor-pointer items-center justify-between rounded-xl border px-4 py-3 font-mono text-xs font-bold transition active:scale-[0.98] ${
              on
                ? 'border-[#c88d42] bg-[#3a2614] text-[#ffe0a8]'
                : 'border-[#3d3024] bg-[#16110d] text-[#8c7b67]'
            }">
              <span>[${i + 1}] ${lbl}</span>
              <span class="rounded-full px-2.5 py-0.5 text-[10px] ${on ? 'bg-[#e8a94c] text-[#140e0a]' : 'bg-[#2a2119] text-[#8c7b67]'}">${on ? 'ON' : 'OFF'}</span>
            </button>`
          })
          .join('')}
      </div>
      <button data-close class="cursor-pointer font-mono text-[11px] uppercase tracking-wider text-[#b8a790] hover:text-[#f4ead8]">Cancel (Esc)</button>
    `
    modal.querySelector('[data-close]').addEventListener('click', close)
    modal.querySelectorAll('[data-sw]').forEach((btn) => {
      btn.addEventListener('click', () => flipSwitch(Number(btn.dataset.sw)))
    })
  }

  function flipSwitch(idx) {
    if (unlocking) return
    if (idx < 0 || idx >= switches.length) return
    switches[idx] = !switches[idx]
    renderFoh()
    if (switches.every((on) => !on)) {
      unlocking = true
      setTimeout(() => {
        if (activeMode === 'foh') {
          close()
          onInterfaceUnlock?.()
        }
      }, 220)
    }
  }

  function openFohSwitchboard() {
    activeMode = 'foh'
    unlocking = false
    switches = [true, true, true]
    renderFoh()
    show()
  }

  function onKeyDown(e) {
    if (!activeMode) return
    if (e.code === 'Escape') {
      e.preventDefault()
      close()
      return
    }
    if (activeMode === 'guitar') {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault()
        handlePadKey(e.key)
      } else if (e.code === 'Backspace') {
        e.preventDefault()
        entered = entered.slice(0, -1)
        renderPadlock()
      } else if (e.code === 'Enter') {
        e.preventDefault()
        handlePadKey('OK')
      }
    } else if (activeMode === 'foh') {
      if (e.key === '1' || e.key === '2' || e.key === '3') {
        e.preventDefault()
        flipSwitch(Number(e.key) - 1)
      }
    } else if (activeMode === 'setlist' && (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space')) {
      e.preventDefault()
      close()
    }
  }

  return {
    getCaseCode: () => caseCode,
    isOpen: () => activeMode !== null,
    close,
    openSetlistClue,
    openGuitarPadlock,
    openFohSwitchboard,
  }
}
