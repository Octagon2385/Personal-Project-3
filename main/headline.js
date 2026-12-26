// The headline behaves like a pipe: pressure squeezes it, and passing boxes or a pointer make it bulge.
(() => {
  'use strict';
  const SQUEEZED = { width: 80, weight: 760 };
  const RELAXED = { width: 108, weight: 700 };

  function createHeadline(title) {
    title.setAttribute('aria-label', title.textContent.replace(/\s+/g, ' ').trim());
    const lines = [...title.querySelectorAll('.title-line')].map((element) => {
      const text = element.textContent;
      element.textContent = '';
      element.setAttribute('aria-hidden', 'true');
      return [...text].map((letter, i) => {
        const span = document.createElement('span');
        span.textContent = letter;
        element.append(span);
        return { span, at: i / (text.length - 1), width: 0, weight: 0 };
      });
    });

    let pressure = 0;
    let target = 0;
    let velocity = 0;
    let wave = 2;
    let pointer = null;
    let bulge = 0;
    let centre = 0.5;

    title.addEventListener('pointermove', (event) => {
      const { left, width } = title.getBoundingClientRect();
      pointer = (event.clientX - left) / width;
    });
    title.addEventListener('pointerleave', () => { pointer = null; });

    function step(seconds) {
      velocity += ((target - pressure) * 90 - velocity * 9) * seconds;
      pressure += velocity * seconds;
      if (wave < 2) wave += seconds * 0.62;
      bulge += ((pointer === null ? 0 : 1) - bulge) * Math.min(1, seconds * 9);
      if (pointer !== null) centre = pointer;
      lines.forEach(paintLine);
    }

    function swell(letter) {
      const passing = wave < 1.6 ? 58 * Math.exp(-(((letter.at - wave) / 0.13) ** 2)) : 0;
      return passing + bulge * 40 * Math.exp(-(((letter.at - centre) / 0.12) ** 2));
    }

    // What one letter gains the rest of the line gives up, so the line keeps its length.
    function paintLine(letters) {
      const swells = letters.map(swell);
      const even = swells.reduce((sum, each) => sum + each, 0) / letters.length * 1.15;
      letters.forEach((letter, i) => paint(letter, swells[i] - even));
    }

    function paint(letter, extra) {
      const width = Math.round(Math.max(50, Math.min(150, RELAXED.width + (SQUEEZED.width - RELAXED.width) * pressure + extra)) * 2) / 2;
      const weight = Math.round((RELAXED.weight + (SQUEEZED.weight - RELAXED.weight) * pressure) / 5) * 5;
      if (width === letter.width && weight === letter.weight) return;
      letter.width = width;
      letter.weight = weight;
      letter.span.style.fontStretch = `${width}%`;
      letter.span.style.fontWeight = weight;
    }

    return {
      step,
      press: (amount) => { target = amount; },
      release: () => { target = 0; wave = -0.2; },
      settle: () => { pressure = target; velocity = 0; wave = 2; step(0); },
      busy: () => Math.abs(target - pressure) > 0.002 || Math.abs(velocity) > 0.01 || wave < 1.6 || pointer !== null || bulge > 0.01,
    };
  }

  MAIN.headline = { createHeadline };
})();
