// Reserve voor index.html: stuurt door naar de juiste taal als de server dat niet zelf doet
(function () {
    var keuze = (document.cookie.match(/(?:^|;\s*)mp_lang=(nl|pl)/) || [])[1];
    var browser = (navigator.languages && navigator.languages[0]) || navigator.language || '';
    var taal = keuze || (browser.toLowerCase().indexOf('pl') === 0 ? 'pl' : 'nl');
    location.replace('/' + taal + '/');
})();
