// Keeps view-transition-name on exactly one door: the one being opened, or the one being come back from.
// Runs straight after the doors so the choice is made before the first paint.
(() => {
  'use strict';
  const doors = [...document.querySelectorAll('.door')];

  function choose(chosen) {
    doors.forEach((door) => door.classList.toggle('is-chosen', door === chosen));
  }
  function chooseFor(address) {
    const from = doors.find((door) => address && address.startsWith(door.href.replace(/index\.html$/, '')));
    if (from) choose(from);
  }

  doors.forEach((door) => door.addEventListener('click', () => choose(door)));
  chooseFor(document.referrer);
  window.addEventListener('pagereveal', () => {
    const from = window.navigation && navigation.activation && navigation.activation.from;
    if (from) chooseFor(from.url);
  });
})();
