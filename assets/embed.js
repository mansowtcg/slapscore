// Página para incrustar (/embed/eurocups): ?theme=light la pone en claro
if (new URLSearchParams(location.search).get('theme') === 'light') document.documentElement.classList.add('light');
