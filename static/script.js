class DotNetRandom {
    constructor(seed) {
        this.seedArray = new Array(56);
        this.inext = 0; this.inextp = 21;
        let subtraction = (seed === -2147483648) ? 2147483647 : Math.abs(seed);
        let mj = 161803398 - subtraction;
        this.seedArray[55] = mj;
        let mk = 1;
        for (let i = 1; i < 55; i++) {
            let ii = (21 * i) % 55;
            this.seedArray[ii] = mk;
            mk = mj - mk;
            if (mk < 0) mk += 2147483647;
            mj = this.seedArray[ii];
        }
        for (let k = 1; k < 5; k++) {
            for (let i = 1; i < 56; i++) {
                this.seedArray[i] -= this.seedArray[1 + (i + 30) % 55];
                if (this.seedArray[i] < 0) this.seedArray[i] += 2147483647;
            }
        }
    }
    next(min, max) {
        let range = max - min;
        return Math.floor(this.internalSample() * range) + min;
    }
    internalSample() {
        if (++this.inext >= 56) this.inext = 1;
        if (++this.inextp >= 56) this.inextp = 1;
        let retVal = this.seedArray[this.inext] - this.seedArray[this.inextp];
        if (retVal === 2147483647) retVal--;
        if (retVal < 0) retVal += 2147483647;
        this.seedArray[this.inext] = retVal;
        return retVal * (1.0 / 2147483647.0);
    }
}

const keyCount = document.getElementById("key-count");
const keybed = document.getElementById("keybed");
const sequence = document.getElementById("sequence");
const resultMessage = document.getElementById("result-message");
const seedValue = document.getElementById("seed-value");
const findButton = document.getElementById("find");
const copyButton = document.getElementById("copy");
const initialMessage = "배치를 정한 뒤 시드를 찾아보세요.";
const blackKeysByCount = {
    4: [2, 3],
    5: [2, 4],
    6: [2, 5],
    7: [2, 4, 6],
    8: [2, 4, 5, 7],
    9: [2, 4, 6, 8],
    10: [2, 4, 7, 9],
};

let arrangement = [];
let selectedKey = null;
let drag = null;
let suppressClick = false;
let searchVersion = 0;
let foundSeed = null;

function showResult(message, seed = null) {
    foundSeed = seed;
    seedValue.textContent = seed ?? "—";
    resultMessage.textContent = message;
    copyButton.disabled = seed === null;
}

function arrangementChanged() {
    searchVersion++;
    findButton.disabled = false;
    showResult(initialMessage);
    selectedKey = null;
    renderKeys();
}

function renderKeys(focusKey) {
    const blackKeys = blackKeysByCount[arrangement.length];
    keybed.replaceChildren(...arrangement.map((number, index) => {
        const key = document.createElement("button");
        key.type = "button";
        const isBlack = blackKeys.includes(number);
        key.className = isBlack ? "key key-black" : "key";
        key.dataset.key = number;
        key.textContent = number;
        key.setAttribute("aria-label", `${number}번 ${isBlack ? "흑건" : "백건"}, ${index + 1}번째 위치`);
        key.setAttribute("aria-pressed", String(selectedKey === number));
        return key;
    }));
    sequence.textContent = arrangement.join(" · ");
    if (focusKey !== undefined) {
        keybed.querySelector(`[data-key="${focusKey}"]`).focus({ preventScroll: true });
    }
}

function resetArrangement() {
    cancelDrag();
    arrangement = Array.from({ length: Number(keyCount.value) }, (_, index) => index + 1);
    arrangementChanged();
}

function moveKey(from, to, keepFocus = false) {
    if (from === to || to < 0 || to >= arrangement.length) return;
    const [key] = arrangement.splice(from, 1);
    arrangement.splice(to, 0, key);
    arrangementChanged();
    if (keepFocus) keybed.children[to].focus({ preventScroll: true });
}

function destinationIndex(x, y) {
    const bounds = keybed.getBoundingClientRect();
    if (y < bounds.top || y > bounds.bottom || x < bounds.left || x > bounds.right) return -1;
    let bestIndex = -1;
    let bestDistance = Infinity;
    for (let index = 0; index < keybed.children.length; index++) {
        const bounds = keybed.children[index].getBoundingClientRect();
        const distance = Math.abs(x - (bounds.left + bounds.width / 2));
        if (distance < bestDistance) {
            bestIndex = index;
            bestDistance = distance;
        }
    }
    return bestIndex;
}

function cancelDrag() {
    if (drag === null) return;
    drag.key.classList.remove("is-dragging");
    keybed.querySelector(".drop-before, .drop-after")?.classList.remove("drop-before", "drop-after");
    drag = null;
}

keybed.addEventListener("pointerdown", event => {
    const key = event.target.closest(".key");
    if (!key || !event.isPrimary || event.button !== 0) return;
    suppressClick = false;
    drag = { key, id: event.pointerId, x: event.clientX, y: event.clientY, moving: false };
    key.setPointerCapture(event.pointerId);
});

keybed.addEventListener("pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    if (!drag.moving && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 5) return;
    drag.moving = true;
    drag.key.classList.add("is-dragging");
    keybed.querySelector(".drop-before, .drop-after")?.classList.remove("drop-before", "drop-after");
    const from = arrangement.indexOf(Number(drag.key.dataset.key));
    const to = destinationIndex(event.clientX, event.clientY);
    if (to !== -1 && to !== from) {
        keybed.children[to].classList.add(to < from ? "drop-before" : "drop-after");
    }
});

keybed.addEventListener("pointerup", event => {
    if (drag?.id !== event.pointerId) return;
    const from = arrangement.indexOf(Number(drag.key.dataset.key));
    const to = destinationIndex(event.clientX, event.clientY);
    suppressClick = drag.moving;
    cancelDrag();
    if (suppressClick) moveKey(from, to);
});

keybed.addEventListener("pointercancel", cancelDrag);
keybed.addEventListener("lostpointercapture", event => {
    if (drag?.id === event.pointerId) cancelDrag();
});

keybed.addEventListener("click", event => {
    if (suppressClick && event.detail > 0) return;
    const key = event.target.closest(".key");
    if (!key) return;
    const number = Number(key.dataset.key);
    if (selectedKey !== null && selectedKey !== number) {
        const from = arrangement.indexOf(selectedKey);
        const to = arrangement.indexOf(number);
        [arrangement[from], arrangement[to]] = [arrangement[to], arrangement[from]];
        arrangementChanged();
        keybed.children[to].focus({ preventScroll: true });
        return;
    }
    selectedKey = selectedKey === number ? null : number;
    renderKeys(number);
});

keybed.addEventListener("keydown", event => {
    const key = event.target.closest(".key");
    if (!key || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    const from = arrangement.indexOf(Number(key.dataset.key));
    moveKey(from, from + (event.key === "ArrowLeft" ? -1 : 1), true);
});

async function findSeed() {
    const version = ++searchVersion;
    const target = [...arrangement];
    const current = new Array(target.length);
    findButton.disabled = true;
    showResult("시드를 찾는 중…");

    for (let seed = 0; seed < 2147483647; seed++) {
        if (seed % 8192 === 0) {
            await new Promise(resolve => setTimeout(resolve, 0));
            if (version !== searchVersion) return;
        }
        const rng = new DotNetRandom(seed);
        for (let i = 0; i < target.length; i++) current[i] = target[i];
        // Keep Qwilight's existing shuffle direction and first-match search order.
        let matches = true;
        for (let i = 0; i < current.length - 1; i++) {
            const j = rng.next(i, current.length);
            [current[i], current[j]] = [current[j], current[i]];
            // Later swaps never touch this position.
            if (current[i] !== i + 1) {
                matches = false;
                break;
            }
        }
        if (matches) {
            showResult(`찾은 시드: ${seed}`, seed);
            findButton.disabled = false;
            return;
        }
    }
    showResult("시드를 찾지 못했습니다.");
    findButton.disabled = false;
}

copyButton.addEventListener("click", async () => {
    const seed = foundSeed;
    const version = searchVersion;
    try {
        await navigator.clipboard.writeText(String(seed));
        if (version === searchVersion) resultMessage.textContent = `시드 ${seed} 복사 완료`;
    } catch {
        if (version === searchVersion) {
            resultMessage.textContent = "위의 시드 값을 선택해 직접 복사해 주세요.";
        }
    }
});

keyCount.addEventListener("change", resetArrangement);
document.getElementById("reset").addEventListener("click", resetArrangement);
findButton.addEventListener("click", findSeed);
resetArrangement();
