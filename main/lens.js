// Bends what lies behind a glass element at its edges, like the rim of a thick lens.
// Only Chromium can run an SVG filter on a backdrop. Other browsers keep the plain blur from the style sheet.
(() => {
  'use strict';
  const SVG = 'http://www.w3.org/2000/svg';
  const canBend = Boolean(navigator.userAgentData && navigator.userAgentData.brands.some(({ brand }) => brand === 'Chromium'));

  function node(name, attributes, parent) {
    const element = document.createElementNS(SVG, name);
    Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
    parent.append(element);
    return element;
  }

  // A picture whose red and green say how far each pixel is pulled inwards, sideways and up or down.
  function drawMap(width, height, corner, rim) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    const image = context.createImageData(width, height);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const fromX = x + 0.5 - width / 2;
        const fromY = y + 0.5 - height / 2;
        const overX = Math.abs(fromX) - (width / 2 - corner);
        const overY = Math.abs(fromY) - (height / 2 - corner);
        const round = overX > 0 && overY > 0;
        const reach = round ? Math.hypot(overX, overY) : Math.max(overX, overY);
        const pull = Math.min(1, Math.max(0, 1 - (corner - reach) / rim)) ** 2;
        const sideX = round ? overX / reach : Number(overX > overY);
        const sideY = round ? overY / reach : Number(overX <= overY);
        const i = (y * width + x) * 4;
        image.data[i] = 128 - Math.sign(fromX) * sideX * pull * 127;
        image.data[i + 1] = 128 - Math.sign(fromY) * sideY * pull * 127;
        image.data[i + 2] = 128;
        image.data[i + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
    return canvas.toDataURL();
  }

  function bend(elements) {
    if (!canBend) return;
    const defs = node('svg', { width: 0, height: 0, 'aria-hidden': 'true', style: 'position:absolute' }, document.body);
    elements.forEach((element, i) => {
      const styles = getComputedStyle(element);
      const filter = node('filter', { id: `lens-${i}`, x: 0, y: 0, width: '100%', height: '100%', 'color-interpolation-filters': 'sRGB' }, defs);
      const map = node('feImage', { x: 0, y: 0, result: 'map', preserveAspectRatio: 'none' }, filter);
      node('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: parseFloat(styles.getPropertyValue('--frost')), result: 'soft' }, filter);
      const shift = node('feDisplacementMap', { in: 'soft', in2: 'map', xChannelSelector: 'R', yChannelSelector: 'G' }, filter);
      let size = '';
      new ResizeObserver(() => {
        const width = element.offsetWidth;
        const height = element.offsetHeight;
        if (!width || !height || size === `${width}x${height}`) return;
        size = `${width}x${height}`;
        const least = Math.min(width, height) / 2;
        const corner = Math.min(least, parseFloat(getComputedStyle(element).borderTopLeftRadius));
        const rim = Math.min(least, 30);
        map.setAttribute('width', width);
        map.setAttribute('height', height);
        map.setAttribute('href', drawMap(width, height, corner, rim));
        shift.setAttribute('scale', rim * 2.6);
        element.style.setProperty('--lens', `url(#lens-${i})`);
      }).observe(element);
    });
  }

  // The bright spot on the glass follows the pointer.
  function shine(elements) {
    elements.forEach((element) => element.addEventListener('pointermove', (event) => {
      const box = element.getBoundingClientRect();
      element.style.setProperty('--shine-x', `${event.clientX - box.left}px`);
      element.style.setProperty('--shine-y', `${event.clientY - box.top}px`);
    }));
  }

  const glass = [...document.querySelectorAll('.glass')];
  bend(glass);
  shine(glass);
})();
