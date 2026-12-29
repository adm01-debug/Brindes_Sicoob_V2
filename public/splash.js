/* Remove o splash quando o React já montou (PLC-39: saiu do inline por causa do CSP). */
window.addEventListener('load', function () {
  setTimeout(function () {
    var splash = document.getElementById('initial-splash');
    if (splash) splash.remove();
  }, 2000);
});
