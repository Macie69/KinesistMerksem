// Beheerpagina: eerst bevestigen bij onomkeerbare acties
document.addEventListener('click', function (e) {
    const knop = e.target.closest('[data-bevestig]');
    if (knop && !window.confirm(knop.dataset.bevestig)) e.preventDefault();
});
