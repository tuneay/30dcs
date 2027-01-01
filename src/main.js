// Aynı dosya iki pencere açar: saat ve program. Program tek başına çalışmaz, kayıtlar saatin penceresindedir.
location.hash.startsWith('#program') && (window.desktop || window.opener) ? import('./board.js') : import('./app.js');
